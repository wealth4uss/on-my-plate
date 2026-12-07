import { initialFavourites, initialFoods } from "./model";
import type { Food, FoodCategory } from "./model";

/** This key belongs only to the isolated design preview. */
export const PREVIEW_FOODS_KEY = "on-my-plate:design-preview:foods:v1";
const builtinIds = new Set(initialFoods.map((food) => food.id));
const categories = new Set<FoodCategory>([
  "breakfast",
  "lunch",
  "dinner",
  "snacks",
]);

export interface FoodOverride {
  name: string;
  category: FoodCategory;
}
export interface FoodLibrarySnapshot {
  version: 1;
  customFoods: Food[];
  overrides: Record<string, FoodOverride>;
  removedBuiltinIds: string[];
  removedFavouriteIds: string[];
  favouriteIds: string[];
}
export interface RemovedFood {
  food: Food;
  builtin: boolean;
  wasFavourite: boolean;
}

export const isBuiltinFood = (id: string) => builtinIds.has(id);

export function initialFoodLibrary(): FoodLibrarySnapshot {
  return {
    version: 1,
    customFoods: [],
    overrides: {},
    removedBuiltinIds: [],
    removedFavouriteIds: [],
    favouriteIds: [...initialFavourites],
  };
}

function record(input: unknown): input is Record<string, unknown> {
  return !!input && typeof input === "object" && !Array.isArray(input);
}
function nameAndCategory(input: unknown): FoodOverride {
  if (
    !record(input) ||
    typeof input.name !== "string" ||
    !input.name.trim() ||
    input.name.length > 200 ||
    !categories.has(input.category as FoodCategory)
  )
    throw new Error(
      "A food needs a name of 1–200 characters and a valid category.",
    );
  return { name: input.name.trim(), category: input.category as FoodCategory };
}
function stringList(input: unknown, allowed: Set<string>, label: string) {
  if (!Array.isArray(input) || input.length > allowed.size)
    throw new Error(`The saved ${label} list is invalid.`);
  const values = input.map((id: unknown) => {
    if (typeof id !== "string" || !allowed.has(id))
      throw new Error(`The saved ${label} list contains an unknown food.`);
    return id;
  });
  if (new Set(values).size !== values.length)
    throw new Error(`The saved ${label} list contains a duplicate food.`);
  return values;
}

export function validateFoodLibrary(input: unknown): FoodLibrarySnapshot {
  if (
    !record(input) ||
    input.version !== 1 ||
    !Array.isArray(input.customFoods) ||
    input.customFoods.length > 5000 ||
    !record(input.overrides)
  )
    throw new Error("The saved preview food library could not be read.");
  const allIds = new Set(builtinIds);
  const customFoods = input.customFoods.map((value: unknown): Food => {
    const fields = nameAndCategory(value);
    if (
      !record(value) ||
      typeof value.id !== "string" ||
      !value.id.trim() ||
      value.id.length > 200 ||
      allIds.has(value.id) ||
      typeof value.detail !== "string" ||
      value.detail.length > 5000 ||
      (value.image !== undefined &&
        (typeof value.image !== "string" ||
          !/^\/food\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(value.image)))
    )
      throw new Error("A saved custom food is invalid.");
    allIds.add(value.id);
    return {
      id: value.id,
      ...fields,
      detail: value.detail,
      ...(typeof value.image === "string" ? { image: value.image } : {}),
    };
  });
  const overrides: Record<string, FoodOverride> = {};
  for (const [id, value] of Object.entries(input.overrides)) {
    if (!builtinIds.has(id))
      throw new Error("A saved food edit refers to an unknown built-in food.");
    overrides[id] = nameAndCategory(value);
  }
  const removedBuiltinIds = stringList(
    input.removedBuiltinIds,
    builtinIds,
    "removed foods",
  );
  // Missing metadata is accepted for a preview snapshot written before this field existed.
  const removedFavouriteIds = stringList(
    input.removedFavouriteIds ?? [],
    new Set(removedBuiltinIds),
    "removed favourites",
  );
  const availableIds = new Set(
    [...allIds].filter((id) => !removedBuiltinIds.includes(id)),
  );
  const favouriteIds = stringList(
    input.favouriteIds,
    availableIds,
    "favourites",
  );
  return {
    version: 1,
    customFoods,
    overrides,
    removedBuiltinIds,
    removedFavouriteIds,
    favouriteIds,
  };
}

export function foodLibraryFoods(snapshot: FoodLibrarySnapshot): Food[] {
  return [
    ...initialFoods.map((food) => ({
      ...food,
      ...snapshot.overrides[food.id],
    })),
    ...snapshot.customFoods,
  ];
}

export interface FoodLibraryLoad {
  snapshot: FoodLibrarySnapshot;
  error: string | null;
  rawCorrupt?: string;
}
export function loadFoodLibrary(storage?: Storage): FoodLibraryLoad {
  let raw: string | null;
  try {
    raw = (storage ?? window.localStorage).getItem(PREVIEW_FOODS_KEY);
  } catch {
    return {
      snapshot: initialFoodLibrary(),
      error:
        "Preview saving is unavailable. Changes stay in this tab and may reset when you reload.",
    };
  }
  if (raw === null) return { snapshot: initialFoodLibrary(), error: null };
  try {
    return { snapshot: validateFoodLibrary(JSON.parse(raw)), error: null };
  } catch {
    return {
      snapshot: initialFoodLibrary(),
      rawCorrupt: raw,
      error:
        "Your saved preview foods could not be read. The original data is protected; changes cannot be saved over it.",
    };
  }
}
export function saveFoodLibrary(
  snapshot: FoodLibrarySnapshot,
  storage?: Storage,
): { error: string | null } {
  try {
    (storage ?? window.localStorage).setItem(
      PREVIEW_FOODS_KEY,
      JSON.stringify(validateFoodLibrary(snapshot)),
    );
    return { error: null };
  } catch {
    return {
      error:
        "Your food changes are in this preview, but could not be saved locally. They may reset when you reload.",
    };
  }
}
