/** Local catalogue and matching only. No storage, network, or inventory mutations. */
export type MealCategory = "breakfast" | "lunch" | "dinner" | "snack";

export interface Ingredient {
  id: string;
  name: string;
  aliases?: readonly string[];
  group?: string;
}

export interface Recipe {
  id: string;
  name: string;
  description: string;
  categories: readonly MealCategory[];
  requiredIngredients: readonly string[];
  optionalIngredients: readonly string[];
  image?: string;
}

export interface RecipeMatch {
  recipe: Recipe;
  canPrepare: boolean;
  missingIngredients: Ingredient[];
  /** Missing optional extras. These never prevent a meal from being ready. */
  optionalIngredients: Ingredient[];
  availableRequired: number;
}

export type DaySuggestions = Partial<Record<MealCategory, RecipeMatch>>;

export const INGREDIENTS: readonly Ingredient[] = [
  {
    id: "rice",
    name: "Rice",
    aliases: ["white rice", "long grain rice"],
    group: "Grains & staples",
  },
  {
    id: "beans",
    name: "Beans",
    aliases: ["brown beans", "black-eyed peas", "honey beans", "ewa"],
    group: "Grains & staples",
  },
  { id: "yam", name: "Yam", aliases: ["isu"], group: "Grains & staples" },
  {
    id: "plantain",
    name: "Plantain",
    aliases: ["ripe plantain", "unripe plantain"],
    group: "Grains & staples",
  },
  {
    id: "bread",
    name: "Bread",
    aliases: ["sliced bread", "agege bread"],
    group: "Grains & staples",
  },
  {
    id: "garri",
    name: "Garri",
    aliases: ["gari", "eba"],
    group: "Grains & staples",
  },
  {
    id: "semolina",
    name: "Semolina",
    aliases: ["semo"],
    group: "Grains & staples",
  },
  {
    id: "oats",
    name: "Oats",
    aliases: ["rolled oats", "oatmeal"],
    group: "Grains & staples",
  },
  {
    id: "pap",
    name: "Pap",
    aliases: ["ogi", "akamu"],
    group: "Grains & staples",
  },
  {
    id: "spaghetti",
    name: "Spaghetti",
    aliases: ["pasta"],
    group: "Grains & staples",
  },
  {
    id: "noodles",
    name: "Noodles",
    aliases: ["instant noodles", "indomie"],
    group: "Grains & staples",
  },
  {
    id: "potato",
    name: "Potatoes",
    aliases: ["potato", "irish potato"],
    group: "Grains & staples",
  },
  {
    id: "sweet-potato",
    name: "Sweet potatoes",
    aliases: ["sweet potato"],
    group: "Grains & staples",
  },
  { id: "eggs", name: "Eggs", aliases: ["egg"], group: "Protein & dairy" },
  { id: "chicken", name: "Chicken", group: "Protein & dairy" },
  { id: "beef", name: "Beef", aliases: ["cow meat"], group: "Protein & dairy" },
  {
    id: "fish",
    name: "Fish",
    aliases: ["fresh fish", "mackerel", "titus"],
    group: "Protein & dairy",
  },
  {
    id: "smoked-fish",
    name: "Smoked fish",
    aliases: ["dry fish", "dried fish"],
    group: "Protein & dairy",
  },
  {
    id: "crayfish",
    name: "Crayfish",
    aliases: ["ground crayfish"],
    group: "Protein & dairy",
  },
  {
    id: "milk",
    name: "Milk",
    aliases: ["powdered milk", "evaporated milk"],
    group: "Protein & dairy",
  },
  {
    id: "yoghurt",
    name: "Yoghurt",
    aliases: ["yogurt", "plain yoghurt"],
    group: "Protein & dairy",
  },
  {
    id: "tomatoes",
    name: "Tomatoes",
    aliases: ["tomato", "fresh tomatoes"],
    group: "Vegetables",
  },
  { id: "onions", name: "Onions", aliases: ["onion"], group: "Vegetables" },
  {
    id: "pepper",
    name: "Pepper",
    aliases: ["fresh pepper", "scotch bonnet", "ata rodo"],
    group: "Vegetables",
  },
  {
    id: "bell-pepper",
    name: "Bell peppers",
    aliases: ["bell pepper", "tatashe", "sweet pepper"],
    group: "Vegetables",
  },
  {
    id: "leafy-greens",
    name: "Leafy greens",
    aliases: ["ugu", "spinach", "efo", "pumpkin leaves"],
    group: "Vegetables",
  },
  { id: "okra", name: "Okra", aliases: ["okro", "ila"], group: "Vegetables" },
  { id: "carrots", name: "Carrots", aliases: ["carrot"], group: "Vegetables" },
  {
    id: "green-peas",
    name: "Green peas",
    aliases: ["peas"],
    group: "Vegetables",
  },
  { id: "cabbage", name: "Cabbage", group: "Vegetables" },
  { id: "cucumber", name: "Cucumber", group: "Vegetables" },
  {
    id: "avocado",
    name: "Avocado",
    aliases: ["avocados"],
    group: "Fruit & nuts",
  },
  { id: "banana", name: "Bananas", aliases: ["banana"], group: "Fruit & nuts" },
  { id: "orange", name: "Oranges", aliases: ["orange"], group: "Fruit & nuts" },
  { id: "apple", name: "Apples", aliases: ["apple"], group: "Fruit & nuts" },
  { id: "pawpaw", name: "Pawpaw", aliases: ["papaya"], group: "Fruit & nuts" },
  { id: "pineapple", name: "Pineapple", group: "Fruit & nuts" },
  { id: "watermelon", name: "Watermelon", group: "Fruit & nuts" },
  {
    id: "groundnuts",
    name: "Roasted groundnuts",
    aliases: ["groundnuts", "peanuts", "roasted peanuts"],
    group: "Fruit & nuts",
  },
  {
    id: "egusi",
    name: "Egusi",
    aliases: ["melon seeds", "ground egusi"],
    group: "Pantry",
  },
  {
    id: "vegetable-oil",
    name: "Cooking oil",
    aliases: ["vegetable oil", "groundnut oil", "sunflower oil", "oil"],
    group: "Pantry",
  },
  { id: "palm-oil", name: "Palm oil", aliases: ["red oil"], group: "Pantry" },
  {
    id: "tomato-paste",
    name: "Tomato paste",
    aliases: ["tin tomatoes", "tomato puree"],
    group: "Pantry",
  },
  { id: "salt", name: "Salt", group: "Pantry" },
  {
    id: "seasoning",
    name: "Seasoning",
    aliases: ["stock cube", "maggi", "knorr"],
    group: "Pantry",
  },
  { id: "curry", name: "Curry powder", aliases: ["curry"], group: "Pantry" },
  { id: "thyme", name: "Thyme", group: "Pantry" },
  { id: "sugar", name: "Sugar", group: "Pantry" },
  { id: "honey", name: "Honey", group: "Pantry" },
  {
    id: "peanut-butter",
    name: "Peanut butter",
    aliases: ["groundnut butter"],
    group: "Pantry",
  },
  { id: "butter", name: "Butter", aliases: ["margarine"], group: "Pantry" },
  { id: "coconut-milk", name: "Coconut milk", group: "Pantry" },
  { id: "water", name: "Water", aliases: ["drinking water"], group: "Pantry" },
] as const;

