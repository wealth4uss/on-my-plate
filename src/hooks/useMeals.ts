import { useEffect, useRef, useState } from "react";
import { loadMeals, saveMeals, STORAGE_KEY } from "../lib/meals";
import type { Meal } from "../lib/meals";
import type { ToastMessage } from "../lib/ui";

/** One shared plan, backed by the existing v1 storage contract. */
export function useMeals(notify: (toast: ToastMessage) => void) {
  const [initial] = useState(loadMeals);
  const [meals, setMeals] = useState(initial.meals);
  const mealsRef = useRef(meals);
  const [storageError, setStorageError] = useState(initial.error);
  const [rawCorrupt, setRawCorrupt] = useState(initial.rawCorrupt);
  const unsaved = useRef(false);

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      if (unsaved.current) {
        setStorageError(
          "Your plan changed in another tab. Your unsaved meals are still here. Export a backup before reloading.",
        );
        return;
      }
      const next = loadMeals();
      setStorageError(next.error);
      setRawCorrupt(next.rawCorrupt);
      if (next.error) {
        unsaved.current = true;
        return;
      }
      mealsRef.current = next.meals;
      setMeals(next.meals);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function persist(
    next: Meal[],
    message: string,
    action?: ToastMessage["action"],
    recover = false,
  ) {
    if (rawCorrupt !== undefined && !recover) {
      notify({
        message:
          "Your original data is protected. Restore a backup or start fresh using the notice above.",
        error: true,
      });
      return false;
    }
    const result = saveMeals(next);
    mealsRef.current = next;
    setMeals(next);
    setStorageError(result.error);
    unsaved.current = !!result.error;
    if (recover) setRawCorrupt(undefined);
    notify({
      message: result.error
        ? "Plan updated in this tab. Browser saving is unavailable."
        : message,
      error: !!result.error,
      action,
    });
    return true;
  }
  return { meals, mealsRef, storageError, rawCorrupt, persist };
}
