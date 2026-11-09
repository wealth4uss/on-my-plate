// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePwa } from "../src/hooks/usePwa";
import { InstallApp, PwaNotice } from "../src/components/InstallApp";
import App from "../src/App";

class WorkerMock extends EventTarget {
  state = "installed";
  postMessage = vi.fn();
}
class RegistrationMock extends EventTarget {
  active: WorkerMock | null = new WorkerMock();
  waiting: WorkerMock | null = null;
  installing: WorkerMock | null = null;
  update = vi.fn(async () => {});
}
class ContainerMock extends EventTarget {
  controller: WorkerMock | null = new WorkerMock();
  ready: Promise<RegistrationMock>;
  register;
  constructor(registration: RegistrationMock) {
    super();
    this.ready = Promise.resolve(registration);
    this.register = vi.fn(async () => registration);
  }
}

const descriptors = new Map<string, PropertyDescriptor | undefined>();
function setNavigator(name: string, value: unknown) {
  if (!descriptors.has(name))
    descriptors.set(name, Object.getOwnPropertyDescriptor(navigator, name));
  Object.defineProperty(navigator, name, { configurable: true, value });
}
function support(registration = new RegistrationMock()) {
  const container = new ContainerMock(registration);
  setNavigator("serviceWorker", container);
  return { registration, container };
}
beforeEach(() => {
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: false,
    media,
    addEventListener() {},
    removeEventListener() {},
  }));
  setNavigator("onLine", true);
});
afterEach(() => {
  cleanup();
  for (const [name, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(navigator, name, descriptor);
    else Reflect.deleteProperty(navigator, name);
  }
  descriptors.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("progressive web app lifecycle", () => {
  it("keeps unsupported browsers usable and announces offline status without inventing readiness", () => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    const { result } = renderHook(() =>
      usePwa({ canUpdate: true, enabled: true }),
    );
    expect(result.current.supported).toBe(false);
    expect(result.current.offlineReady).toBe(false);
    expect(result.current.canInstall).toBe(false);
    setNavigator("onLine", false);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(result.current.online).toBe(false);
    render(<PwaNotice pwa={result.current} />);
    expect(screen.getByRole("status").textContent).toContain(
      "You’re offline. You can still plan your meals.",
    );
  });

  it("registers only when enabled and uses the root service worker without HTTP-cache update reuse", async () => {
    const { container } = support();
    const disabled = renderHook(() =>
      usePwa({ canUpdate: true, enabled: false }),
    );
    expect(container.register).not.toHaveBeenCalled();
    disabled.unmount();
    const { result } = renderHook(() =>
      usePwa({ canUpdate: true, enabled: true }),
    );
    await waitFor(() => expect(result.current.offlineReady).toBe(true));
    expect(container.register).toHaveBeenCalledWith("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    expect(result.current.error).toBeNull();
  });

  it("treats initial service-worker control as offline readiness rather than an update", async () => {
    const reg = new RegistrationMock();
    reg.active = null;
    const { container } = support(reg);
    container.controller = null;
    container.ready = new Promise(() => {});
    const { result } = renderHook(() =>
      usePwa({ canUpdate: true, enabled: true }),
    );
    await waitFor(() => expect(container.register).toHaveBeenCalledOnce());
    expect(result.current.offlineReady).toBe(false);
    act(() => {
      container.controller = new WorkerMock();
      container.dispatchEvent(new Event("controllerchange"));
    });
    expect(result.current.offlineReady).toBe(true);
    expect(result.current.updateAvailable).toBe(false);
    expect(result.current.updating).toBe(false);
  });

  it("leaves a waiting update untouched until permitted and explicitly accepted", async () => {
    const reg = new RegistrationMock();
    reg.waiting = new WorkerMock();
    support(reg);
    const { result, rerender } = renderHook(
      ({ canUpdate }) => usePwa({ canUpdate, enabled: true }),
      { initialProps: { canUpdate: false } },
    );
    await waitFor(() => expect(result.current.updateAvailable).toBe(true));
    expect(reg.waiting.postMessage).not.toHaveBeenCalled();
    const notice = render(<PwaNotice pwa={result.current} />);
    expect(
      (screen.getByRole("button", { name: "Update" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    act(() => result.current.applyUpdate());
    expect(reg.waiting.postMessage).not.toHaveBeenCalled();
    expect(result.current.updating).toBe(false);
    expect(result.current.feedback).toContain("Finish your meal changes");
    rerender({ canUpdate: true });
    notice.rerender(<PwaNotice pwa={result.current} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Update" }));
    expect(reg.waiting.postMessage).toHaveBeenCalledExactlyOnceWith({
      type: "SKIP_WAITING",
    });
    expect(result.current.updating).toBe(true);
  });

  it("does not automatically activate an update that takes control from another tab", async () => {
    const { container } = support();
    const { result } = renderHook(() =>
      usePwa({ canUpdate: false, enabled: true }),
    );
    await waitFor(() => expect(result.current.offlineReady).toBe(true));
    act(() => {
      container.controller = new WorkerMock();
      container.dispatchEvent(new Event("controllerchange"));
    });
    expect(result.current.updateAvailable).toBe(true);
    expect(result.current.updating).toBe(false);
    act(() => result.current.applyUpdate());
    expect(result.current.updating).toBe(false);
    expect(result.current.feedback).toContain("Finish your meal changes");
  });

  it("pauses an accepted update if editing starts before the new worker takes control", async () => {
    const registration = new RegistrationMock();
    registration.waiting = new WorkerMock();
    const { container } = support(registration);
    const { result, rerender } = renderHook(
      ({ canUpdate }) => usePwa({ canUpdate, enabled: true }),
      { initialProps: { canUpdate: true } },
    );
    await waitFor(() => expect(result.current.updateAvailable).toBe(true));
    act(() => result.current.applyUpdate());
    expect(registration.waiting.postMessage).toHaveBeenCalledWith({
      type: "SKIP_WAITING",
    });
    rerender({ canUpdate: false });
    act(() => {
      container.controller = new WorkerMock();
      container.dispatchEvent(new Event("controllerchange"));
    });
    expect(result.current.updating).toBe(false);
    expect(result.current.updateAvailable).toBe(true);
    expect(result.current.feedback).toContain("Finish your meal changes");
  });

  it("blocks the real app's waiting update while a meal sheet contains an unsaved draft", async () => {
    vi.stubEnv("PROD", true);
    vi.stubGlobal("scrollTo", () => {});
    localStorage.clear();
    window.history.replaceState(null, "", "/");
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute("open", "");
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.removeAttribute("open");
      },
    });
    const registration = new RegistrationMock();
    registration.waiting = new WorkerMock();
    support(registration);
    const user = userEvent.setup();
    render(<App />);
    const update = await screen.findByRole("button", { name: "Update" });
    expect((update as HTMLButtonElement).disabled).toBe(false);
    await user.click(screen.getByRole("button", { name: "Add meal" }));
    await user.type(screen.getByLabelText(/Meal name/), "Keep this draft safe");
    expect((update as HTMLButtonElement).disabled).toBe(true);
    await user.click(update);
    expect(registration.waiting.postMessage).not.toHaveBeenCalled();
    expect((screen.getByLabelText(/Meal name/) as HTMLInputElement).value).toBe(
      "Keep this draft safe",
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("offers an install button only after a browser prompt and offline readiness, then handles acceptance", async () => {
    support();
    const { result } = renderHook(() =>
      usePwa({ canUpdate: true, enabled: true }),
    );
    expect(result.current.canInstall).toBe(false);
    await waitFor(() => expect(result.current.offlineReady).toBe(true));
    expect(result.current.canInstall).toBe(false);
    const prompt = vi.fn(async () => {});
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(event, {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted", platform: "web" }),
    });
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    const panel = render(
      <InstallApp pwa={result.current} onExport={() => {}} />,
    );
    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "Install On My Plate" }),
    );
    expect(prompt).toHaveBeenCalledOnce();
    expect(result.current.feedback).toContain("Installation requested");
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    panel.rerender(<InstallApp pwa={result.current} onExport={() => {}} />);
    expect(result.current.installed).toBe(true);
    expect(
      screen.queryByRole("button", { name: "Install On My Plate" }),
    ).toBeNull();
    expect(screen.getByText("On My Plate is installed")).toBeTruthy();
  });

  it("shows iPhone installation and explicit export/import storage-transfer guidance", () => {
    setNavigator(
      "userAgent",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile Safari/604.1",
    );
    const { result } = renderHook(() =>
      usePwa({ canUpdate: true, enabled: false }),
    );
    const exportMeals = vi.fn();
    render(<InstallApp pwa={result.current} onExport={exportMeals} />);
    expect(screen.getByText("On iPhone or iPad")).toBeTruthy();
    expect(
      screen.getByText(
        /Safari and an iPhone Home Screen app keep separate local storage/,
      ),
    ).toBeTruthy();
    expect(screen.getByText("Open as Web App")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Install On My Plate" }),
    ).toBeNull();
    fireClick(
      screen.getByRole("button", { name: "Export meals before installing" }),
    );
    expect(exportMeals).toHaveBeenCalledOnce();
  });

  it("reports setup failure while retaining an online, usable app state", async () => {
    const { container } = support();
    container.register.mockRejectedValueOnce(new Error("Registration failed"));
    const { result } = renderHook(() =>
      usePwa({ canUpdate: true, enabled: true }),
    );
    await waitFor(() =>
      expect(result.current.error).toContain("Offline setup could not finish"),
    );
    expect(result.current.online).toBe(true);
    expect(result.current.offlineReady).toBe(false);
    expect(result.current.updating).toBe(false);
  });
});

function fireClick(element: HTMLElement) {
  act(() => element.click());
}
