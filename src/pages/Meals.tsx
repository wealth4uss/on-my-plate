import { ChevronRight } from "lucide-react";
import type { MouseEvent } from "react";
import { categoryIcons, categoryLabels } from "../components/MealEditor";
import { formatDate } from "../lib/dates";
import { CATEGORIES } from "../lib/meals";
import type { Category, Meal } from "../lib/meals";
import type { Path } from "../lib/ui";

interface MealsProps {
  meals: Meal[];
  today: string;
  onNavigate: (path: Path) => void;
}

const paths: Record<Category, Path> = {
  breakfast: "/breakfast",
  lunch: "/lunch",
  dinner: "/dinner",
  snack: "/snacks",
};

export function Meals({ meals, today, onNavigate }: MealsProps) {
  function follow(event: MouseEvent<HTMLAnchorElement>, path: Path) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    onNavigate(path);
  }

  return (
    <div className="meals-page">
      <section className="ios-section" aria-labelledby="meal-directory-title">
        <div className="ios-section-header">
          <h2 id="meal-directory-title" className="ios-section-title">
            Your meals
          </h2>
        </div>
        <div className="meals-directory ios-group">
          {CATEGORIES.map((category) => {
            const Icon = categoryIcons[category];
            const label =
              category === "snack" ? "Snacks" : categoryLabels[category];
            const planned = meals.filter((meal) => meal.category === category);
            const todayCount = planned.filter(
              (meal) => meal.date === today,
            ).length;
            const next = planned
              .filter((meal) => meal.date > today)
              .sort((a, b) => a.date.localeCompare(b.date))[0];
            const detail = todayCount
              ? `${todayCount} ${todayCount === 1 ? "meal" : "meals"} today`
              : next
                ? `Next: ${formatDate(next.date, { month: "short", day: "numeric" })}`
                : "Nothing planned yet";
            return (
              <a
                key={category}
                href={paths[category]}
                className="meal-directory-row ios-row"
                aria-label={label}
                onClick={(event) => follow(event, paths[category])}
              >
                <span className={`ios-row-icon category-icon ${category}`}>
                  <Icon size={23} strokeWidth={1.65} />
                </span>
                <span className="ios-row-copy">
                  <span className="ios-row-title">{label}</span>
                  <span className="ios-row-detail">{detail}</span>
                </span>
                <span className="ios-row-trailing">
                  <span
                    className="directory-count"
                    aria-label={`${planned.length} ${planned.length === 1 ? "meal" : "meals"} saved`}
                  >
                    {planned.length}
                  </span>
                  <ChevronRight size={19} />
                </span>
              </a>
            );
          })}
        </div>
        <p className="ios-section-note directory-footnote">
          Your plans and familiar favourites, all in one place.
        </p>
      </section>
    </div>
  );
}
