// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { THEME_KEY, useTheme } from "../src/hooks/useTheme";
import { STORAGE_KEY } from "../src/lib/meals";

let dark = false;
let listeners: Set<() => void>;

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  document.documentElement.style.colorScheme = "";
  dark = false;
  listeners = new Set();
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => ({
      get matches() {
        return dark;
      },
      addEventListener: (_type: string, listener: () => void) =>
        listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) =>
        listeners.delete(listener),
    })),
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function changeSystem(next: boolean) {
  act(() => {
    dark = next;
    listeners.forEach((listener) => listener());
  });
}

describe("theme preference", () => {
  it("defaults to the operating system and follows changes", () => {
    dark = true;
    const { result } = renderHook(useTheme);
    expect(result.current.preference).toBe("system");
    expect(result.current.resolved).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    changeSystem(false);
    expect(result.current.resolved).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("remembers an explicit selection without changing meal data", () => {
    localStorage.setItem(STORAGE_KEY, '{"version":1,"meals":[]}');
    const first = renderHook(useTheme);
    act(() => first.result.current.setPreference("dark"));
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"version":1,"meals":[]}');
    first.unmount();
    const second = renderHook(useTheme);
    expect(second.result.current.preference).toBe("dark");
    changeSystem(false);
    expect(second.result.current.resolved).toBe("dark");
    act(() => second.result.current.setPreference("system"));
    expect(second.result.current.resolved).toBe("light");
    changeSystem(true);
    expect(second.result.current.resolved).toBe("dark");
  });

  it("syncs other-tab preference changes and resets to system after removal", () => {
    const { result } = renderHook(useTheme);
    act(() => {
      localStorage.setItem(THEME_KEY, "dark");
      window.dispatchEvent(
        new StorageEvent("storage", { key: THEME_KEY, newValue: "dark" }),
      );
    });
    expect(result.current.preference).toBe("dark");
    act(() => {
      localStorage.removeItem(THEME_KEY);
      window.dispatchEvent(
        new StorageEvent("storage", { key: THEME_KEY, newValue: null }),
      );
    });
    expect(result.current.preference).toBe("system");
    expect(result.current.resolved).toBe("light");
  });

  it("keeps the theme usable when browser storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    const { result } = renderHook(useTheme);
    expect(result.current.preference).toBe("system");
    expect(result.current.error).toMatch(/could not save/);
    act(() => result.current.setPreference("dark"));
    expect(result.current.resolved).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(result.current.error).toMatch(/could not save/);
  });

  it("applies the saved or system theme before React mounts", () => {
    const bootstrap = readFileSync("public/theme.js", "utf8");
    localStorage.setItem(THEME_KEY, "dark");
    new Function(bootstrap)();
    expect(document.documentElement.dataset.theme).toBe("dark");
    localStorage.setItem(THEME_KEY, "light");
    dark = true;
    new Function(bootstrap)();
    expect(document.documentElement.dataset.theme).toBe("light");
    localStorage.removeItem(THEME_KEY);
    new Function(bootstrap)();
    expect(document.documentElement.dataset.theme).toBe("dark");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Blocked");
    });
    expect(() => new Function(bootstrap)()).not.toThrow();
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});
