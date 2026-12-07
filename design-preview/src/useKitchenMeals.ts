import { useEffect, useRef, useState } from "react";
import { createBackup, parseBackup } from "../../src/lib/meals";
import type { Meal } from "../../src/lib/meals";
import type { ToastMessage } from "../../src/lib/ui";
import { PREVIEW_PLANS_KEY, validatePreviewPlans } from "./previewPlans";

export const PREVIEW_MEALS_KEY = "on-my-plate:design-preview:kitchen-meals:v1";

/** Copy legacy plan snapshots once; their original storage is never changed. */
export function loadKitchenMeals() {
  let raw: string | null = null;
  let key = PREVIEW_MEALS_KEY;
  try {
    raw = localStorage.getItem(PREVIEW_MEALS_KEY);
    if (raw === null) {
      key = PREVIEW_PLANS_KEY;
      raw = localStorage.getItem(PREVIEW_PLANS_KEY);
    }
  } catch {
    return {
      meals: [] as Meal[],
      error:
        "Browser saving is unavailable. Preview meals stay in this tab; export a backup before closing it.",
      protected: false,
      rawCorrupt: undefined as { key: string; content: string } | undefined,
    };
  }
  try {
    if (raw === null)
      return {
        meals: [] as Meal[],
        error: null,
        protected: false,
        rawCorrupt: undefined,
      };
    if (key === PREVIEW_MEALS_KEY)
      return {
        meals: parseBackup(raw),
        error: null,
        protected: false,
        rawCorrupt: undefined,
      };
    const plans = validatePreviewPlans(JSON.parse(raw));
    const meals: Meal[] = [];
    for (const [date, day] of Object.entries(plans)) {
      for (const category of ["breakfast", "lunch", "dinner"] as const) {
        const choice = day[category];
        if (choice)
          meals.push({
            id: `legacy-preview-${date}-${category}`,
            name: choice.food.name,
            date,
            category,
            note: choice.food.detail,
          });
      }
    }
    return { meals, error: null, protected: false, rawCorrupt: undefined };
  } catch {
    return {
      meals: [] as Meal[],
      error:
        "Saved preview meals could not be read. The original is protected; export a recovery backup before changing it.",
      protected: true,
      rawCorrupt: raw === null ? undefined : { key, content: raw },
    };
  }
}

export function useKitchenMeals(notify: (notice: ToastMessage) => void) {
  const [initial] = useState(loadKitchenMeals);
  const [meals, setMeals] = useState(initial.meals);
  const mealsRef = useRef(meals);
  const [error, setError] = useState(initial.error);
  const [rawCorrupt, setRawCorrupt] = useState(initial.rawCorrupt);
  const protectedRef = useRef(initial.protected);
  const unsaved = useRef(false);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== PREVIEW_MEALS_KEY && event.key !== null) return;
      if (unsaved.current) {
        setError(
          "Preview meals changed in another tab. Export your unsaved meals before reloading.",
        );
        return;
      }
      const next = loadKitchenMeals();
      setError(next.error);
      protectedRef.current = next.protected;
      setRawCorrupt(next.rawCorrupt);
      if (next.protected) return;
      mealsRef.current = next.meals;
      setMeals(next.meals);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function persist(
    next: Meal[],
    message: string,
    action?: ToastMessage["action"],
    recover = false,
  ) {
    if (protectedRef.current && !recover) {
      notify({
        message:
          "Your original preview meals are protected. Restore a valid preview backup first.",
        error: true,
      });
      return false;
    }
    const content = createBackup(next);
    // Validate every write, including a restored backup, before replacing the view.
    const validated = parseBackup(content);
    let saveError = false;
    try {
      localStorage.setItem(PREVIEW_MEALS_KEY, content);
      protectedRef.current = false;
      setRawCorrupt(undefined);
      setError(null);
    } catch {
      saveError = true;
      setError(
        "Preview meals are in this tab only. Export a backup before closing it.",
      );
    }
    unsaved.current = saveError;
    mealsRef.current = validated;
    setMeals(validated);
    notify({
      message: saveError
        ? "Meals updated in this tab. Browser saving is unavailable."
        : message,
      error: saveError,
      action,
    });
    return true;
  }
  return { meals, mealsRef, error, rawCorrupt, persist };
}
