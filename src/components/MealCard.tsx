import {
  ArrowRightLeft,
  Copy,
  MoreHorizontal,
  Pencil,
  Repeat2,
  Trash2,
  Plus,
} from "lucide-react";
import type { Category, Meal } from "../lib/meals";
import type { MealActions } from "../lib/ui";
import { categoryIcons, categoryLabels } from "./MealEditor";

export function MealItem({
  meal,
  compact = false,
  ...actions
}: MealActions & { meal: Meal; compact?: boolean }) {
  const options = [
    {
      label: "Edit meal",
      accessible: `Edit ${meal.name} details`,
      Icon: Pencil,
      run: actions.onEdit,
    },
    {
      label: "Move to another date",
      accessible: `Move ${meal.name}`,
      Icon: ArrowRightLeft,
      run: actions.onMove,
    },
    {
      label: "Copy to another day",
      accessible: `Copy ${meal.name} to another day`,
      Icon: Copy,
      run: actions.onCopy,
    },
    {
      label: "Repeat on dates",
      accessible: `Repeat ${meal.name}`,
      Icon: Repeat2,
      run: actions.onRepeat,
    },
    {
      label: "Delete meal",
      accessible: `Delete ${meal.name}`,
      Icon: Trash2,
      run: actions.onDelete,
    },
  ];
  return (
    <article className={`meal-item ${compact ? "compact" : ""}`}>
      <button
        className="meal-content"
        onClick={() => actions.onEdit(meal)}
        aria-label={`Edit ${meal.name}`}
      >
        {compact && (
          <span
            className={`meal-category-dot ${meal.category}`}
            aria-hidden="true"
          />
        )}
        <span>
          <span className="meal-name">{meal.name}</span>
          {compact && (
            <span className="compact-category">
              {categoryLabels[meal.category]}
            </span>
          )}
          {meal.note && <span className="meal-note">{meal.note}</span>}
        </span>
      </button>
      <details
        className="meal-menu"
        name="meal-options"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            event.currentTarget.open = false;
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }
        }}
      >
        <summary
          className="icon-button"
          aria-label={`Options for ${meal.name}`}
          title="Meal options"
        >
          <MoreHorizontal size={19} />
        </summary>
        <div className="meal-menu-options">
          {options.map(({ label, accessible, Icon, run }) => (
            <button
              key={label}
              className={label === "Delete meal" ? "delete-button" : ""}
              aria-label={accessible}
              onClick={(event) => {
                const disclosure = event.currentTarget.closest("details")!;
                disclosure.open = false;
                disclosure.querySelector("summary")?.focus();
                run(meal);
              }}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
      </details>
    </article>
  );
}

const descriptions: Record<Category, string> = {
  breakfast: "Start the day with something you love.",
  lunch: "A little something for your midday pause.",
  dinner: "Something good to come home to.",
  snack: "For whenever a little hunger finds you.",
};
export function MealCard({
  category,
  meals,
  onAdd,
  ...actions
}: MealActions & {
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
        <span className={`category-icon ${category}`}>
          <Icon size={19} strokeWidth={1.7} />
        </span>
        <h3>{category === "snack" ? "Snacks" : categoryLabels[category]}</h3>
        <span className="count-badge">{meals.length}</span>
      </div>
      {meals.length ? (
        <div className="meal-list">
          {meals.map((meal) => (
            <MealItem key={meal.id} meal={meal} {...actions} />
          ))}
        </div>
      ) : (
        <div className="card-empty">
          <h4>Nothing planned yet.</h4>
          <p>{descriptions[category]}</p>
        </div>
      )}
      <button className="add-category" onClick={() => onAdd(category)}>
        <Plus size={15} />
        Add {category === "snack" ? "a snack" : category}
      </button>
    </section>
  );
}
