import { Plus } from "lucide-react";
import { CATEGORIES } from "../lib/meals";
import type { Category, Meal } from "../lib/meals";
import type { MealActions } from "../lib/ui";
import { categoryIcons, categoryLabels } from "./MealEditor";
import { MealItem } from "./MealCard";

interface Props {
  meals: Meal[];
  onAdd: (category: Category) => void;
  actions: MealActions;
}
/** Category order is the plan's chronology; meals have no invented clock times. */
export function DayMeals({ meals, onAdd, actions }: Props) {
  return (
    <div className="day-meal-groups">
      {CATEGORIES.map((category) => {
        const planned = meals.filter((meal) => meal.category === category);
        const Icon = categoryIcons[category];
        const label =
          category === "snack" ? "Snacks" : categoryLabels[category];
        return (
          <section
            key={category}
            className={`day-meal-section ${planned.length ? "has-plans" : ""}`}
            aria-label={categoryLabels[category]}
          >
            {planned.length ? (
              <>
                <div className="day-category-heading">
                  <span className={`category-icon ${category}`}>
                    <Icon size={19} />
                  </span>
                  <h3>{label}</h3>
                  <button
                    className="icon-button category-add"
                    aria-label={`Add ${category === "snack" ? "a snack" : category}`}
                    onClick={() => onAdd(category)}
                  >
                    <Plus size={20} />
                  </button>
                </div>
                <div className="day-category-meals">
                  {planned.map((meal) => (
                    <MealItem key={meal.id} meal={meal} {...actions} />
                  ))}
                </div>
              </>
            ) : (
              <button
                className="empty-category-row"
                aria-label={`Add ${category === "snack" ? "a snack" : category}`}
                onClick={() => onAdd(category)}
              >
                <span className={`category-icon ${category}`}>
                  <Icon size={22} strokeWidth={1.7} />
                </span>
                <span>
                  <strong>{label}</strong>
                  <small>Nothing planned yet</small>
                </span>
                <span className="empty-category-plus">
                  <Plus size={20} />
                </span>
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
