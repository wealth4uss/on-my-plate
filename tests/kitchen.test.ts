import { describe, expect, it } from "vitest";
import {
  INGREDIENTS,
  RECIPES,
  findIngredient,
  findIngredientByName,
  findRecipe,
  matchRecipe,
  matchingRecipes,
  normaliseIngredientName,
  searchIngredients,
  suggestDay,
  suggestWeek,
} from "../shared/kitchen";
import type { MealCategory, Recipe } from "../shared/kitchen";

const allAvailable = INGREDIENTS.map((ingredient) => ingredient.id);
const categories: MealCategory[] = ["breakfast", "lunch", "dinner", "snack"];
const originalIngredients = JSON.stringify(INGREDIENTS);

describe("local ingredient and recipe catalogue", () => {
  it("includes common Nigerian staples without assigning meal categories to raw ingredients", () => {
    for (const id of [
      "rice",
      "eggs",
      "yam",
      "beans",
      "tomatoes",
      "onions",
      "bread",
      "plantain",
      "garri",
      "egusi",
      "pap",
      "palm-oil",
    ]) {
      expect(findIngredient(id)).toBeDefined();
      expect(findIngredient(id)).not.toHaveProperty("category");
    }
    expect(new Set(allAvailable).size).toBe(INGREDIENTS.length);
  });

  it("keeps all recipe references explicit, valid and distinct", () => {
    expect(new Set(RECIPES.map((recipe) => recipe.id)).size).toBe(
      RECIPES.length,
    );
    for (const recipe of RECIPES) {
      expect(recipe.requiredIngredients.length).toBeGreaterThan(0);
      expect(recipe.categories.length).toBeGreaterThan(0);
      expect(new Set(recipe.requiredIngredients).size).toBe(
        recipe.requiredIngredients.length,
      );
      for (const id of [
        ...recipe.requiredIngredients,
        ...recipe.optionalIngredients,
      ]) {
        expect(findIngredient(id), `${recipe.id}: ${id}`).toBeDefined();
      }
      for (const id of recipe.optionalIngredients)
        expect(recipe.requiredIngredients).not.toContain(id);
      for (const category of recipe.categories)
        expect(categories).toContain(category);
      expect(findRecipe(recipe.id)).toBe(recipe);
    }
  });

  it("finds familiar aliases and normalises names without guessing ingredients from meal names", () => {
    expect(normaliseIngredientName("  PALM_oil  ")).toBe("palm oil");
    expect(findIngredientByName(" Indomie ")?.id).toBe("noodles");
    expect(findIngredientByName("Egg")?.id).toBe("eggs");
    expect(findIngredientByName("Gari")?.id).toBe("garri");
    expect(findIngredientByName("Yam & egg sauce")).toBeUndefined();
    expect(findIngredientByName(" ")).toBeUndefined();
    expect(searchIngredients("ugu").map((item) => item.id)).toContain(
      "leafy-greens",
    );
    expect(searchIngredients("pantry").map((item) => item.id)).toContain(
      "water",
    );
    expect(searchIngredients("")).toHaveLength(INGREDIENTS.length);
    expect(searchIngredients("my entirely custom item")).toEqual([]);
  });
});

describe("honest recipe matching", () => {
  it("reports every missing essential, including cooking oil and water", () => {
    const recipe = findRecipe("rice-tomato-stew")!;
    const match = matchRecipe(recipe, ["rice", "tomatoes", "onions"]);
    expect(match.canPrepare).toBe(false);
    expect(match.missingIngredients.map((item) => item.id)).toEqual([
      "vegetable-oil",
      "water",
    ]);
    expect(match.availableRequired).toBe(3);
    expect(
      matchRecipe(recipe, [...recipe.requiredIngredients]).canPrepare,
    ).toBe(true);
  });

  it("distinguishes optional extras from essentials without blocking a ready recipe", () => {
    const recipe = findRecipe("eggs-on-toast")!;
    const match = matchRecipe(recipe, recipe.requiredIngredients);
    expect(match.canPrepare).toBe(true);
    expect(match.missingIngredients).toEqual([]);
    expect(match.optionalIngredients.map((item) => item.id)).toEqual(
      recipe.optionalIngredients,
    );
    expect(
      matchRecipe(recipe, [
        ...recipe.requiredIngredients,
        "salt",
      ]).optionalIngredients.map((item) => item.id),
    ).not.toContain("salt");
  });

  it("does not count a missing optional ingredient as a required ingredient match", () => {
    const recipe = findRecipe("jollof-rice")!;
    const match = matchRecipe(recipe, ["chicken", "salt", "thyme"]);
    expect(match.availableRequired).toBe(0);
    expect(match.canPrepare).toBe(false);
    expect(match.missingIngredients).toHaveLength(
      recipe.requiredIngredients.length,
    );
  });

  it("sorts ready meals before incomplete meals and respects suitable categories", () => {
    const matches = matchingRecipes("breakfast", [
      "eggs",
      "bread",
      "vegetable-oil",
    ]);
    expect(matches[0].recipe.id).toBe("eggs-on-toast");
    expect(matches[0].canPrepare).toBe(true);
    expect(
      matches.every((match) => match.recipe.categories.includes("breakfast")),
    ).toBe(true);
    expect(matches.filter((match) => !match.canPrepare).length).toBeGreaterThan(
      0,
    );
    expect(
      matchingRecipes("breakfast", ["eggs", "bread", "vegetable-oil"], {
        excludeId: "eggs-on-toast",
      }).some((match) => match.recipe.id === "eggs-on-toast"),
    ).toBe(false);
  });

  it("never treats an unknown essential as implicitly available", () => {
    const futureRecipe: Recipe = {
      id: "future",
      name: "Future meal",
      description: "",
      categories: ["dinner"],
      requiredIngredients: ["rice", "future-ingredient"],
      optionalIngredients: [],
    };
    const match = matchRecipe(futureRecipe, ["rice"]);
    expect(match.canPrepare).toBe(false);
    expect(match.missingIngredients).toEqual([
      { id: "future-ingredient", name: "future-ingredient" },
    ]);
  });

  it("uses available IDs exactly and does not mistake a custom name for an existing ingredient", () => {
    const recipe = findRecipe("eggs-on-toast")!;
    expect(
      matchRecipe(recipe, [
        "custom-eggs",
        "bread",
        "vegetable-oil",
      ]).missingIngredients.map((item) => item.id),
    ).toEqual(["eggs"]);
  });
});

