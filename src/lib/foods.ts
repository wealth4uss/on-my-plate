import { CATEGORIES } from "./meals";
import type { Category } from "./meals";

export interface Food {
  id: string;
  name: string;
  detail: string;
  category: Category;
  image?: string;
}

export interface FoodsSnapshot {
  version: 1;
  customFoods: Food[];
  favouriteIds: string[];
}

export const FOODS_STORAGE_KEY = "on-my-plate:foods:v1";

/** Suggestions to choose from, never automatically inserted into a meal plan. */
export const PRESET_FOODS: readonly Food[] = [
  {
    id: "avocado-toast",
    name: "Avocado & eggs on toast",
    detail: "A bright start to your day",
    category: "breakfast",
    image: "/food/avocado-toast.jpg",
  },
  {
    id: "berry-oats",
    name: "Berry overnight oats",
    detail: "Creamy oats, a handful of berries",
    category: "breakfast",
    image: "/food/berry-oats.jpg",
  },
  {
    id: "pancakes",
    name: "Sunday pancakes",
    detail: "Fluffy pancakes with fresh fruit",
    category: "breakfast",
    image: "/food/pancakes.jpg",
  },
  {
    id: "yoghurt",
    name: "Yoghurt & granola",
    detail: "Crunchy, creamy, easy",
    category: "breakfast",
  },
  {
    id: "jollof",
    name: "Chicken & avocado rice bowl",
    detail: "An everyday favourite",
    category: "lunch",
    image: "/food/rice-chicken.jpg",
  },
  {
    id: "grain-bowl",
    name: "Chickpea & quinoa bowl",
    detail: "Good things, all in one bowl",
    category: "lunch",
    image: "/food/grain-bowl.jpg",
  },
  {
    id: "wrap",
    name: "Chicken & avocado wrap",
    detail: "Fresh, filling, fuss-free",
    category: "lunch",
  },
  {
    id: "pasta",
    name: "Tomato & basil pasta",
    detail: "A little comfort on a plate",
    category: "dinner",
    image: "/food/tomato-pasta.jpg",
  },
  {
    id: "salmon",
    name: "Salmon & roasted greens",
    detail: "A lovely way to end the day",
    category: "dinner",
    image: "/food/salmon.jpg",
  },
  {
    id: "stir-fry",
    name: "Ginger vegetable stir-fry",
    detail: "Colourful, simple, satisfying",
    category: "dinner",
  },
  {
    id: "apple",
    name: "Apple & peanut butter",
    detail: "For the in-between moments",
    category: "snack",
  },
  {
    id: "nuts",
    name: "A handful of mixed nuts",
    detail: "A small something good",
    category: "snack",
  },
];

export function emptyFoodsSnapshot(): FoodsSnapshot {
  return { version: 1, customFoods: [], favouriteIds: [] };
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validate the whole library before storage or a backup restore can change it. */
export function validateFoodsSnapshot(input: unknown): FoodsSnapshot {
  if (
    !record(input) ||
    input.version !== 1 ||
    !Array.isArray(input.customFoods) ||
    !Array.isArray(input.favouriteIds)
  ) {
    throw new Error("This food library format is not supported.");
  }
  if (
    input.customFoods.length > 5_000 ||
    input.favouriteIds.length > 5_000 + PRESET_FOODS.length
  ) {
    throw new Error("This food library is too large to restore.");
  }
  const ids = new Set(PRESET_FOODS.map((food) => food.id));
  const customFoods = input.customFoods.map(
    (value: unknown, index: number): Food => {
      const prefix = `Food ${index + 1}`;
      if (
        !record(value) ||
        typeof value.id !== "string" ||
        !value.id.trim() ||
        value.id.length > 200
      )
        throw new Error(`${prefix} needs a valid ID.`);
      if (ids.has(value.id)) throw new Error(`${prefix} has a duplicate ID.`);
      ids.add(value.id);
      if (
        typeof value.name !== "string" ||
        !value.name.trim() ||
        value.name.length > 200
      )
        throw new Error(`${prefix} needs a name of 1–200 characters.`);
      if (!CATEGORIES.includes(value.category as Category))
        throw new Error(`${prefix} has an unsupported category.`);
      if (
        value.detail !== undefined &&
        (typeof value.detail !== "string" || value.detail.length > 5_000)
      )
        throw new Error(`${prefix} has an invalid description.`);
      if (
        value.image !== undefined &&
        (typeof value.image !== "string" ||
          !/^\/food\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)$/.test(value.image))
      )
        throw new Error(`${prefix} has an unsupported image.`);
      return {
        id: value.id,
        name: value.name.trim(),
        detail:
          typeof value.detail === "string"
            ? value.detail
            : "A favourite of yours",
        category: value.category as Category,
        ...(typeof value.image === "string" ? { image: value.image } : {}),
      };
    },
  );
  const seen = new Set<string>();
  const favouriteIds = input.favouriteIds.map((id: unknown): string => {
    if (typeof id !== "string" || !ids.has(id))
      throw new Error(
        "A favourite refers to a food that is missing from the library.",
      );
    if (seen.has(id))
      throw new Error("The food library contains duplicate favourites.");
    seen.add(id);
    return id;
  });
  return { version: 1, customFoods, favouriteIds };
}

export function parseFoodsSnapshot(text: string): FoodsSnapshot {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("The food library is not valid JSON.");
  }
  return validateFoodsSnapshot(data);
}

export interface FoodsLoadResult {
  snapshot: FoodsSnapshot;
  error: string | null;
  rawCorrupt?: string;
}

export function loadFoods(storage?: Storage): FoodsLoadResult {
  let raw: string | null;
  try {
    raw = (storage ?? window.localStorage).getItem(FOODS_STORAGE_KEY);
  } catch {
    return {
      snapshot: emptyFoodsSnapshot(),
      error:
        "Your food library can’t be read from this browser. Changes will stay in this tab only; export a backup before closing it.",
    };
  }
  if (raw === null) return { snapshot: emptyFoodsSnapshot(), error: null };
  try {
    return { snapshot: parseFoodsSnapshot(raw), error: null };
  } catch {
    return {
      snapshot: emptyFoodsSnapshot(),
      rawCorrupt: raw,
      error:
        "Your saved food library could not be read. The original data is protected. Download it for recovery, or restore a valid backup.",
    };
  }
}

export function saveFoods(
  snapshot: FoodsSnapshot,
  storage?: Storage,
): { error: string | null } {
  try {
    (storage ?? window.localStorage).setItem(
      FOODS_STORAGE_KEY,
      JSON.stringify(validateFoodsSnapshot(snapshot)),
    );
    return { error: null };
  } catch {
    return {
      error:
        "Your food changes could not be saved to this browser. They are still in this tab. Export a backup before closing it.",
    };
  }
}

/** Stable local suggestions use only the foods the person has actually selected. */
export function chooseSuggestedFoods(
  foods: readonly Food[],
  favouriteIds: ReadonlySet<string> | readonly string[],
  offset = 0,
): Partial<Record<Category, Food>> {
  const selected = new Set(favouriteIds);
  const result: Partial<Record<Category, Food>> = {};
  const step = Number.isFinite(offset) ? Math.trunc(offset) : 0;
  for (const category of CATEGORIES) {
    const options = foods.filter(
      (food) => food.category === category && selected.has(food.id),
    );
    if (options.length)
      result[category] =
        options[((step % options.length) + options.length) % options.length];
  }
  return result;
}
