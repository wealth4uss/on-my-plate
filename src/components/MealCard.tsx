import { Copy, Pencil, Repeat2, Trash2, Plus } from "lucide-react";
import type { Category, Meal } from "../lib/meals";
import { categoryIcons, categoryLabels } from "./MealEditor";

interface Actions {
  onEdit: (meal: Meal) => void;
  onDelete: (meal: Meal) => void;
  onCopy: (meal: Meal) => void;
  onRepeat: (meal: Meal) => void;
}
export function MealItem({
  meal,
  onEdit,
  onDelete,
  onCopy,
  onRepeat,
  compact = false,
}: Actions & { meal: Meal; compact?: boolean }) {
  return (
    <article className={`meal-item ${compact ? "compact" : ""}`}>
      <button
        className="meal-content"
        onClick={() => onEdit(meal)}
        aria-label={`Edit ${meal.name}`}
      >
        {compact && (
          <span
            className={`meal-category-dot ${meal.category}`}
            aria-label={categoryLabels[meal.category]}
          />
        )}
        <span>
          <span className="meal-name">{meal.name}</span>
          {meal.note && <span className="meal-note">{meal.note}</span>}
        </span>
      </button>
      <div className="meal-actions">
        <button
          className="icon-button"
          title="Edit meal"
          aria-label={`Edit ${meal.name} details`}
          onClick={() => onEdit(meal)}
        >
          <Pencil size={15} />
        </button>
        <button
          className="icon-button"
          title="Copy to another day"
          aria-label={`Copy ${meal.name} to another day`}
          onClick={() => onCopy(meal)}
        >
          <Copy size={15} />
        </button>
        <button
          className="icon-button"
          title="Repeat next week"
          aria-label={`Repeat ${meal.name} next week`}
          onClick={() => onRepeat(meal)}
        >
          <Repeat2 size={16} />
        </button>
        <button
          className="icon-button delete-button"
          title="Delete meal"
          aria-label={`Delete ${meal.name}`}
          onClick={() => onDelete(meal)}
        >
          <Trash2 size={15} />
        </button>
      </div>
    </article>
  );
}

const emptyText: Record<Category, [string, string]> = {
  breakfast: [
    "A good day starts here.",
    "An old favourite or a slow morning treat.",
  ],
  lunch: ["A little midday pause.", "Something to look forward to."],
  dinner: [
    "End the day deliciously.",
    "Make a little room for a lovely evening.",
  ],
  snack: ["For the in-between.", "Little bites, whenever you fancy."],
};

export function MealCard({
  category,
  meals,
  onAdd,
  ...actions
}: Actions & {
  category: Category;
  meals: Meal[];
  onAdd: (category: Category) => void;
}) {
  const Icon = categoryIcons[category];
  return (
    <section
      className={`meal-card ${category}`}
      aria-label={categoryLabels[category]}
    >
      <div className="meal-card-heading">
        <span className="category-symbol">
          <Icon size={22} strokeWidth={1.6} />
        </span>
        <h3>{categoryLabels[category]}</h3>
        <span className="category-caption">
          {category === "breakfast"
            ? "RISE & SHINE"
            : category === "lunch"
              ? "A MIDDAY MOMENT"
              : category === "dinner"
                ? "SLOW THINGS DOWN"
                : "LITTLE JOYS"}
        </span>
      </div>
      {meals.length ? (
        <div className="meal-list">
          {meals.map((meal) => (
            <MealItem key={meal.id} meal={meal} {...actions} />
          ))}
        </div>
      ) : (
        <div className="card-empty">
          <h4>{emptyText[category][0]}</h4>
          <p>{emptyText[category][1]}</p>
        </div>
      )}
      <button className="add-category" onClick={() => onAdd(category)}>
        <Plus size={16} /> Add {category === "snack" ? "a snack" : category}
      </button>
    </section>
  );
}
