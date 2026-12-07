import type { MealCategory } from "./kitchen";

type Plans = Record<string, Partial<Record<MealCategory, string>>>;

/** Undo only this generation's unchanged slots; keep subsequent edits in other tabs. */
export function undoGeneratedPlan(
  current: Plans,
  before: Plans,
  generated: Plans,
): Plans {
  const next = { ...current };
  for (const [date, day] of Object.entries(generated)) {
    if (!next[date]) continue;
    const restored = { ...next[date] };
    for (const category of Object.keys(day) as MealCategory[]) {
      if (
        day[category] === before[date]?.[category] ||
        restored[category] !== day[category]
      )
        continue;
      if (before[date]?.[category] === undefined) delete restored[category];
      else restored[category] = before[date][category];
    }
    if (!Object.keys(restored).length && !(date in before)) delete next[date];
    else next[date] = restored;
  }
  return next;
}
