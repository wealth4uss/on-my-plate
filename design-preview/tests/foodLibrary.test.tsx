// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFoodLibrary } from "../src/useFoodLibrary";
import {
  PREVIEW_FOODS_KEY,
  initialFoodLibrary,
  loadFoodLibrary,
  validateFoodLibrary,
} from "../src/foodLibrary";
import type { RemovedFood } from "../src/foodLibrary";
import { initialFoods } from "../src/model";

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("preview food removal and local persistence", () => {
  it("never reads or writes production stores and does not write defaults on first load", () => {
    const productionMeals = '{"version":1,"meals":[{"id":"my-meal"}]}';
    const productionFoods = '{"version":1,"customFoods":[]}';
    localStorage.setItem("on-my-plate:meals:v1", productionMeals);
    localStorage.setItem("on-my-plate:foods:v1", productionFoods);
    const reads = vi.spyOn(Storage.prototype, "getItem");
    const writes = vi.spyOn(Storage.prototype, "setItem");
    const view = renderHook(() => useFoodLibrary());
    expect(view.result.current.activeFoods).toHaveLength(initialFoods.length);
    expect(writes).not.toHaveBeenCalled();
    expect(reads.mock.calls).toEqual([[PREVIEW_FOODS_KEY]]);
    act(() => {
      view.result.current.removeFood("avocado-toast");
    });
    expect(writes.mock.calls.map(([key]) => key)).toEqual([PREVIEW_FOODS_KEY]);
    expect(localStorage.getItem("on-my-plate:meals:v1")).toBe(productionMeals);
    expect(localStorage.getItem("on-my-plate:foods:v1")).toBe(productionFoods);
  });

  it("keeps a removed built-in out of active foods and favourites after reopening", () => {
    const view = renderHook(() => useFoodLibrary());
    act(() => {
      view.result.current.removeFood("avocado-toast");
    });
    expect(
      view.result.current.activeFoods.some(
        (food) => food.id === "avocado-toast",
      ),
    ).toBe(false);
    expect(view.result.current.favourites.has("avocado-toast")).toBe(false);
    expect(view.result.current.removedBuiltins.map((food) => food.id)).toEqual([
      "avocado-toast",
    ]);
    // Existing plan snapshots may still find the definition; removal is not mutation.
    expect(
      view.result.current.allFoods.find((food) => food.id === "avocado-toast"),
    ).toEqual(initialFoods[0]);
    view.unmount();
    const reopened = renderHook(() => useFoodLibrary());
    expect(
      reopened.result.current.activeFoods.some(
        (food) => food.id === "avocado-toast",
      ),
    ).toBe(false);
    expect(reopened.result.current.favourites.has("avocado-toast")).toBe(false);
  });

  it("Undo restores a removed built-in's exact edit and favourite selection", () => {
    const view = renderHook(() => useFoodLibrary());
    let removal: RemovedFood | null = null;
    act(() => {
      expect(
        view.result.current.editFood("avocado-toast", {
          name: "My avocado toast",
          category: "lunch",
        }),
      ).toBe(true);
      removal = view.result.current.removeFood("avocado-toast");
    });
    expect(removal).toMatchObject({ builtin: true, wasFavourite: true });
    act(() => {
      expect(view.result.current.undoRemoval(removal!)).toBe(true);
    });
    expect(
      view.result.current.activeFoods.find(
        (food) => food.id === "avocado-toast",
      ),
    ).toMatchObject({ name: "My avocado toast", category: "lunch" });
    expect(view.result.current.favourites.has("avocado-toast")).toBe(true);
    expect(initialFoods[0]).toMatchObject({
      name: "Avocado & eggs on toast",
      category: "breakfast",
    });
    expect(loadFoodLibrary().snapshot).toEqual(view.result.current.snapshot);
  });

  it("restores built-ins across refresh without inventing a previous favourite selection", () => {
    const first = renderHook(() => useFoodLibrary());
    act(() => {
      first.result.current.removeFood("pancakes");
      first.result.current.removeFood("berry-oats");
    });
    first.unmount();
    const reopened = renderHook(() => useFoodLibrary());
    act(() => {
      expect(reopened.result.current.restoreBuiltin("pancakes")).toBe(true);
      expect(reopened.result.current.restoreBuiltin("berry-oats")).toBe(true);
    });
    expect(reopened.result.current.favourites.has("pancakes")).toBe(false);
    expect(reopened.result.current.favourites.has("berry-oats")).toBe(true);
    expect(reopened.result.current.removedBuiltins).toEqual([]);
    reopened.unmount();
    const final = renderHook(() => useFoodLibrary());
    expect(final.result.current.activeFoods).toHaveLength(initialFoods.length);
  });

  it("deletes custom foods durably and Undo restores their ID, category, and favourite state", () => {
    const view = renderHook(() => useFoodLibrary());
    let customId = "";
    let removal: RemovedFood | null = null;
    act(() => {
      customId = view.result.current.addFood("Plantain chips", "snacks")!.id;
      removal = view.result.current.removeFood(customId);
    });
    expect(
      view.result.current.activeFoods.some((food) => food.id === customId),
    ).toBe(false);
    expect(
      view.result.current.allFoods.some((food) => food.id === customId),
    ).toBe(false);
    expect(loadFoodLibrary().snapshot.customFoods).toEqual([]);
    act(() => {
      expect(view.result.current.undoRemoval(removal!)).toBe(true);
    });
    expect(
      view.result.current.activeFoods.find((food) => food.id === customId),
    ).toMatchObject({ name: "Plantain chips", category: "snacks" });
    expect(view.result.current.favourites.has(customId)).toBe(true);
    act(() => {
      view.result.current.removeFood(customId);
    });
    view.unmount();
    const reopened = renderHook(() => useFoodLibrary());
    expect(
      reopened.result.current.allFoods.some((food) => food.id === customId),
    ).toBe(false);
  });

  it("persists edits to custom foods without creating a new food ID", () => {
    const view = renderHook(() => useFoodLibrary());
    let id = "";
    act(() => {
      id = view.result.current.addFood("My sandwich", "lunch")!.id;
      view.result.current.editFood(id, {
        name: "  Grilled sandwich  ",
        category: "dinner",
      });
    });
    view.unmount();
    const reopened = renderHook(() => useFoodLibrary());
    expect(
      reopened.result.current.activeFoods.find((food) => food.id === id),
    ).toMatchObject({ id, name: "Grilled sandwich", category: "dinner" });
    expect(reopened.result.current.snapshot.customFoods).toHaveLength(1);
    expect(reopened.result.current.favourites.has(id)).toBe(true);
  });

  it("allows every food in a category to be removed without reintroducing a fallback food", () => {
    const view = renderHook(() => useFoodLibrary());
    act(() => {
      initialFoods
        .filter((food) => food.category === "breakfast")
        .forEach((food) => view.result.current.removeFood(food.id));
    });
    expect(
      view.result.current.activeFoods.filter(
        (food) => food.category === "breakfast",
      ),
    ).toEqual([]);
    view.unmount();
    const reopened = renderHook(() => useFoodLibrary());
    expect(
      reopened.result.current.activeFoods.filter(
        (food) => food.category === "breakfast",
      ),
    ).toEqual([]);
  });
});