export const RECIPES: readonly Recipe[] = [
  {
    id: "eggs-on-toast",
    name: "Eggs on toast",
    description: "A familiar, easy start.",
    categories: ["breakfast", "snack"],
    requiredIngredients: ["eggs", "bread", "vegetable-oil"],
    optionalIngredients: ["onions", "tomatoes", "pepper", "salt"],
  },
  {
    id: "boiled-eggs-bread",
    name: "Boiled eggs & bread",
    description: "Simple and satisfying.",
    categories: ["breakfast"],
    requiredIngredients: ["eggs", "bread", "water"],
    optionalIngredients: ["butter", "salt"],
  },
  {
    id: "yam-egg-sauce",
    name: "Yam & egg sauce",
    description: "Boiled yam with tomato egg sauce.",
    categories: ["breakfast", "lunch", "dinner"],
    requiredIngredients: [
      "yam",
      "eggs",
      "tomatoes",
      "onions",
      "vegetable-oil",
      "water",
    ],
    optionalIngredients: ["pepper", "salt", "seasoning"],
  },
  {
    id: "plantain-eggs",
    name: "Plantain & eggs",
    description: "Golden plantain and soft eggs.",
    categories: ["breakfast", "lunch"],
    requiredIngredients: ["plantain", "eggs", "vegetable-oil"],
    optionalIngredients: ["onions", "tomatoes", "pepper", "salt"],
  },
  {
    id: "oat-porridge",
    name: "Warm oat porridge",
    description: "Make it with water; add your favourite extras.",
    categories: ["breakfast"],
    requiredIngredients: ["oats", "water"],
    optionalIngredients: ["milk", "banana", "honey", "sugar"],
  },
  {
    id: "pap-groundnuts",
    name: "Pap & groundnuts",
    description: "Warm pap with a little crunch.",
    categories: ["breakfast"],
    requiredIngredients: ["pap", "water", "groundnuts"],
    optionalIngredients: ["milk", "sugar"],
  },
  {
    id: "akara",
    name: "Akara",
    description: "Bean fritters with onion and pepper.",
    categories: ["breakfast", "snack"],
    requiredIngredients: [
      "beans",
      "onions",
      "pepper",
      "vegetable-oil",
      "water",
    ],
    optionalIngredients: ["salt"],
  },
  {
    id: "yoghurt-banana",
    name: "Yoghurt & banana",
    description: "An effortless bowl, ready in moments.",
    categories: ["breakfast", "snack"],
    requiredIngredients: ["yoghurt", "banana"],
    optionalIngredients: ["oats", "groundnuts", "honey"],
  },
  {
    id: "avocado-toast",
    name: "Avocado toast",
    description: "Bread topped with ripe avocado.",
    categories: ["breakfast", "snack"],
    requiredIngredients: ["bread", "avocado"],
    optionalIngredients: ["eggs", "tomatoes", "pepper", "salt"],
  },
  {
    id: "jollof-rice",
    name: "Jollof rice",
    description: "Rice cooked in a rich tomato and pepper base.",
    categories: ["lunch", "dinner"],
    requiredIngredients: [
      "rice",
      "tomatoes",
      "pepper",
      "onions",
      "vegetable-oil",
      "water",
    ],
    optionalIngredients: [
      "tomato-paste",
      "bell-pepper",
      "curry",
      "thyme",
      "seasoning",
      "salt",
      "chicken",
    ],
  },
  {
    id: "rice-tomato-stew",
    name: "Rice & tomato stew",
    description: "A comforting everyday favourite.",
    categories: ["lunch", "dinner"],
    requiredIngredients: [
      "rice",
      "tomatoes",
      "onions",
      "vegetable-oil",
      "water",
    ],
    optionalIngredients: [
      "pepper",
      "tomato-paste",
      "seasoning",
      "salt",
      "fish",
    ],
  },
  {
    id: "rice-beans",
    name: "Rice & beans",
    description: "A simple pot of rice and beans.",
    categories: ["lunch", "dinner"],
    requiredIngredients: ["rice", "beans", "water"],
    optionalIngredients: ["onions", "palm-oil", "salt"],
  },
  {
    id: "beans-porridge",
    name: "Beans porridge",
    description: "Soft beans with onion and palm oil.",
    categories: ["lunch", "dinner"],
    requiredIngredients: ["beans", "onions", "palm-oil", "water"],
    optionalIngredients: [
      "pepper",
      "crayfish",
      "plantain",
      "salt",
      "seasoning",
    ],
  },
  {
    id: "yam-porridge",
    name: "Yam porridge",
    description: "A warm pot of yam, tomato and palm oil.",
    categories: ["lunch", "dinner"],
    requiredIngredients: ["yam", "tomatoes", "onions", "palm-oil", "water"],
    optionalIngredients: [
      "pepper",
      "leafy-greens",
      "smoked-fish",
      "salt",
      "seasoning",
    ],
  },
  {
    id: "fried-rice",
    name: "Vegetable fried rice",
    description: "Rice with carrots, peas and onion.",
    categories: ["lunch", "dinner"],
    requiredIngredients: [
      "rice",
      "carrots",
      "green-peas",
      "onions",
      "vegetable-oil",
      "water",
    ],
    optionalIngredients: [
      "bell-pepper",
      "eggs",
      "curry",
      "thyme",
      "salt",
      "seasoning",
    ],
  },
  {
    id: "coconut-rice",
    name: "Coconut rice",
    description: "Rice gently cooked with coconut milk.",
    categories: ["lunch", "dinner"],
    requiredIngredients: ["rice", "coconut-milk", "onions", "water"],
    optionalIngredients: ["pepper", "carrots", "salt", "seasoning"],
  },
  {
    id: "tomato-spaghetti",
    name: "Tomato spaghetti",
    description: "Spaghetti in a simple tomato sauce.",
    categories: ["lunch", "dinner"],
    requiredIngredients: [
      "spaghetti",
      "tomatoes",
      "onions",
      "vegetable-oil",
      "water",
    ],
    optionalIngredients: ["pepper", "bell-pepper", "salt", "seasoning"],
  },
  {
    id: "egg-noodles",
    name: "Egg noodles",
    description: "A quick bowl of noodles with egg.",
    categories: ["lunch", "dinner"],
    requiredIngredients: ["noodles", "eggs", "water"],
    optionalIngredients: ["carrots", "onions", "cabbage", "pepper"],
  },
  {
    id: "moi-moi",
    name: "Moi moi",
    description: "Steamed bean pudding with onion and pepper.",
    categories: ["breakfast", "lunch", "dinner"],
    requiredIngredients: [
      "beans",
      "onions",
      "pepper",
      "vegetable-oil",
      "water",
    ],
    optionalIngredients: ["eggs", "fish", "salt", "seasoning"],
  },
  {
    id: "egusi-eba",
    name: "Vegetable egusi & eba",
    description: "Egusi soup with greens and a side of eba.",
    categories: ["lunch", "dinner"],
    requiredIngredients: [
      "egusi",
      "leafy-greens",
      "palm-oil",
      "pepper",
      "onions",
      "garri",
      "water",
    ],
    optionalIngredients: [
      "crayfish",
      "smoked-fish",
      "beef",
      "salt",
      "seasoning",
    ],
  },
  {
    id: "okra-eba",
    name: "Okra soup & eba",
    description: "A simple okra soup with eba.",
    categories: ["lunch", "dinner"],
    requiredIngredients: ["okra", "palm-oil", "pepper", "garri", "water"],
    optionalIngredients: [
      "crayfish",
      "fish",
      "leafy-greens",
      "salt",
      "seasoning",
    ],
  },
  {
    id: "vegetable-rice",
    name: "Rice & vegetable stew",
    description: "Leafy greens in a tomato stew, with rice.",
    categories: ["lunch", "dinner"],
    requiredIngredients: [
      "rice",
      "leafy-greens",
      "tomatoes",
      "onions",
      "vegetable-oil",
      "water",
    ],
    optionalIngredients: ["pepper", "smoked-fish", "salt", "seasoning"],
  },
  {
    id: "sweet-potato-eggs",
    name: "Sweet potatoes & eggs",
    description: "Boiled sweet potatoes with fried eggs.",
    categories: ["breakfast", "lunch", "dinner"],
    requiredIngredients: ["sweet-potato", "eggs", "vegetable-oil", "water"],
    optionalIngredients: ["onions", "pepper", "salt"],
  },
  {
    id: "boiled-yam",
    name: "Boiled yam & palm oil",
    description: "Yam with a simple palm oil and onion dip.",
    categories: ["breakfast", "lunch", "dinner"],
    requiredIngredients: ["yam", "palm-oil", "onions", "water"],
    optionalIngredients: ["pepper", "salt"],
  },
  {
    id: "plantain-chips",
    name: "Plantain chips",
    description: "Thin, crisp slices of plantain.",
    categories: ["snack"],
    requiredIngredients: ["plantain", "vegetable-oil"],
    optionalIngredients: ["salt"],
  },
  {
    id: "banana-groundnuts",
    name: "Banana & groundnuts",
    description: "A familiar little pick-me-up.",
    categories: ["snack"],
    requiredIngredients: ["banana", "groundnuts"],
    optionalIngredients: [],
  },
  {
    id: "apple-peanut-butter",
    name: "Apple & peanut butter",
    description: "Crisp apple slices with peanut butter.",
    categories: ["snack"],
    requiredIngredients: ["apple", "peanut-butter"],
    optionalIngredients: [],
  },
  {
    id: "fruit-bowl",
    name: "Pawpaw & pineapple bowl",
    description: "Fresh fruit, simply cut and shared.",
    categories: ["breakfast", "snack"],
    requiredIngredients: ["pawpaw", "pineapple"],
    optionalIngredients: ["yoghurt"],
  },
  {
    id: "orange-groundnuts",
    name: "Orange & groundnuts",
    description: "Something fresh, with a little crunch.",
    categories: ["snack"],
    requiredIngredients: ["orange", "groundnuts"],
    optionalIngredients: [],
  },
  {
    id: "cucumber-groundnuts",
    name: "Cucumber & groundnuts",
    description: "A crisp, easy afternoon snack.",
    categories: ["snack"],
    requiredIngredients: ["cucumber", "groundnuts"],
    optionalIngredients: [],
  },
] as const;

