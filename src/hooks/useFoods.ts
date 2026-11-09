import { useEffect, useRef, useState } from "react";
import {
  FOODS_STORAGE_KEY,
  PRESET_FOODS,
  loadFoods,
  saveFoods,
  validateFoodsSnapshot,
} from "../lib/foods";
import type { Food, FoodsSnapshot } from "../lib/foods";
import type { Category } from "../lib/meals";
import type { ToastMessage } from "../lib/ui";

const ignoreNotice = (_notice: ToastMessage) => {};

/** A real, separate food library. Existing planned-meal storage is never touched. */
export function useFoods(
  notify: (notice: ToastMessage) => void = ignoreNotice,
) {
  const [initial] = useState(loadFoods);
  const [snapshot, setSnapshot] = useState(initial.snapshot);
  const snapshotRef = useRef(snapshot);
  const [error, setError] = useState(initial.error);
  const [rawCorrupt, setRawCorrupt] = useState(initial.rawCorrupt);
  const [hasWorkingSnapshot, setHasWorkingSnapshot] = useState(
    initial.rawCorrupt === undefined,
  );
  const corruptRef = useRef(initial.rawCorrupt);
  const unsaved = useRef(false);
  const notifier = useRef(notify);
  notifier.current = notify;

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== FOODS_STORAGE_KEY && event.key !== null) return;
      if (unsaved.current) {
        setError(
          "Your food library changed in another tab. Your unsaved foods are still here. Export a backup before reloading.",
        );
        return;
      }
      const next = loadFoods();
      setError(next.error);
      setRawCorrupt(next.rawCorrupt);
      corruptRef.current = next.rawCorrupt;
      if (next.error) {
        unsaved.current = true;
        return;
      }
      snapshotRef.current = next.snapshot;
      setSnapshot(next.snapshot);
      setHasWorkingSnapshot(true);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function persist(next: FoodsSnapshot, message: string, recover = false) {
    if (corruptRef.current !== undefined && !recover) {
      notifier.current({
        message:
          "Your original food library is protected. Restore a valid backup before changing it.",
        error: true,
      });
      return false;
    }
    let validated: FoodsSnapshot;
    try {
      validated = validateFoodsSnapshot(next);
    } catch (reason) {
      notifier.current({
        message:
          reason instanceof Error
            ? reason.message
            : "This food library could not be saved.",
        error: true,
      });
      return false;
    }
    const result = saveFoods(validated);
    snapshotRef.current = validated;
    setSnapshot(validated);
    setHasWorkingSnapshot(true);
    setError(result.error);
    unsaved.current = !!result.error;
    if (recover && !result.error) {
      corruptRef.current = undefined;
      setRawCorrupt(undefined);
    }
    notifier.current({
      message: result.error
        ? "Food library updated in this tab. Browser saving is unavailable."
        : message,
      error: !!result.error,
    });
    return true;
  }

  function toggleFavourite(id: string) {
    const current = snapshotRef.current;
    if (
      ![...PRESET_FOODS, ...current.customFoods].some((food) => food.id === id)
    )
      return false;
    const selected = current.favouriteIds.includes(id);
    return persist(
      {
        ...current,
        favouriteIds: selected
          ? current.favouriteIds.filter((value) => value !== id)
          : [...current.favouriteIds, id],
      },
      selected ? "Removed from your favourites." : "Added to your favourites.",
    );
  }

  function addFood(input: {
    name: string;
    category: Category;
    detail?: string;
  }): Food | null {
    const current = snapshotRef.current;
    const name = input.name.trim();
    const existing = [...PRESET_FOODS, ...current.customFoods].find(
      (food) =>
        food.category === input.category &&
        food.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
    );
    if (existing) {
      if (current.favouriteIds.includes(existing.id)) return existing;
      return persist(
        { ...current, favouriteIds: [...current.favouriteIds, existing.id] },
        "Added to your favourites.",
      )
        ? existing
        : null;
    }
    const food: Food = {
      id: `custom-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`,
      name,
      category: input.category,
      detail: input.detail ?? "A favourite of yours",
    };
    return persist(
      {
        ...current,
        customFoods: [...current.customFoods, food],
        favouriteIds: [...current.favouriteIds, food.id],
      },
      `${name || "Food"} added to your favourites.`,
    )
      ? food
      : null;
  }

  function applySnapshot(next: FoodsSnapshot, recover = false) {
    return persist(next, "Your food library has been restored.", recover);
  }

  return {
    foods: [...PRESET_FOODS, ...snapshot.customFoods],
    favourites: new Set(snapshot.favouriteIds),
    customFoods: snapshot.customFoods,
    snapshot,
    snapshotRef,
    error,
    rawCorrupt,
    hasWorkingSnapshot,
    toggleFavourite,
    addFood,
    applySnapshot,
  };
}
