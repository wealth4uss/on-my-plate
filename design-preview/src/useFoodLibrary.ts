import { useEffect, useRef, useState } from "react";
import {
  PREVIEW_FOODS_KEY,
  foodLibraryFoods,
  isBuiltinFood,
  loadFoodLibrary,
  saveFoodLibrary,
  validateFoodLibrary,
} from "./foodLibrary";
import type {
  FoodLibrarySnapshot,
  FoodOverride,
  RemovedFood,
} from "./foodLibrary";
import type { Food, FoodCategory } from "./model";

/** Preview-only food changes; no production storage or scheduled plans are touched. */
export function useFoodLibrary() {
  const [initial] = useState(loadFoodLibrary);
  const [snapshot, setSnapshot] = useState(initial.snapshot);
  const state = useRef(snapshot);
  const [error, setError] = useState(initial.error);
  const [rawCorrupt, setRawCorrupt] = useState(initial.rawCorrupt);
  const protectedRaw = useRef(initial.rawCorrupt);
  const unsaved = useRef(false);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== PREVIEW_FOODS_KEY && event.key !== null) return;
      if (unsaved.current) {
        setError(
          "Your preview foods changed in another tab. This tab keeps its unsaved changes until you reload.",
        );
        return;
      }
      const next = loadFoodLibrary();
      setError(next.error);
      setRawCorrupt(next.rawCorrupt);
      protectedRaw.current = next.rawCorrupt;
      if (next.error) return;
      state.current = next.snapshot;
      setSnapshot(next.snapshot);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function persist(next: FoodLibrarySnapshot): boolean {
    if (protectedRaw.current !== undefined) {
      setError(
        "Your original preview food data is protected. It has not been overwritten.",
      );
      return false;
    }
    let validated: FoodLibrarySnapshot;
    try {
      validated = validateFoodLibrary(next);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "This food change is invalid.",
      );
      return false;
    }
    const saved = saveFoodLibrary(validated);
    state.current = validated;
    setSnapshot(validated);
    setError(saved.error);
    unsaved.current = !!saved.error;
    return true;
  }
  function currentFood(id: string) {
    const current = state.current;
    if (current.removedBuiltinIds.includes(id)) return undefined;
    return foodLibraryFoods(current).find((food) => food.id === id);
  }
  function toggleFavourite(id: string) {
    if (!currentFood(id)) return false;
    const current = state.current;
    return persist({
      ...current,
      favouriteIds: current.favouriteIds.includes(id)
        ? current.favouriteIds.filter((value) => value !== id)
        : [...current.favouriteIds, id],
    });
  }
  function editFood(id: string, fields: FoodOverride) {
    if (!currentFood(id)) return false;
    const current = state.current;
    return isBuiltinFood(id)
      ? persist({
          ...current,
          overrides: { ...current.overrides, [id]: fields },
        })
      : persist({
          ...current,
          customFoods: current.customFoods.map((food) =>
            food.id === id ? { ...food, ...fields } : food,
          ),
        });
  }
  function addFood(name: string, category: FoodCategory): Food | null {
    const food: Food = {
      id: `custom-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`,
      name: name.trim(),
      category,
      detail: "A favourite of yours",
    };
    const current = state.current;
    return persist({
      ...current,
      customFoods: [...current.customFoods, food],
      favouriteIds: [...current.favouriteIds, food.id],
    })
      ? food
      : null;
  }
  function removeFood(id: string): RemovedFood | null {
    const food = currentFood(id);
    if (!food) return null;
    const current = state.current;
    const wasFavourite = current.favouriteIds.includes(id);
    const builtin = isBuiltinFood(id);
    const next: FoodLibrarySnapshot = {
      ...current,
      favouriteIds: current.favouriteIds.filter((value) => value !== id),
      ...(builtin
        ? {
            removedBuiltinIds: [...current.removedBuiltinIds, id],
            removedFavouriteIds: wasFavourite
              ? [...current.removedFavouriteIds, id]
              : current.removedFavouriteIds,
          }
        : {
            customFoods: current.customFoods.filter((value) => value.id !== id),
          }),
    };
    return persist(next) ? { food: { ...food }, builtin, wasFavourite } : null;
  }
  function restoreBuiltin(id: string): boolean {
    const current = state.current;
    if (!isBuiltinFood(id) || !current.removedBuiltinIds.includes(id))
      return false;
    const selected = current.removedFavouriteIds.includes(id);
    return persist({
      ...current,
      removedBuiltinIds: current.removedBuiltinIds.filter(
        (value) => value !== id,
      ),
      removedFavouriteIds: current.removedFavouriteIds.filter(
        (value) => value !== id,
      ),
      favouriteIds: selected
        ? [...current.favouriteIds, id]
        : current.favouriteIds,
    });
  }
  function undoRemoval(token: RemovedFood): boolean {
    if (token.builtin) return restoreBuiltin(token.food.id);
    const current = state.current;
    if (foodLibraryFoods(current).some((food) => food.id === token.food.id))
      return false;
    return persist({
      ...current,
      customFoods: [...current.customFoods, { ...token.food }],
      favouriteIds: token.wasFavourite
        ? [...current.favouriteIds, token.food.id]
        : current.favouriteIds,
    });
  }
  const allFoods = foodLibraryFoods(snapshot);
  return {
    snapshot,
    activeFoods: allFoods.filter(
      (food) => !snapshot.removedBuiltinIds.includes(food.id),
    ),
    allFoods,
    favourites: new Set(snapshot.favouriteIds),
    removedBuiltins: allFoods.filter((food) =>
      snapshot.removedBuiltinIds.includes(food.id),
    ),
    error,
    rawCorrupt,
    toggleFavourite,
    editFood,
    addFood,
    removeFood,
    undoRemoval,
    restoreBuiltin,
  };
}