const ingredientsById = new Map(
  INGREDIENTS.map((ingredient) => [ingredient.id, ingredient]),
);
const recipesById = new Map(RECIPES.map((recipe) => [recipe.id, recipe]));

export function normaliseIngredientName(name: string): string {
  return name
    .trim()
    .toLocaleLowerCase("en")
    .replace(/[\s_-]+/g, " ");
}

export function findIngredient(id: string): Ingredient | undefined {
  return ingredientsById.get(id);
}

export function findRecipe(id: string): Recipe | undefined {
  return recipesById.get(id);
}

export function findIngredientByName(name: string): Ingredient | undefined {
  const query = normaliseIngredientName(name);
  if (!query) return undefined;
  return INGREDIENTS.find((ingredient) =>
    [ingredient.name, ...(ingredient.aliases ?? [])].some(
      (value) => normaliseIngredientName(value) === query,
    ),
  );
}

export function searchIngredients(query: string): Ingredient[] {
  const search = normaliseIngredientName(query);
  return INGREDIENTS.filter(
    (ingredient) =>
      !search ||
      [
        ingredient.name,
        ...(ingredient.aliases ?? []),
        ingredient.group ?? "",
      ].some((value) => normaliseIngredientName(value).includes(search)),
  );
}

export function matchRecipe(
  recipe: Recipe,
  availableIds: Iterable<string>,
): RecipeMatch {
  const available = new Set(availableIds);
  // Catalogue references are explicit. Unknown references are still missing, never assumed available.
  const toIngredient = (id: string): Ingredient =>
    findIngredient(id) ?? { id, name: id };
  const missingIngredients = recipe.requiredIngredients
    .filter((id) => !available.has(id))
    .map(toIngredient);
  return {
    recipe,
    canPrepare: missingIngredients.length === 0,
    missingIngredients,
    optionalIngredients: recipe.optionalIngredients
      .filter((id) => !available.has(id))
      .map(toIngredient),
    availableRequired:
      recipe.requiredIngredients.length - missingIngredients.length,
  };
}

