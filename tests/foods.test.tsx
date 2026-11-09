// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFoods } from "../src/hooks/useFoods";
import {
  FOODS_STORAGE_KEY,
  PRESET_FOODS,
  chooseSuggestedFoods,
  emptyFoodsSnapshot,
  loadFoods,
  parseFoodsSnapshot,
  saveFoods,
  validateFoodsSnapshot,
} from "../src/lib/foods";
import type { FoodsSnapshot } from "../src/lib/foods";
import { STORAGE_KEY } from "../src/lib/meals";

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("food library validation and suggestions", () => {
  it("starts with real catalogue options but no invented favourites or planned meals", () => {
    const storedMeals = JSON.stringify({
      version: 1,
      meals: [
        {
          id: "kept",
          name: "My own meal",
          date: "2027-01-01",
          category: "breakfast",
          note: "Leave me alone",
        },
      ],
    });
    localStorage.setItem(STORAGE_KEY, storedMeals);
    const result = loadFoods();
    expect(result).toEqual({
      snapshot: { version: 1, customFoods: [], favouriteIds: [] },
      error: null,
    });
    expect(localStorage.getItem(FOODS_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(storedMeals);
    expect(chooseSuggestedFoods(PRESET_FOODS, [])).toEqual({});
  });

  it("round trips custom snack foods and favourite selections in the versioned snapshot", () => {
    const snapshot: FoodsSnapshot = {
      version: 1,
      customFoods: [
        {
          id: "my-snack",
          name: "  Plantain chips  ",
          detail: "With a little pepper",
          category: "snack",
        },
      ],
      favouriteIds: ["my-snack", "berry-oats"],
    };
    expect(saveFoods(snapshot)).toEqual({ error: null });
    expect(loadFoods().snapshot).toEqual({
      ...snapshot,
      customFoods: [{ ...snapshot.customFoods[0], name: "Plantain chips" }],
    });
    expect(
      parseFoodsSnapshot(localStorage.getItem(FOODS_STORAGE_KEY)!),
    ).toEqual(loadFoods().snapshot);
  });

  it("rejects the entire backup library when IDs, references, categories, or media are invalid", () => {
    const valid = {
      id: "custom",
      name: "Toast",
      category: "breakfast",
      detail: "Favourite",
    };
    const invalid = [
      { version: 2, customFoods: [], favouriteIds: [] },
      { version: 1, customFoods: [valid, valid], favouriteIds: [] },
      {
        version: 1,
        customFoods: [{ ...valid, id: "berry-oats" }],
        favouriteIds: [],
      },
      {
        version: 1,
        customFoods: [{ ...valid, category: "snacks" }],
        favouriteIds: [],
      },
      {
        version: 1,
        customFoods: [
          { ...valid, image: "https://tracking.example.com/pixel.jpg" },
        ],
        favouriteIds: [],
      },
      { version: 1, customFoods: [], favouriteIds: ["missing-food"] },
      {
        version: 1,
        customFoods: [],
        favouriteIds: ["berry-oats", "berry-oats"],
      },
      { version: 1, customFoods: [{ ...valid, name: " " }], favouriteIds: [] },
    ];
    for (const value of invalid)
      expect(() => validateFoodsSnapshot(value)).toThrow();
  });

  it("selects only actual favourites and rotates predictably without borrowing across categories", () => {
    const favouriteIds = new Set(["avocado-toast", "berry-oats", "pasta"]);
    const first = chooseSuggestedFoods(PRESET_FOODS, favouriteIds);
    const second = chooseSuggestedFoods(PRESET_FOODS, favouriteIds, 1);
    expect(first.breakfast?.id).toBe("avocado-toast");
    expect(second.breakfast?.id).toBe("berry-oats");
    expect(second.dinner?.id).toBe("pasta");
    expect(second.lunch).toBeUndefined();
    expect(second.snack).toBeUndefined();
    expect(
      chooseSuggestedFoods(PRESET_FOODS, favouriteIds, -1).breakfast?.id,
    ).toBe("berry-oats");
    expect(
      chooseSuggestedFoods(PRESET_FOODS, favouriteIds, Number.NaN),
    ).toEqual(first);
  });

  it("handles unavailable storage and keeps corrupt original bytes untouched", () => {
    localStorage.setItem(FOODS_STORAGE_KEY, "{broken-original");
    const corrupt = loadFoods();
    expect(corrupt.rawCorrupt).toBe("{broken-original");
    expect(corrupt.error).toMatch(/protected/);
    expect(localStorage.getItem(FOODS_STORAGE_KEY)).toBe("{broken-original");
    const inaccessible = {
      getItem: () => {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    expect(loadFoods(inaccessible).error).toMatch(/this tab only/);
  });
});

describe("persisted food library interactions", () => {
  it("saves favourites, shares current state across immediate changes, and restores them on reopening", () => {
    const notify = vi.fn();
    const view = renderHook(() => useFoods(notify));
    act(() => {
      expect(view.result.current.toggleFavourite("berry-oats")).toBe(true);
      expect(view.result.current.toggleFavourite("pasta")).toBe(true);
    });
    expect(view.result.current.favourites).toEqual(
      new Set(["berry-oats", "pasta"]),
    );
    act(() => {
      view.result.current.toggleFavourite("berry-oats");
    });
    view.unmount();
    const reopened = renderHook(() => useFoods());
    expect(reopened.result.current.favourites).toEqual(new Set(["pasta"]));
    expect(reopened.result.current.customFoods).toEqual([]);
    expect(notify).toHaveBeenCalledWith({
      message: "Removed from your favourites.",
      error: false,
    });
  });

  it("adds and selects a custom food, validates names, and reuses the same name/category", () => {
    const notify = vi.fn();
    const view = renderHook(() => useFoods(notify));
    let createdId = "";
    act(() => {
      const food = view.result.current.addFood({
        name: "  Moi moi  ",
        category: "lunch",
      });
      expect(food?.name).toBe("Moi moi");
      createdId = food!.id;
    });
    expect(view.result.current.favourites.has(createdId)).toBe(true);
    act(() => {
      expect(
        view.result.current.addFood({ name: "moi moi", category: "lunch" })?.id,
      ).toBe(createdId);
    });
    expect(view.result.current.customFoods).toHaveLength(1);
    const before = localStorage.getItem(FOODS_STORAGE_KEY);
    act(() => {
      expect(
        view.result.current.addFood({ name: " ", category: "lunch" }),
      ).toBeNull();
    });
    expect(localStorage.getItem(FOODS_STORAGE_KEY)).toBe(before);
    expect(view.result.current.customFoods).toHaveLength(1);
    expect(view.result.current.snapshotRef.current).toEqual(
      loadFoods().snapshot,
    );
  });

  it("keeps changes usable and exportable in memory if saving fails", () => {
    const view = renderHook(() => useFoods());
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota full");
    });
    act(() => {
      expect(
        view.result.current.addFood({ name: "Akara", category: "breakfast" }),
      ).not.toBeNull();
    });
    expect(view.result.current.customFoods[0].name).toBe("Akara");
    expect(view.result.current.error).toMatch(/still in this tab/);
    expect(
      validateFoodsSnapshot(view.result.current.snapshotRef.current)
        .customFoods[0].name,
    ).toBe("Akara");
    expect(localStorage.getItem(FOODS_STORAGE_KEY)).toBeNull();
  });

  it("blocks accidental corrupt-data replacement and only recovers through an explicit valid restore", () => {
    const original = "this is my unreadable library";
    localStorage.setItem(FOODS_STORAGE_KEY, original);
    localStorage.setItem(STORAGE_KEY, "untouched meal bytes");
    const notify = vi.fn();
    const view = renderHook(() => useFoods(notify));
    act(() => {
      expect(view.result.current.toggleFavourite("pasta")).toBe(false);
      expect(
        view.result.current.addFood({ name: "Eba", category: "dinner" }),
      ).toBeNull();
      expect(view.result.current.applySnapshot(emptyFoodsSnapshot())).toBe(
        false,
      );
    });
    expect(localStorage.getItem(FOODS_STORAGE_KEY)).toBe(original);
    act(() => {
      expect(
        view.result.current.applySnapshot(
          { version: 1, customFoods: [], favouriteIds: ["pasta"] },
          true,
        ),
      ).toBe(true);
    });
    expect(view.result.current.rawCorrupt).toBeUndefined();
    expect(view.result.current.error).toBeNull();
    expect(view.result.current.favourites).toEqual(new Set(["pasta"]));
    expect(localStorage.getItem(STORAGE_KEY)).toBe("untouched meal bytes");
  });

  it("uses a validated snapshot to support full-backup restore and Undo without changing meals", () => {
    localStorage.setItem(STORAGE_KEY, "existing meal record");
    const view = renderHook(() => useFoods());
    act(() => {
      view.result.current.toggleFavourite("berry-oats");
    });
    const previous = view.result.current.snapshotRef.current;
    act(() => {
      view.result.current.applySnapshot(
        {
          version: 1,
          customFoods: [
            {
              id: "import",
              name: "Imported dish",
              category: "dinner",
              detail: "Personal note",
            },
          ],
          favouriteIds: ["import"],
        },
        true,
      );
    });
    expect(view.result.current.customFoods[0].name).toBe("Imported dish");
    act(() => {
      view.result.current.applySnapshot(previous, true);
    });
    expect(view.result.current.customFoods).toEqual([]);
    expect(view.result.current.favourites).toEqual(new Set(["berry-oats"]));
    expect(localStorage.getItem(STORAGE_KEY)).toBe("existing meal record");
  });

  it("exposes an exportable recovered snapshot even if corrupt originals remain because saving fails", () => {
    const original = "unreadable food library";
    localStorage.setItem(FOODS_STORAGE_KEY, original);
    const view = renderHook(() => useFoods());
    expect(view.result.current.hasWorkingSnapshot).toBe(false);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage full");
    });
    const recovered: FoodsSnapshot = {
      version: 1,
      customFoods: [
        {
          id: "recovered-food",
          name: "Recovered favourite",
          category: "lunch",
          detail: "Keep this in the backup",
        },
      ],
      favouriteIds: ["recovered-food"],
    };
    act(() => {
      expect(view.result.current.applySnapshot(recovered, true)).toBe(true);
    });
    expect(view.result.current.rawCorrupt).toBe(original);
    expect(localStorage.getItem(FOODS_STORAGE_KEY)).toBe(original);
    expect(view.result.current.error).toMatch(/still in this tab/);
    expect(view.result.current.hasWorkingSnapshot).toBe(true);
    expect(
      validateFoodsSnapshot(view.result.current.snapshotRef.current),
    ).toEqual(recovered);
  });

  it("syncs valid changes from another tab and rejects corrupted cross-tab data", () => {
    const view = renderHook(() => useFoods());
    act(() => {
      saveFoods({ version: 1, customFoods: [], favouriteIds: ["salmon"] });
      window.dispatchEvent(
        new StorageEvent("storage", { key: FOODS_STORAGE_KEY }),
      );
    });
    expect(view.result.current.favourites).toEqual(new Set(["salmon"]));
    act(() => {
      localStorage.setItem(FOODS_STORAGE_KEY, "broken other tab");
      window.dispatchEvent(
        new StorageEvent("storage", { key: FOODS_STORAGE_KEY }),
      );
    });
    expect(view.result.current.favourites).toEqual(new Set(["salmon"]));
    expect(view.result.current.rawCorrupt).toBe("broken other tab");
    expect(view.result.current.hasWorkingSnapshot).toBe(true);
    expect(view.result.current.error).toMatch(/protected/);
  });

  it("does not replace an unsaved in-memory library after another tab changes", () => {
    const view = renderHook(() => useFoods());
    const blocked = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("quota full");
      });
    act(() => {
      view.result.current.toggleFavourite("pasta");
    });
    blocked.mockRestore();
    act(() => {
      saveFoods({ version: 1, customFoods: [], favouriteIds: ["salmon"] });
      window.dispatchEvent(
        new StorageEvent("storage", { key: FOODS_STORAGE_KEY }),
      );
    });
    expect(view.result.current.favourites).toEqual(new Set(["pasta"]));
    expect(view.result.current.error).toMatch(/unsaved foods are still here/);
  });
});
