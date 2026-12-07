import { useEffect, useRef, useState } from "react";
import type { SetStateAction } from "react";
import { dateKey, mainCategories, mondayOf, shiftDay } from "./model";
import type { Food, MainCategory } from "./model";

export const PREVIEW_PLANS_KEY = "on-my-plate:design-preview:plans:v1";
export interface Choice {
  food: Food;
  kept: boolean;
}
export type DayPlan = Partial<Record<MainCategory, Choice>>;
export type PreviewPlan = Record<string, DayPlan>;

/** A plan owns its food snapshot. Library edits/removals never rewrite a meal. */
export function suggestedDay(
  foods: Food[],
  favourites: Set<string>,
  offset: number,
): DayPlan {
  const day: DayPlan = {};
  mainCategories.forEach((category, index) => {
    const available = foods.filter((food) => food.category === category);
    const selected = available.filter((food) => favourites.has(food.id));
    const pool = selected.length ? selected : available;
    if (pool.length)
      day[category] = {
        food: { ...pool[(offset + index) % pool.length] },
        kept: false,
      };
  });
  return day;
}

export function seedPlans(
  today: Date,
  foods: Food[],
  favourites: Set<string>,
): PreviewPlan {
  const start = mondayOf(today);
  const plans = Object.fromEntries(
    Array.from({ length: 7 }, (_, index) => [
      dateKey(shiftDay(start, index)),
      suggestedDay(foods, favourites, index),
    ]),
  );
  const current = plans[dateKey(today)];
  if (current.breakfast)
    current.breakfast = { ...current.breakfast, kept: true };
  return plans;
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function validFood(value: unknown, category: MainCategory): value is Food {
  return (
    object(value) &&
    typeof value.id === "string" &&
    !!value.id.trim() &&
    value.id.length <= 200 &&
    typeof value.name === "string" &&
    !!value.name.trim() &&
    value.name.length <= 200 &&
    typeof value.detail === "string" &&
    value.detail.length <= 5000 &&
    value.category === category &&
    (value.image === undefined ||
      (typeof value.image === "string" &&
        /^\/food\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(value.image)))
  );
}
export function validatePreviewPlans(value: unknown): PreviewPlan {
  if (!object(value) || value.version !== 1 || !object(value.plans))
    throw new Error("Unsupported preview plan");
  const plans: PreviewPlan = {};
  if (Object.keys(value.plans).length > 36600)
    throw new Error("Preview plan is too large");
  for (const [day, input] of Object.entries(value.plans)) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      dateKey(new Date(`${day}T12:00:00`)) !== day ||
      !object(input)
    )
      throw new Error("Invalid preview day");
    const validated: DayPlan = {};
    for (const [category, item] of Object.entries(input)) {
      if (
        !mainCategories.includes(category as MainCategory) ||
        !object(item) ||
        typeof item.kept !== "boolean" ||
        !validFood(item.food, category as MainCategory)
      )
        throw new Error("Invalid preview meal");
      validated[category as MainCategory] = {
        food: { ...item.food },
        kept: item.kept,
      };
    }
    plans[day] = validated;
  }
  return plans;
}

export function usePreviewPlans(
  today: Date,
  foods: Food[],
  favourites: Set<string>,
) {
  const [initial] = useState(() => {
    const defaults = seedPlans(today, foods, favourites);
    try {
      const raw = window.localStorage.getItem(PREVIEW_PLANS_KEY);
      if (raw === null)
        return {
          plans: defaults,
          error: null as string | null,
          protected: false,
          fresh: true,
        };
      try {
        return {
          plans: validatePreviewPlans(JSON.parse(raw)),
          error: null as string | null,
          protected: false,
          fresh: false,
        };
      } catch {
        return {
          plans: defaults,
          error:
            "Saved preview plans could not be read. The original is untouched; plan changes will stay in this tab only.",
          protected: true,
          fresh: false,
        };
      }
    } catch {
      return {
        plans: defaults,
        error:
          "Preview plan storage is unavailable. Plan changes will stay in this tab only.",
        protected: false,
        fresh: false,
      };
    }
  });
  const [plans, updatePlans] = useState(initial.plans);
  const [error, setError] = useState(initial.error);
  const current = useRef(plans);
  function save(next: PreviewPlan) {
    if (initial.protected) return;
    try {
      window.localStorage.setItem(
        PREVIEW_PLANS_KEY,
        JSON.stringify({ version: 1, plans: next }),
      );
      setError(null);
    } catch {
      setError(
        "Preview plan changes could not be saved. They will stay in this tab only.",
      );
    }
  }
  useEffect(() => {
    if (initial.fresh) save(initial.plans);
  }, []);
  function setPlans(update: SetStateAction<PreviewPlan>) {
    const next =
      typeof update === "function" ? update(current.current) : update;
    current.current = next;
    updatePlans(next);
    save(next);
  }
  return { plans, setPlans, error };
}
