import { describe, expect, it } from "vitest";
import { createFullBackup, parseFullBackup } from "../src/lib/fullBackup";
import { createBackup, parseBackup } from "../src/lib/meals";
import type { Meal } from "../src/lib/meals";
import type { FoodsSnapshot } from "../src/lib/foods";
import { emptyKitchenSnapshot } from "../src/lib/kitchenStorage";
import { INGREDIENTS } from "../shared/kitchen";

const meals: Meal[] = [
  {
    id: "original-breakfast-id",
    name: "Àkàrà & custard",
    category: "breakfast",
    date: "2026-12-31",
    note: "A family favourite 🍽️\nWith a little pepper",
  },
  {
    id: "original-snack-id",
    name: "Plantain chips",
    category: "snack",
    date: "2027-01-01",
    note: "Keep this exact date and ID",
  },
];

const foods: FoodsSnapshot = {
  version: 1,
  customFoods: [
    {
      id: "custom-family-food",
      name: "Àmàlà & ẹ̀fọ́",
      category: "dinner",
      detail: "Grandma’s favourite\nReady for Sunday",
    },
    {
      id: "custom-snack",
      name: "Roasted groundnuts",
      category: "snack",
      detail: "A small something good",
    },
  ],
  favouriteIds: ["custom-family-food", "custom-snack", "berry-oats"],
};

describe("complete meal and food-library backups", () => {
  it("round trips new kitchen data alongside untouched earlier foods and scheduled meal snapshots", () => {
    const kitchen = {
      ...emptyKitchenSnapshot(true),
      customIngredients: [{ id: "custom-home-greens", name: "Home-grown greens" }],
      inventory: [{ ingredientId: INGREDIENTS[0].id, available: true }, { ingredientId: "custom-home-greens", available: false }],
      plans: { "2027-01-01": { dinner: "a-saved-recipe" } },
    };
    const text = createFullBackup(meals, foods, kitchen);
    expect(parseFullBackup(text)).toEqual({ meals, foods, kitchen });
    expect(parseBackup(text)).toEqual(meals);
    expect(Object.hasOwn(parseFullBackup(createFullBackup(meals, foods)), "kitchen")).toBe(false);
  });

  it("rejects invalid kitchen metadata before returning meals or earlier food metadata", () => {
    const invalidKitchen = { ...emptyKitchenSnapshot(), inventory: [{ ingredientId: "not-a-real-ingredient", available: true }] };
    expect(() => parseFullBackup(JSON.stringify({ version: 1, meals, foods, kitchen: invalidKitchen }))).toThrow(/ingredient/);
    expect(() => createFullBackup(meals, foods, invalidKitchen)).toThrow(/ingredient/);
  });
  it("accepts existing v1 meal-only backups without inventing or clearing a food library", () => {
    const oldBackup = createBackup(meals);
    const imported = parseFullBackup(oldBackup);
    expect(imported).toEqual({ meals });
    expect(Object.hasOwn(imported, "foods")).toBe(false);
    const reexported = JSON.parse(createFullBackup(meals));
    expect(reexported).toMatchObject({ version: 1, meals });
    expect(Object.hasOwn(reexported, "foods")).toBe(false);
  });

  it("accepts portable raw meal arrays and preserves the old optional-note behavior", () => {
    const { note: _note, ...withoutNote } = meals[0];
    expect(parseFullBackup(JSON.stringify([withoutNote, meals[1]]))).toEqual({
      meals: [{ ...meals[0], note: "" }, meals[1]],
    });
    expect(parseFullBackup("[]")).toEqual({ meals: [] });
  });

  it("round trips the full plan and library without changing IDs, dates, notes, or favourites", () => {
    const text = createFullBackup(meals, foods);
    const envelope = JSON.parse(text);
    expect(envelope.version).toBe(1);
    expect(envelope.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(parseFullBackup(text)).toEqual({ meals, foods });
    expect(parseFullBackup(text).meals.map((meal) => meal.id)).toEqual([
      "original-breakfast-id",
      "original-snack-id",
    ]);
  });

  it("keeps the extended backup readable by the original meal-only parser", () => {
    const extended = createFullBackup(meals, foods);
    expect(parseBackup(extended)).toEqual(meals);
    // Older versions intentionally ignore unknown envelope metadata.
    expect(
      parseBackup(JSON.stringify({ version: 1, meals, foods: null })),
    ).toEqual(meals);
    expect(() =>
      parseFullBackup(JSON.stringify({ version: 1, meals, foods: null })),
    ).toThrow();
  });

  it.each([
    { version: 2, customFoods: [], favouriteIds: [] },
    { version: 1, customFoods: [], favouriteIds: ["missing-custom-food"] },
    {
      version: 1,
      customFoods: [foods.customFoods[0], foods.customFoods[0]],
      favouriteIds: [],
    },
    {
      version: 1,
      customFoods: [{ ...foods.customFoods[0], category: "snacks" }],
      favouriteIds: [],
    },
    {
      version: 1,
      customFoods: [
        { ...foods.customFoods[0], image: "https://example.com/track.png" },
      ],
      favouriteIds: [],
    },
    { version: 1, customFoods: [], favouriteIds: ["berry-oats", "berry-oats"] },
  ])(
    "rejects invalid food metadata before a complete restore result can replace meals (%#)",
    (invalidFoods) => {
      const current = [{ ...meals[0], name: "My existing plan" }];
      let next = current;
      expect(() => {
        // This is the caller boundary: assignment is possible only after all metadata validates.
        next = parseFullBackup(
          JSON.stringify({ version: 1, meals, foods: invalidFoods }),
        ).meals;
      }).toThrow();
      expect(next).toBe(current);
    },
  );

  it("refuses malformed complete exports and malformed meal data without returning a partial backup", () => {
    const invalidFoods = { ...foods, favouriteIds: ["not-in-library"] };
    expect(() => createFullBackup(meals, invalidFoods)).toThrow(/missing/);
    expect(() =>
      parseFullBackup(
        JSON.stringify({
          version: 1,
          meals: [{ ...meals[0], date: "2027-02-30" }],
          foods,
        }),
      ),
    ).toThrow(/date/);
    expect(() => parseFullBackup("this is not JSON")).toThrow(/JSON/);
  });
});
