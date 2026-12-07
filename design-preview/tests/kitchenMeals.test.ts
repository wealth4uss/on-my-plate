// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadKitchenMeals, PREVIEW_MEALS_KEY, useKitchenMeals } from "../src/useKitchenMeals";
import { PREVIEW_PLANS_KEY } from "../src/previewPlans";
import { PREVIEW_FOODS_KEY } from "../src/foodLibrary";
import { createBackup, parseBackup } from "../../src/lib/meals";
import type { Meal } from "../../src/lib/meals";

const meal: Meal = {
  id: "my-existing-preview-meal", name: "Family’s favourite breakfast", category: "breakfast",
  date: "2027-01-01", note: "Keep the ID, date and note exactly. 🍽️",
};
const legacyFood = {
  id: "previously-deleted-custom-food", name: "Àmàlà & ẹ̀fọ́", category: "dinner", detail: "A family note",
};
const legacy = JSON.stringify({ version: 1, plans: {
  "2026-12-31": { dinner: { food: legacyFood, kept: true } },
  "2027-01-01": { dinner: { food: { ...legacyFood, name: "New Year’s dinner" }, kept: false } },
} });
const productionSentinels = {
  "on-my-plate:meals:v1": "original production meals",
  "on-my-plate:foods:v1": "original production foods",
  "on-my-plate:theme:v1": "dark",
  "on-my-plate:kitchen:v1": "original production kitchen",
};
beforeEach(() => {
  localStorage.clear();
  for (const [key, value] of Object.entries(productionSentinels)) localStorage.setItem(key, value);
});
afterEach(() => {
  cleanup();
  for (const [key, value] of Object.entries(productionSentinels)) expect(localStorage.getItem(key)).toBe(value);
  vi.restoreAllMocks();
});