function readiness(a: RecipeMatch, b: RecipeMatch): number {
  return (
    Number(b.canPrepare) - Number(a.canPrepare) ||
    a.missingIngredients.length - b.missingIngredients.length ||
    b.availableRequired - a.availableRequired
  );
}

export function matchingRecipes(
  category: MealCategory,
  availableIds: Iterable<string>,
  options: { excludeId?: string } = {},
): RecipeMatch[] {
  const available = new Set(availableIds);
  return RECIPES.filter(
    (recipe) =>
      recipe.categories.includes(category) && recipe.id !== options.excludeId,
  )
    .map((recipe) => matchRecipe(recipe, available))
    .sort(readiness);
}

const categories: readonly MealCategory[] = [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
];

function safeOffset(offset: number): number {
  return Number.isFinite(offset) ? Math.trunc(offset) : 0;
}

function chooseDay(
  available: Set<string>,
  usage: Map<string, number>,
  offset: number,
): DaySuggestions {
  const result: DaySuggestions = {};
  const usedToday = new Set<string>();
  for (const category of categories) {
    const relevant = matchingRecipes(category, available).filter(
      (match) => match.availableRequired > 0,
    );
    if (relevant.length === 0) continue;
    // A ready meal always wins over an incomplete one, even when variety is limited.
    const best = relevant[0];
    const pool = relevant.filter(
      (match) =>
        match.canPrepare === best.canPrepare &&
        (best.canPrepare ||
          match.missingIngredients.length === best.missingIngredients.length),
    );
    const candidates = pool.filter((match) => !usedToday.has(match.recipe.id));
    const choices = candidates.length ? candidates : pool;
    const leastUsed = Math.min(
      ...choices.map((match) => usage.get(match.recipe.id) ?? 0),
    );
    const fresh = choices.filter(
      (match) => (usage.get(match.recipe.id) ?? 0) === leastUsed,
    );
    const index = ((offset % fresh.length) + fresh.length) % fresh.length;
    const chosen = fresh[index];
    result[category] = chosen;
    usedToday.add(chosen.recipe.id);
    usage.set(chosen.recipe.id, (usage.get(chosen.recipe.id) ?? 0) + 1);
  }
  return result;
}

/** Empty inventory produces no invented meal. A partial match includes its exact missing essentials. */
export function suggestDay(
  availableIds: Iterable<string>,
  offset = 0,
): DaySuggestions {
  return chooseDay(new Set(availableIds), new Map(), safeOffset(offset));
}

/** Reuses availability without consuming it, balancing recipe use over all seven days. */
export function suggestWeek(
  availableIds: Iterable<string>,
  offset = 0,
): DaySuggestions[] {
  const available = new Set(availableIds);
  const usage = new Map<string, number>();
  return Array.from({ length: 7 }, (_, day) =>
    chooseDay(available, usage, safeOffset(offset) + day),
  );
}
