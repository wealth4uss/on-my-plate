// @vitest-environment jsdom
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MealEditor } from "../src/components/MealEditor";

beforeAll(() => {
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
});
beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: true,
    media,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function EditorHarness({ onSave = () => {} }: { onSave?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open meal sheet</button>
      {open && (
        <MealEditor
          editor={{ date: "2027-01-01", category: "breakfast" }}
          onClose={() => setOpen(false)}
          onSave={onSave}
        />
      )}
    </>
  );
}

describe("meal sheet safety", () => {
  it("keeps a dirty draft through Cancel until the user explicitly discards it", async () => {
    const user = userEvent.setup();
    const save = vi.fn();
    render(<EditorHarness onSave={save} />);
    const trigger = screen.getByRole("button", { name: "Open meal sheet" });
    await user.click(trigger);
    await user.type(screen.getByLabelText(/Meal name/), "A draft breakfast");
    const beforeUnload = new Event("beforeunload", { cancelable: true });
    act(() => {
      window.dispatchEvent(beforeUnload);
    });
    expect(beforeUnload.defaultPrevented).toBe(true);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByRole("alert", { name: "Unsaved meal changes" }),
    ).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Save meal" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Keep editing" }),
    );
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect((screen.getByLabelText(/Meal name/) as HTMLInputElement).value).toBe(
      "A draft breakfast",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(save).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger);
    const cleanUnload = new Event("beforeunload", { cancelable: true });
    act(() => {
      window.dispatchEvent(cleanUnload);
    });
    expect(cleanUnload.defaultPrevented).toBe(false);
  });

  it("protects a dirty draft against native Escape/cancel and backdrop dismissal", async () => {
    const user = userEvent.setup();
    render(<EditorHarness />);
    await user.click(screen.getByRole("button", { name: "Open meal sheet" }));
    await user.type(screen.getByLabelText(/Meal name/), "Do not lose this");
    const dialog = screen.getByRole("dialog");
    const nativeCancel = new Event("cancel", { cancelable: true });
    act(() => {
      dialog.dispatchEvent(nativeCancel);
    });
    expect(nativeCancel.defaultPrevented).toBe(true);
    expect(
      screen.getByRole("alert", { name: "Unsaved meal changes" }),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    fireEvent.click(dialog, { clientX: -10, clientY: -10 });
    expect(
      screen.getByRole("alert", { name: "Unsaved meal changes" }),
    ).toBeTruthy();
    expect((screen.getByLabelText(/Meal name/) as HTMLInputElement).value).toBe(
      "Do not lose this",
    );
  });

  it("closes a pristine sheet immediately and returns focus and body scrolling", async () => {
    const user = userEvent.setup();
    const oldPosition = document.body.style.position;
    const oldOverflow = document.body.style.overflow;
    render(<EditorHarness />);
    const trigger = screen.getByRole("button", { name: "Open meal sheet" });
    await user.click(trigger);
    expect(document.body.style.position).toBe("fixed");
    expect(document.body.style.overflow).toBe("hidden");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.position).toBe(oldPosition);
    expect(document.body.style.overflow).toBe(oldOverflow);
    expect(document.activeElement).toBe(trigger);
  });

  it("updates sheet geometry from the visual viewport when the keyboard opens", async () => {
    const viewport = Object.assign(new EventTarget(), {
      height: 844,
      offsetTop: 0,
    });
    vi.stubGlobal("visualViewport", viewport);
    vi.stubGlobal("innerHeight", 844);
    const user = userEvent.setup();
    render(<EditorHarness />);
    await user.click(screen.getByRole("button", { name: "Open meal sheet" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog.style.getPropertyValue("--sheet-height")).toBe("844px");
    const field = within(dialog).getByLabelText(/Meal name/);
    const reveal = vi.fn();
    Object.defineProperty(field, "scrollIntoView", {
      configurable: true,
      value: reveal,
    });
    field.focus();
    act(() => {
      viewport.height = 480;
      viewport.offsetTop = 12;
      viewport.dispatchEvent(new Event("resize"));
    });
    expect(dialog.style.getPropertyValue("--sheet-height")).toBe("480px");
    expect(dialog.style.getPropertyValue("--sheet-top")).toBe("12px");
    expect(dialog.style.getPropertyValue("--sheet-bottom")).toBe("352px");
    expect(dialog.hasAttribute("data-keyboard-open")).toBe(true);
    await waitFor(() =>
      expect(reveal).toHaveBeenCalledWith({
        block: "nearest",
        inline: "nearest",
      }),
    );
    act(() => {
      viewport.height = 844;
      viewport.offsetTop = 0;
      viewport.dispatchEvent(new Event("resize"));
    });
    expect(dialog.hasAttribute("data-keyboard-open")).toBe(false);
  });
});