describe("preview meal snapshot migration and persistence", () => {
  it("starts empty and does not seed fake plans or write any key while loading", () => {
    expect(loadKitchenMeals()).toEqual({ meals: [], error: null, protected: false });
    expect(localStorage.getItem(PREVIEW_MEALS_KEY)).toBeNull();
    expect(localStorage.getItem(PREVIEW_PLANS_KEY)).toBeNull();
  });

  it("copies every existing legacy snapshot without consulting or changing the old food library", () => {
    localStorage.setItem(PREVIEW_PLANS_KEY, legacy);
    localStorage.setItem(PREVIEW_FOODS_KEY, "Original library may even be unreadable or have removed foods");
    const result = loadKitchenMeals();
    expect(result.error).toBeNull();
    expect(result.meals).toEqual([
      { id: "legacy-preview-2026-12-31-dinner", name: "Àmàlà & ẹ̀fọ́", category: "dinner", date: "2026-12-31", note: "A family note" },
      { id: "legacy-preview-2027-01-01-dinner", name: "New Year’s dinner", category: "dinner", date: "2027-01-01", note: "A family note" },
    ]);
    expect(localStorage.getItem(PREVIEW_MEALS_KEY)).toBeNull();
    expect(localStorage.getItem(PREVIEW_PLANS_KEY)).toBe(legacy);
    expect(localStorage.getItem(PREVIEW_FOODS_KEY)).toBe("Original library may even be unreadable or have removed foods");
  });

  it("persists the copied snapshots alongside new meals without changing either old source", () => {
    localStorage.setItem(PREVIEW_PLANS_KEY, legacy);
    localStorage.setItem(PREVIEW_FOODS_KEY, "old library bytes");
    const notify = vi.fn();
    const { result, unmount } = renderHook(() => useKitchenMeals(notify));
    const original = result.current.meals;
    act(() => { result.current.persist([...result.current.mealsRef.current, meal], "Added."); });
    expect(parseBackup(localStorage.getItem(PREVIEW_MEALS_KEY)!)).toEqual([...original, meal]);
    expect(localStorage.getItem(PREVIEW_PLANS_KEY)).toBe(legacy);
    expect(localStorage.getItem(PREVIEW_FOODS_KEY)).toBe("old library bytes");
    unmount();
    expect(loadKitchenMeals().meals).toEqual([...original, meal]);
  });

  it("prefers the current kitchen meal snapshot and never re-adds removed legacy meals", () => {
    localStorage.setItem(PREVIEW_PLANS_KEY, legacy);
    localStorage.setItem(PREVIEW_MEALS_KEY, createBackup([meal]));
    expect(loadKitchenMeals().meals).toEqual([meal]);
    localStorage.setItem(PREVIEW_MEALS_KEY, createBackup([]));
    expect(loadKitchenMeals().meals).toEqual([]);
    expect(localStorage.getItem(PREVIEW_PLANS_KEY)).toBe(legacy);
  });

  it.each(["legacy", "current"] as const)("protects corrupt %s originals instead of overwriting or falling back silently", (source) => {
    const original = "{my unreadable original";
    const key = source === "legacy" ? PREVIEW_PLANS_KEY : PREVIEW_MEALS_KEY;
    localStorage.setItem(PREVIEW_PLANS_KEY, source === "legacy" ? original : legacy);
    if (source === "current") localStorage.setItem(PREVIEW_MEALS_KEY, original);
    const notify = vi.fn();
    const { result } = renderHook(() => useKitchenMeals(notify));
    expect(result.current.error).toMatch(/original is protected/);
    act(() => { expect(result.current.persist([meal], "Added.")).toBe(false); });
    expect(localStorage.getItem(key)).toBe(original);
    expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ error: true }));
    if (source === "legacy") expect(localStorage.getItem(PREVIEW_MEALS_KEY)).toBeNull();
    act(() => { expect(result.current.persist([meal], "Restored.", undefined, true)).toBe(true); });
    expect(parseBackup(localStorage.getItem(PREVIEW_MEALS_KEY)!)).toEqual([meal]);
    if (source === "legacy") expect(localStorage.getItem(PREVIEW_PLANS_KEY)).toBe(original);
  });

  it("keeps exportable in-memory meals on quota failure and protects them against a cross-tab refresh", () => {
    const original = createBackup([]);
    localStorage.setItem(PREVIEW_MEALS_KEY, original);
    const notify = vi.fn();
    const { result } = renderHook(() => useKitchenMeals(notify));
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("Full", "QuotaExceededError"); });
    act(() => { result.current.persist([meal], "Added."); });
    expect(result.current.mealsRef.current).toEqual([meal]);
    expect(result.current.error).toMatch(/in this tab only/);
    expect(localStorage.getItem(PREVIEW_MEALS_KEY)).toBe(original);
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: PREVIEW_MEALS_KEY })); });
    expect(result.current.meals).toEqual([meal]);
    expect(result.current.error).toMatch(/unsaved meals/);
    expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ error: true }));
  });

  it("allows adding, editing and removing meals in memory when storage is unavailable from the start", () => {
    const getItem = Storage.prototype.getItem;
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (this: Storage, key: string) {
      if (key.startsWith("on-my-plate:design-preview:")) throw new DOMException("Blocked", "SecurityError");
      return getItem.call(this, key);
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("Blocked", "SecurityError"); });
    const notify = vi.fn();
    const { result } = renderHook(() => useKitchenMeals(notify));
    expect(result.current.error).toMatch(/tab only|unavailable|can’t be read/);
    act(() => { expect(result.current.persist([meal], "Added.")).toBe(true); });
    expect(result.current.mealsRef.current).toEqual([meal]);
    const edited = { ...meal, name: "Edited while offline", note: "Still exportable" };
    act(() => { expect(result.current.persist([edited], "Edited.")).toBe(true); });
    expect(parseBackup(createBackup(result.current.mealsRef.current))).toEqual([edited]);
    act(() => { expect(result.current.persist([], "Removed.")).toBe(true); });
    expect(result.current.meals).toEqual([]);
    expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ error: true }));
  });
});
