import { INGREDIENTS, findRecipe } from "../../shared/kitchen";
import type { Ingredient, MealCategory } from "../../shared/kitchen";
import { isDateKey } from "./dates";

export const KITCHEN_STORAGE_KEY = "on-my-plate:kitchen:v1";
export const PREVIEW_KITCHEN_STORAGE_KEY =
  "on-my-plate:design-preview:kitchen:v1";

export interface KitchenInventoryEntry {
  ingredientId: string;
  available: boolean;
}
export type KitchenDayPlan = Partial<Record<MealCategory, string>>;
export type KitchenPlans = Record<string, KitchenDayPlan>;
export interface KitchenSnapshot {
  version: 1;
  customIngredients: Ingredient[];
  inventory: KitchenInventoryEntry[];
  plans: KitchenPlans;
  /** Earlier food libraries remain in their original keys, never inferred as stock. */
  legacyFoodsPresent: boolean;
}
export interface KitchenStorageOptions {
  storageKey: string;
  legacyKeys: readonly string[];
}
export const productionKitchenStorage: KitchenStorageOptions = {
  storageKey: KITCHEN_STORAGE_KEY,
  legacyKeys: ["on-my-plate:foods:v1"],
};
export const previewKitchenStorage: KitchenStorageOptions = {
  storageKey: PREVIEW_KITCHEN_STORAGE_KEY,
  legacyKeys: [
    "on-my-plate:design-preview:foods:v1",
    "on-my-plate:design-preview:plans:v1",
  ],
};

