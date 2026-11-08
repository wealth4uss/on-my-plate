import { isDateKey } from "./dates";

export const CATEGORIES = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Meal {
  id: string;
  name: string;
  date: string;
  category: Category;
  note: string;
}

export const STORAGE_KEY = "on-my-plate:meals:v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validate every record before accepting a restore, so it is all-or-nothing. */
export function validateMeals(input: unknown): Meal[] {
  if (!Array.isArray(input))
    throw new Error("The backup must contain a list of meals.");
  const ids = new Set<string>();
  return input.map((value: unknown, index: number): Meal => {
    const prefix = `Meal ${index + 1}`;
    if (!isRecord(value)) throw new Error(`${prefix} is not a valid meal.`);
    if (
      typeof value.id !== "string" ||
      !value.id.trim() ||
      value.id.length > 200
    ) {
      throw new Error(`${prefix} is missing a valid ID.`);
    }
    if (ids.has(value.id)) throw new Error(`${prefix} has a duplicate ID.`);
    ids.add(value.id);
    if (
      typeof value.name !== "string" ||
      !value.name.trim() ||
      value.name.length > 200
    ) {
      throw new Error(`${prefix} needs a name of 1–200 characters.`);
    }
    if (!isDateKey(value.date))
      throw new Error(`${prefix} has an invalid date.`);
    if (!CATEGORIES.includes(value.category as Category))
      throw new Error(`${prefix} has an invalid category.`);
    if (
      value.note !== undefined &&
      (typeof value.note !== "string" || value.note.length > 5000)
    ) {
      throw new Error(
        `${prefix} has an invalid note (maximum 5,000 characters).`,
      );
    }
    return {
      id: value.id,
      name: value.name.trim(),
      date: value.date,
      category: value.category as Category,
      note: typeof value.note === "string" ? value.note : "",
    };
  });
}

export function parseBackup(text: string): Meal[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      "This file is not valid JSON. Please choose an On My Plate backup.",
    );
  }
  // Raw lists are accepted for portability; new backups always use the versioned format.
  if (Array.isArray(data)) return validateMeals(data);
  if (!isRecord(data) || data.version !== 1) {
    throw new Error(
      "This backup format is not supported. Please choose an On My Plate version 1 backup.",
    );
  }
  return validateMeals(data.meals);
}

export function createBackup(meals: Meal[]): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      meals: validateMeals(meals),
    },
    null,
    2,
  );
}

function getStorage(storage?: Storage): Storage {
  // Accessing localStorage itself can throw, for example when browser storage is disabled.
  return storage ?? window.localStorage;
}

export interface LoadResult {
  meals: Meal[];
  error: string | null;
  rawCorrupt?: string;
}

export function loadMeals(storage?: Storage): LoadResult {
  let raw: string | null;
  try {
    raw = getStorage(storage).getItem(STORAGE_KEY);
  } catch {
    return {
      meals: [],
      error:
        "Browser storage is unavailable. Meals will stay in this tab only. Download a backup before closing it.",
    };
  }
  if (raw === null) return { meals: [], error: null };
  try {
    return { meals: parseBackup(raw), error: null };
  } catch {
    // Never remove or overwrite the original here; the UI can offer recovery.
    return {
      meals: [],
      rawCorrupt: raw,
      error:
        "Your saved meals could not be read. The original data has been kept. Download it for recovery, or restore a valid backup.",
    };
  }
}

export function saveMeals(
  meals: Meal[],
  storage?: Storage,
): { error: string | null } {
  try {
    const data = { version: 1, meals: validateMeals(meals) };
    getStorage(storage).setItem(STORAGE_KEY, JSON.stringify(data));
    return { error: null };
  } catch {
    return {
      error:
        "Your latest changes could not be saved to this browser. They are still in this tab. Download a backup before closing it.",
    };
  }
}
