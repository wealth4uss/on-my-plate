import { useEffect, useRef, useState } from "react";
import {
  INGREDIENTS,
  findIngredientByName,
  normaliseIngredientName,
} from "../../shared/kitchen";
import type { Ingredient } from "../../shared/kitchen";
import {
  loadKitchen,
  productionKitchenStorage,
  saveKitchen,
  validateKitchenSnapshot,
} from "../lib/kitchenStorage";
import type {
  KitchenPlans,
  KitchenSnapshot,
  KitchenStorageOptions,
} from "../lib/kitchenStorage";

export interface KitchenNotice {
  message: string;
  error?: boolean;
}
export interface RemovedIngredient {
  ingredient: Ingredient;
  wasAvailable: boolean;
  custom: boolean;
}
const ignoreNotice = (_notice: KitchenNotice) => {};

/** One availability-based inventory. Prior food and scheduled-meal keys are read-only. */
export function useKitchen(
  notify: (notice: KitchenNotice) => void = ignoreNotice,
  options: KitchenStorageOptions = productionKitchenStorage,
) {
  const [initial] = useState(() => loadKitchen(undefined, options));
  const [snapshot, setSnapshot] = useState(initial.snapshot);
  const snapshotRef = useRef(snapshot);
  const [error, setError] = useState(initial.error);
  const [rawCorrupt, setRawCorrupt] = useState(initial.rawCorrupt);
  const [hasWorkingSnapshot, setHasWorkingSnapshot] = useState(
    initial.rawCorrupt === undefined,
  );
  const protectedRaw = useRef(initial.rawCorrupt);
  const unsaved = useRef(false);
  const notifier = useRef(notify);
  notifier.current = notify;
  const storageOptions = useRef(options);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== storageOptions.current.storageKey && event.key !== null)
        return;
      if (unsaved.current) {
        setError(
          "Your kitchen changed in another tab. This tab keeps its unsaved changes. Export a backup before reloading.",
        );
        return;
      }
      const next = loadKitchen(undefined, storageOptions.current);
      setError(next.error);
      setRawCorrupt(next.rawCorrupt);
      protectedRaw.current = next.rawCorrupt;
      if (next.error) return;
      snapshotRef.current = next.snapshot;
      setSnapshot(next.snapshot);
      setHasWorkingSnapshot(true);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function persist(
    next: KitchenSnapshot,
    message: string,
    recover = false,
  ): boolean {
    if (protectedRaw.current !== undefined && !recover) {
      notifier.current({
        message:
          "Your original kitchen data is protected. Restore a valid backup before changing it.",
        error: true,
      });
      return false;
    }
    let valid: KitchenSnapshot;
    try {
      valid = validateKitchenSnapshot(next);
    } catch (reason) {
      notifier.current({
        message:
          reason instanceof Error
            ? reason.message
            : "This kitchen change is invalid.",
        error: true,
      });
      return false;
    }
    const result = saveKitchen(valid, undefined, storageOptions.current);
    snapshotRef.current = valid;
    setSnapshot(valid);
    setHasWorkingSnapshot(true);
    setError(result.error);
    unsaved.current = !!result.error;
    if (recover && !result.error) {
      protectedRaw.current = undefined;
      setRawCorrupt(undefined);
    }
    notifier.current({
      message: result.error
        ? "Kitchen updated in this tab. Browser saving is unavailable."
        : message,
      error: !!result.error,
    });
    return true;
  }
  function allIngredients() {
    return [...INGREDIENTS, ...snapshotRef.current.customIngredients];
  }
  function setAvailable(id: string, available: boolean): boolean {
    const ingredient = allIngredients().find((item) => item.id === id);
    if (!ingredient) return false;
    const current = snapshotRef.current;
    const exists = current.inventory.some((entry) => entry.ingredientId === id);
    return persist(
      {
        ...current,
        inventory: exists
          ? current.inventory.map((entry) =>
              entry.ingredientId === id ? { ...entry, available } : entry,
            )
          : [...current.inventory, { ingredientId: id, available }],
      },
      available
        ? `${ingredient.name} is available.`
        : `${ingredient.name} marked unavailable.`,
    );
  }
  function toggleIngredient(id: string): boolean {
    const current = snapshotRef.current;
    if (current.inventory.some((entry) => entry.ingredientId === id))
      return persist(
        {
          ...current,
          inventory: current.inventory.filter(
            (entry) => entry.ingredientId !== id,
          ),
        },
        "Ingredient removed from your kitchen.",
      );
    return setAvailable(id, true);
  }
  function addIngredient(name: string): Ingredient | null {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 200) {
      notifier.current({
        message: "Enter an ingredient name of 1–200 characters.",
        error: true,
      });
      return null;
    }
    const normalised = normaliseIngredientName(trimmed);
    const existing =
      findIngredientByName(trimmed) ??
      snapshotRef.current.customIngredients.find(
        (ingredient) =>
          normaliseIngredientName(ingredient.name) === normalised ||
          ingredient.aliases?.some(
            (alias) => normaliseIngredientName(alias) === normalised,
          ),
      );
    if (existing) return setAvailable(existing.id, true) ? existing : null;
    const ingredient: Ingredient = {
      id: `custom-ingredient-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`,
      name: trimmed,
      aliases: [],
      group: "Custom ingredients",
    };
    const current = snapshotRef.current;
    return persist(
      {
        ...current,
        customIngredients: [...current.customIngredients, ingredient],
        inventory: [
          ...current.inventory,
          { ingredientId: ingredient.id, available: true },
        ],
      },
      `${ingredient.name} added to your kitchen.`,
    )
      ? ingredient
      : null;
  }
  function removeIngredient(id: string): RemovedIngredient | null {
    const current = snapshotRef.current;
    const ingredient = allIngredients().find((item) => item.id === id);
    const entry = current.inventory.find((item) => item.ingredientId === id);
    if (!ingredient || !entry) return null;
    const custom = current.customIngredients.some((item) => item.id === id);
    return persist(
      {
        ...current,
        inventory: current.inventory.filter((item) => item.ingredientId !== id),
        customIngredients: custom
          ? current.customIngredients.filter((item) => item.id !== id)
          : current.customIngredients,
      },
      `${ingredient.name} removed from your kitchen.`,
    )
      ? { ingredient: { ...ingredient }, wasAvailable: entry.available, custom }
      : null;
  }
  function undoRemoval(token: RemovedIngredient): boolean {
    const current = snapshotRef.current;
    const id = token.ingredient.id;
    if (current.inventory.some((entry) => entry.ingredientId === id))
      return false;
    return persist(
      {
        ...current,
        customIngredients:
          token.custom &&
          !current.customIngredients.some((item) => item.id === id)
            ? [...current.customIngredients, { ...token.ingredient }]
            : current.customIngredients,
        inventory: [
          ...current.inventory,
          { ingredientId: id, available: token.wasAvailable },
        ],
      },
      `${token.ingredient.name} restored.`,
    );
  }
  function setPlans(
    plans: KitchenPlans | ((previous: KitchenPlans) => KitchenPlans),
    message = "Your meal suggestions are saved.",
  ): boolean {
    const current = snapshotRef.current;
    return persist(
      {
        ...current,
        plans: typeof plans === "function" ? plans(current.plans) : plans,
      },
      message,
    );
  }
  function applySnapshot(next: KitchenSnapshot, recover = false) {
    return persist(next, "Your kitchen has been restored.", recover);
  }
  const ingredients = [...INGREDIENTS, ...snapshot.customIngredients];
  const inventory = snapshot.inventory.flatMap((entry) => {
    const ingredient = ingredients.find(
      (item) => item.id === entry.ingredientId,
    );
    return ingredient ? [{ ...entry, ingredient }] : [];
  });
  return {
    snapshot,
    snapshotRef,
    ingredients,
    inventory,
    availableIds: new Set(
      snapshot.inventory
        .filter((entry) => entry.available)
        .map((entry) => entry.ingredientId),
    ),
    error,
    rawCorrupt,
    hasWorkingSnapshot,
    addIngredient,
    setAvailable,
    toggleIngredient,
    removeIngredient,
    undoRemoval,
    setPlans,
    applySnapshot,
  };
}