describe("preview persistence safety", () => {
  it("rejects corrupt references and protects the original saved bytes from edits or removal", () => {
    const bad = {
      ...initialFoodLibrary(),
      removedBuiltinIds: ["unknown-food"],
    };
    expect(() => validateFoodLibrary(bad)).toThrow();
    const raw = JSON.stringify(bad);
    localStorage.setItem(PREVIEW_FOODS_KEY, raw);
    const view = renderHook(() => useFoodLibrary());
    expect(view.result.current.rawCorrupt).toBe(raw);
    act(() => {
      expect(view.result.current.removeFood("avocado-toast")).toBeNull();
      expect(
        view.result.current.editFood("berry-oats", {
          name: "Changed",
          category: "lunch",
        }),
      ).toBe(false);
    });
    expect(localStorage.getItem(PREVIEW_FOODS_KEY)).toBe(raw);
    expect(view.result.current.error).toMatch(/protected/);
  });

  it("keeps failed saves usable in memory and supports Undo without claiming persistence", () => {
    const view = renderHook(() => useFoodLibrary());
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    let removed: RemovedFood | null = null;
    act(() => {
      removed = view.result.current.removeFood("avocado-toast");
    });
    expect(removed).not.toBeNull();
    expect(
      view.result.current.activeFoods.some(
        (food) => food.id === "avocado-toast",
      ),
    ).toBe(false);
    expect(view.result.current.error).toMatch(/could not be saved/);
    act(() => {
      expect(view.result.current.undoRemoval(removed!)).toBe(true);
    });
    expect(
      view.result.current.activeFoods.some(
        (food) => food.id === "avocado-toast",
      ),
    ).toBe(true);
    expect(view.result.current.error).toMatch(/could not be saved/);
    expect(localStorage.getItem(PREVIEW_FOODS_KEY)).toBeNull();
  });

  it("handles unavailable storage while leaving initial choices usable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const view = renderHook(() => useFoodLibrary());
    expect(view.result.current.activeFoods).toHaveLength(initialFoods.length);
    expect(view.result.current.error).toMatch(/unavailable/);
  });

  it("synchronizes valid preview-only changes across tabs without consuming other storage events", () => {
    const view = renderHook(() => useFoodLibrary());
    const next = { ...initialFoodLibrary(), removedBuiltinIds: ["pancakes"] };
    localStorage.setItem(PREVIEW_FOODS_KEY, JSON.stringify(next));
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "another-app" }));
    });
    expect(
      view.result.current.activeFoods.some((food) => food.id === "pancakes"),
    ).toBe(true);
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: PREVIEW_FOODS_KEY }),
      );
    });
    expect(
      view.result.current.activeFoods.some((food) => food.id === "pancakes"),
    ).toBe(false);
  });
});
