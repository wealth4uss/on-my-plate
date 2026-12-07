import { createBackup, parseBackup } from "./meals";
import type { Meal } from "./meals";
import { validateFoodsSnapshot } from "./foods";
import type { FoodsSnapshot } from "./foods";
import { validateKitchenSnapshot } from "./kitchenStorage";
import type { KitchenSnapshot } from "./kitchenStorage";

/** Keep the v1 meal envelope so existing backups and older app versions work. */
export function createFullBackup(
  meals: Meal[],
  foods?: FoodsSnapshot,
  kitchen?: KitchenSnapshot,
): string {
  const backup = JSON.parse(createBackup(meals));
  if (foods) backup.foods = validateFoodsSnapshot(foods);
  if (kitchen) backup.kitchen = validateKitchenSnapshot(kitchen);
  return JSON.stringify(backup, null, 2);
}

export function parseFullBackup(text: string): {
  meals: Meal[];
  foods?: FoodsSnapshot;
  kitchen?: KitchenSnapshot;
} {
  const meals = parseBackup(text);
  const input: unknown = JSON.parse(text);
  const result: {
    meals: Meal[];
    foods?: FoodsSnapshot;
    kitchen?: KitchenSnapshot;
  } = { meals };
  if (input && typeof input === "object" && !Array.isArray(input)) {
    if ("foods" in input) result.foods = validateFoodsSnapshot(input.foods);
    if ("kitchen" in input)
      result.kitchen = validateKitchenSnapshot(input.kitchen);
  }
  // Missing metadata in a legacy backup never clears a library or kitchen.
  return result;
}
