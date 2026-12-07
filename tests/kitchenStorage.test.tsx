// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INGREDIENTS, RECIPES } from "../shared/kitchen";
import { useKitchen } from "../src/hooks/useKitchen";
import { useKitchen as usePreviewKitchen } from "../design-preview/src/useKitchen";
import {
  KITCHEN_STORAGE_KEY, PREVIEW_KITCHEN_STORAGE_KEY, emptyKitchenSnapshot,
  loadKitchen, parseKitchenSnapshot, previewKitchenStorage,
  saveKitchen, validateKitchenSnapshot,
} from "../src/lib/kitchenStorage";

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const oldSources = {
  "on-my-plate:meals:v1": "original planned meal bytes",
  "on-my-plate:foods:v1": "original food library bytes, even if malformed",
  "on-my-plate:design-preview:foods:v1": "original preview food bytes",
  "on-my-plate:design-preview:plans:v1": "original preview plan bytes",
};
function seedOldSources() {
  for (const [key, value] of Object.entries(oldSources)) localStorage.setItem(key, value);
}
function expectOldSourcesUnchanged() {
  for (const [key, value] of Object.entries(oldSources)) expect(localStorage.getItem(key)).toBe(value);
}

describe("safe kitchen inventory storage", () => {
  it("starts empty without inferring stock from old foods or writing during migration", () => {
    seedOldSources();
    expect(loadKitchen()).toEqual({ snapshot: emptyKitchenSnapshot(true), error: null });
    expect(loadKitchen(undefined, previewKitchenStorage)).toEqual({ snapshot: emptyKitchenSnapshot(true), error: null });
    expect(localStorage.getItem(KITCHEN_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(PREVIEW_KITCHEN_STORAGE_KEY)).toBeNull();
    expectOldSourcesUnchanged();
  });

  it("validates availability and dates while retaining unknown recipe IDs for forwards compatibility", () => {
    const snapshot = {
      ...emptyKitchenSnapshot(),
      customIngredients: [{ id: "custom-ugu", name: "  Garden leaves  ", aliases: [" Garden greens "], group: "Custom ingredients" }],
      inventory: [{ ingredientId: INGREDIENTS[0].id, available: true }, { ingredientId: "custom-ugu", available: false }],
      plans: { "2027-01-01": { breakfast: "recipe-from-a-later-catalogue" } },
    };
    expect(saveKitchen(snapshot).error).toBeNull();
    const restored = loadKitchen().snapshot;
    expect(restored.inventory).toEqual(snapshot.inventory);
    expect(restored.customIngredients[0].name).toBe("Garden leaves");
    expect(restored.customIngredients[0].aliases).toEqual(["Garden greens"]);
    expect(restored.plans).toEqual(snapshot.plans);
    expect(parseKitchenSnapshot(localStorage.getItem(KITCHEN_STORAGE_KEY)!)).toEqual(restored);
  });

  it("rejects a known recipe assigned to an unsuitable meal category", () => {
    const lunchOnly = RECIPES.find((recipe) => !recipe.categories.includes("breakfast"))!;
    expect(lunchOnly).toBeDefined();
    expect(() => validateKitchenSnapshot({
      ...emptyKitchenSnapshot(), plans: { "2027-01-01": { breakfast: lunchOnly.id } },
    })).toThrow(/category/);
  });

  it.each([
    { version: 2 },
    { customIngredients: [{ id: INGREDIENTS[0].id, name: "Duplicate builtin" }] },
    { customIngredients: [{ id: "custom", name: "" }] },
    { customIngredients: [{ id: "custom", name: "Oil", aliases: [123] }] },
    { inventory: [{ ingredientId: "not-defined", available: true }] },
    { inventory: [{ ingredientId: INGREDIENTS[0].id, available: "yes" }] },
    { inventory: [{ ingredientId: INGREDIENTS[0].id, available: true }, { ingredientId: INGREDIENTS[0].id, available: false }] },
    { plans: { "2027-02-30": { lunch: "rice" } } },
    { plans: { "2027-01-01": { snacks: "rice" } } },
    { plans: { "2027-01-01": { dinner: null } } },
  ])("rejects malformed imported inventory or plans atomically (%#)", (invalid) => {
    expect(() => validateKitchenSnapshot({ ...emptyKitchenSnapshot(), ...invalid })).toThrow();
  });

  it("adds aliases as the existing ingredient, stores custom items, and persists unavailable states after remount", () => {
    seedOldSources();
    const { result, unmount } = renderHook(() => useKitchen());
    const builtin = INGREDIENTS.find((ingredient) => ingredient.aliases?.length) ?? INGREDIENTS[0];
    act(() => { result.current.addIngredient(builtin.aliases?.[0] ?? builtin.name); });
    act(() => { result.current.addIngredient(builtin.name.toUpperCase()); });
    act(() => { result.current.addIngredient("My home-grown greens"); });
    act(() => { result.current.setAvailable(builtin.id, false); });
    expect(result.current.snapshot.inventory).toHaveLength(2);
    expect(result.current.availableIds.has(builtin.id)).toBe(false);
    expect(result.current.snapshot.customIngredients).toHaveLength(1);
    const stored = result.current.snapshot;
    unmount();
    const restored = renderHook(() => useKitchen());
    expect(restored.result.current.snapshot).toEqual(stored);
    expect(restored.result.current.inventory.find((entry) => entry.ingredientId === builtin.id)?.available).toBe(false);
    expectOldSourcesUnchanged();
  });

  it("removes and restores built-ins and custom items without modifying saved suggestion plans", () => {
    const { result } = renderHook(() => useKitchen());
    let customId = "";
    act(() => { result.current.setAvailable(INGREDIENTS[0].id, true); });
    act(() => { customId = result.current.addIngredient("My garden produce")!.id; });
    act(() => { result.current.setAvailable(customId, false); });
    act(() => { result.current.setPlans({ "2026-12-31": { dinner: "my-kept-recipe" } }); });
    let builtinToken: ReturnType<typeof result.current.removeIngredient> = null;
    let customToken: ReturnType<typeof result.current.removeIngredient> = null;
    act(() => { builtinToken = result.current.removeIngredient(INGREDIENTS[0].id); });
    act(() => { customToken = result.current.removeIngredient(customId); });
    expect(result.current.snapshot.inventory).toEqual([]);
    expect(result.current.snapshot.customIngredients).toEqual([]);
    expect(result.current.ingredients.some((item) => item.id === INGREDIENTS[0].id)).toBe(true);
    act(() => { result.current.undoRemoval(builtinToken!); });
    act(() => { result.current.undoRemoval(customToken!); });
    expect(result.current.availableIds.has(INGREDIENTS[0].id)).toBe(true);
    expect(result.current.inventory.find((item) => item.ingredientId === customId)?.available).toBe(false);
    expect(result.current.snapshot.plans).toEqual({ "2026-12-31": { dinner: "my-kept-recipe" } });
  });

  it("keeps preview storage isolated from production and every legacy source", () => {
    seedOldSources();
    const production = JSON.stringify({ ...emptyKitchenSnapshot(), inventory: [{ ingredientId: INGREDIENTS[0].id, available: true }] });
    localStorage.setItem(KITCHEN_STORAGE_KEY, production);
    const { result, unmount } = renderHook(() => usePreviewKitchen());
    expect(result.current.snapshot.inventory).toEqual([]);
    act(() => { result.current.addIngredient("Custom preview ingredient"); });
    act(() => { result.current.setPlans({ "2027-01-01": { snack: "preview-snack" } }); });
    expect(localStorage.getItem(KITCHEN_STORAGE_KEY)).toBe(production);
    const preview = result.current.snapshot;
    unmount();
    const restored = renderHook(() => usePreviewKitchen());
    expect(restored.result.current.snapshot).toEqual(preview);
    expectOldSourcesUnchanged();
  });

  it("protects corrupt original data until a validated explicit recovery", () => {
    const original = "{corrupt original";
    localStorage.setItem(KITCHEN_STORAGE_KEY, original);
    const notify = vi.fn();
    const { result } = renderHook(() => useKitchen(notify));
    expect(result.current.rawCorrupt).toBe(original);
    act(() => { expect(result.current.addIngredient(INGREDIENTS[0].name)).toBeNull(); });
    expect(localStorage.getItem(KITCHEN_STORAGE_KEY)).toBe(original);
    expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ error: true }));
    act(() => { expect(result.current.applySnapshot(emptyKitchenSnapshot(), true)).toBe(true); });
    expect(result.current.rawCorrupt).toBeUndefined();
    act(() => { result.current.addIngredient(INGREDIENTS[0].name); });
    expect(loadKitchen().snapshot.inventory).toHaveLength(1);
  });

  it("retains exportable in-memory changes when browser saving fails and protects them from cross-tab overwrite", () => {
    const notify = vi.fn();
    const { result } = renderHook(() => useKitchen(notify));
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("Full", "QuotaExceededError"); });
    act(() => { result.current.addIngredient(INGREDIENTS[0].name); });
    expect(result.current.availableIds.has(INGREDIENTS[0].id)).toBe(true);
    expect(result.current.hasWorkingSnapshot).toBe(true);
    expect(result.current.error).toMatch(/could not be saved/);
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: KITCHEN_STORAGE_KEY })); });
    expect(result.current.snapshot.inventory).toHaveLength(1);
    expect(result.current.error).toMatch(/unsaved/);
    expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ error: true }));
  });

  it("synchronizes successful changes from other tabs without auto-decrementing availability when plans change", () => {
    const { result } = renderHook(() => useKitchen());
    saveKitchen({ ...emptyKitchenSnapshot(), inventory: [{ ingredientId: INGREDIENTS[0].id, available: true }] });
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: KITCHEN_STORAGE_KEY })); });
    const before = JSON.stringify(result.current.snapshot.inventory);
    act(() => { result.current.setPlans((plans) => ({ ...plans, "2027-01-01": { lunch: "rice" } })); });
    expect(JSON.stringify(result.current.snapshot.inventory)).toBe(before);
    expect(result.current.availableIds.has(INGREDIENTS[0].id)).toBe(true);
  });
});
