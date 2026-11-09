import { createBackup, parseBackup } from "./meals";
import type { Meal } from "./meals";
import { validateFoodsSnapshot } from "./foods";
import type { FoodsSnapshot } from "./foods";

/** Keep the v1 meal envelope so existing backups and older app versions work. */
export function createFullBackup(meals: Meal[], foods?: FoodsSnapshot): string {
  const backup = JSON.parse(createBackup(meals));
  if (foods) backup.foods = validateFoodsSnapshot(foods);
  return JSON.stringify(backup, null, 2);
}

export function parseFullBackup(text: string): {
  meals: Meal[];
  foods?: FoodsSnapshot;
} {
  const meals = parseBackup(text);
  const input: unknown = JSON.parse(text);
  if (
    input &&
    typeof input === "object" &&
    !Array.isArray(input) &&
    "foods" in input
  )
    return { meals, foods: validateFoodsSnapshot(input.foods) };
  // A legacy meal-only backup must never remove the user's food library.
  return { meals };
}