export function emptyKitchenSnapshot(
  legacyFoodsPresent = false,
): KitchenSnapshot {
  return {
    version: 1,
    customIngredients: [],
    inventory: [],
    plans: {},
    legacyFoodsPresent,
  };
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function validId(value: unknown): value is string {
  return typeof value === "string" && !!value.trim() && value.length <= 200;
}
const categories: readonly MealCategory[] = [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
];

/** Reject incomplete imports before any existing plan or inventory can be replaced. */
export function validateKitchenSnapshot(input: unknown): KitchenSnapshot {
  if (
    !record(input) ||
    input.version !== 1 ||
    !Array.isArray(input.customIngredients) ||
    !Array.isArray(input.inventory) ||
    !record(input.plans) ||
    (input.legacyFoodsPresent !== undefined &&
      typeof input.legacyFoodsPresent !== "boolean")
  )
    throw new Error("This kitchen backup format is not supported.");
  if (
    input.customIngredients.length > 5_000 ||
    input.inventory.length > 5_000 + INGREDIENTS.length ||
    Object.keys(input.plans).length > 10_000
  )
    throw new Error("This kitchen backup is too large to restore.");

  const ids = new Set(INGREDIENTS.map((ingredient) => ingredient.id));
  const customIngredients = input.customIngredients.map(
    (value: unknown): Ingredient => {
      if (!record(value) || !validId(value.id) || ids.has(value.id))
        throw new Error("A custom ingredient has an invalid or duplicate ID.");
      if (
        typeof value.name !== "string" ||
        !value.name.trim() ||
        value.name.length > 200
      )
        throw new Error("An ingredient needs a name of 1–200 characters.");
      if (
        value.aliases !== undefined &&
        (!Array.isArray(value.aliases) ||
          value.aliases.length > 30 ||
          value.aliases.some(
            (alias: unknown) =>
              typeof alias !== "string" || !alias.trim() || alias.length > 200,
          ))
      )
        throw new Error("An ingredient has invalid alternative names.");
      if (
        value.group !== undefined &&
        (typeof value.group !== "string" ||
          !value.group.trim() ||
          value.group.length > 100)
      )
        throw new Error("An ingredient has an invalid group.");
      ids.add(value.id);
      return {
        id: value.id,
        name: value.name.trim(),
        ...(Array.isArray(value.aliases)
          ? { aliases: value.aliases.map((alias: string) => alias.trim()) }
          : {}),
        ...(typeof value.group === "string"
          ? { group: value.group.trim() }
          : {}),
      };
    },
  );
  const inventoryIds = new Set<string>();
  const inventory = input.inventory.map(
    (value: unknown): KitchenInventoryEntry => {
      if (
        !record(value) ||
        !validId(value.ingredientId) ||
        !ids.has(value.ingredientId) ||
        inventoryIds.has(value.ingredientId) ||
        typeof value.available !== "boolean"
      )
        throw new Error(
          "Your kitchen contains an invalid, missing, or repeated ingredient.",
        );
      inventoryIds.add(value.ingredientId);
      return { ingredientId: value.ingredientId, available: value.available };
    },
  );
  const plans: KitchenPlans = {};
  for (const [date, value] of Object.entries(input.plans)) {
    if (!isDateKey(date) || !record(value))
      throw new Error("A kitchen plan has an invalid date.");
    const day: KitchenDayPlan = {};
    for (const [category, recipeId] of Object.entries(value)) {
      if (!categories.includes(category as MealCategory) || !validId(recipeId))
        throw new Error("A kitchen plan has an invalid meal or recipe.");
      const recipe = findRecipe(recipeId);
      if (recipe && !recipe.categories.includes(category as MealCategory))
        throw new Error(
          "A kitchen plan uses a recipe in an unsuitable meal category.",
        );
      // Keep unknown IDs for forwards compatibility; the UI can skip unavailable recipes.
      day[category as MealCategory] = recipeId;
    }
    plans[date] = day;
  }
  return {
    version: 1,
    customIngredients,
    inventory,
    plans,
    legacyFoodsPresent: input.legacyFoodsPresent === true,
  };
}

export function parseKitchenSnapshot(text: string): KitchenSnapshot {
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw new Error("The kitchen backup is not valid JSON.");
  }
  return validateKitchenSnapshot(input);
}
export interface KitchenLoadResult {
  snapshot: KitchenSnapshot;
  error: string | null;
  rawCorrupt?: string;
}
export function loadKitchen(
  storage?: Storage,
  options: KitchenStorageOptions = productionKitchenStorage,
): KitchenLoadResult {
  let raw: string | null;
  let legacyFoodsPresent = false;
  try {
    const target = storage ?? window.localStorage;
    raw = target.getItem(options.storageKey);
    // Read only presence. Never reinterpret saved meal names as raw ingredients.
    legacyFoodsPresent = options.legacyKeys.some(
      (key) => target.getItem(key) !== null,
    );
  } catch {
    return {
      snapshot: emptyKitchenSnapshot(),
      error:
        "Your kitchen can’t be read from this browser. Changes stay in this tab only; export a backup before closing it.",
    };
  }
  if (raw === null)
    return { snapshot: emptyKitchenSnapshot(legacyFoodsPresent), error: null };
  try {
    const snapshot = parseKitchenSnapshot(raw);
    return {
      snapshot: {
        ...snapshot,
        legacyFoodsPresent: snapshot.legacyFoodsPresent || legacyFoodsPresent,
      },
      error: null,
    };
  } catch {
    return {
      snapshot: emptyKitchenSnapshot(legacyFoodsPresent),
      rawCorrupt: raw,
      error:
        "Your saved kitchen could not be read. The original data is protected. Export it for recovery or restore a valid backup.",
    };
  }
}
export function saveKitchen(
  snapshot: KitchenSnapshot,
  storage?: Storage,
  options: KitchenStorageOptions = productionKitchenStorage,
): { error: string | null } {
  try {
    (storage ?? window.localStorage).setItem(
      options.storageKey,
      JSON.stringify(validateKitchenSnapshot(snapshot)),
    );
    return { error: null };
  } catch {
    return {
      error:
        "Your kitchen changes could not be saved to this browser. They are still in this tab. Export a backup before closing it.",
    };
  }
}