describe("daily and weekly suggestions", () => {
  it("does not invent meals for an empty or unrelated kitchen", () => {
    expect(suggestDay([])).toEqual({});
    expect(suggestDay(["custom-unrecognised-item"])).toEqual({});
    expect(suggestDay(["salt", "seasoning"])).toEqual({});
    expect(suggestWeek([])).toEqual(Array.from({ length: 7 }, () => ({})));
  });

  it("offers honest partial matches and leaves unrelated meal categories empty", () => {
    const day = suggestDay(["rice"]);
    expect(day.breakfast).toBeUndefined();
    expect(day.snack).toBeUndefined();
    for (const match of Object.values(day)) {
      expect(match.availableRequired).toBeGreaterThan(0);
      expect(match.canPrepare).toBe(false);
      expect(match.missingIngredients.length).toBeGreaterThan(0);
    }
  });

  it("returns category-suitable, ready meals without duplicate meals in a well-stocked day", () => {
    const day = suggestDay(allAvailable);
    expect(Object.keys(day)).toEqual(categories);
    const recipeIds = new Set<string>();
    for (const category of categories) {
      const match = day[category]!;
      expect(match.canPrepare).toBe(true);
      expect(match.recipe.categories).toContain(category);
      recipeIds.add(match.recipe.id);
    }
    expect(recipeIds.size).toBe(4);
  });

  it("balances variety across seven days when ingredients support it", () => {
    const week = suggestWeek(allAvailable);
    expect(week).toHaveLength(7);
    for (const category of categories) {
      expect(
        new Set(week.map((day) => day[category]!.recipe.id)).size,
      ).toBeGreaterThanOrEqual(5);
      for (const day of week) expect(day[category]!.canPrepare).toBe(true);
    }
    for (const day of week) {
      expect(
        new Set(Object.values(day).map((match) => match.recipe.id)).size,
      ).toBe(4);
    }
  });

  it("keeps a ready meal ahead of incomplete alternatives even if repetition is necessary", () => {
    const week = suggestWeek(["eggs", "bread", "vegetable-oil"]);
    for (const day of week) {
      expect(day.breakfast?.recipe.id).toBe("eggs-on-toast");
      expect(day.breakfast?.canPrepare).toBe(true);
      expect(day.snack?.recipe.id).toBe("eggs-on-toast");
    }
  });

  it("is deterministic, rotates choices safely, and never consumes availability", () => {
    const inventory = new Set(allAvailable);
    const before = [...inventory];
    expect(suggestDay(inventory, 2)).toEqual(suggestDay(inventory, 2));
    expect(suggestWeek(inventory, -4)).toEqual(suggestWeek(inventory, -4));
    expect(suggestDay(inventory, Number.NaN)).toEqual(suggestDay(inventory, 0));
    expect(suggestDay(inventory, 1)).not.toEqual(suggestDay(inventory, 0));
    expect(suggestWeek(inventory, Number.POSITIVE_INFINITY)).toEqual(
      suggestWeek(inventory, 0),
    );
    matchingRecipes("dinner", inventory);
    expect([...inventory]).toEqual(before);
    expect(JSON.stringify(INGREDIENTS)).toBe(originalIngredients);
  });
});
