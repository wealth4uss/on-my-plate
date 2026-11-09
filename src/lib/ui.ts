import type { Meal } from "./meals";

export type Path =
  | "/"
  | "/planner"
  | "/meals"
  | "/breakfast"
  | "/lunch"
  | "/dinner"
  | "/snacks"
  | "/settings";
export type PlannerView = "day" | "week" | "month";
export interface MealActions {
  onEdit: (meal: Meal) => void;
  onMove: (meal: Meal) => void;
  onDelete: (meal: Meal) => void;
  onCopy: (meal: Meal) => void;
  onRepeat: (meal: Meal) => void;
}
export interface ToastMessage {
  message: string;
  error?: boolean;
  action?: { label: string; run: () => void };
}
