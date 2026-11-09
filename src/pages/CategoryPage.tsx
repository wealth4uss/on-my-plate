import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { MealItem } from "../components/MealCard";
import { categoryLabels } from "../components/MealEditor";
import { formatDate } from "../lib/dates";
import type { Category, Meal } from "../lib/meals";
import type { MealActions } from "../lib/ui";

interface CategoryPageProps {
  category: Category;
  meals: Meal[];
  today: string;
  onAdd: (category?: Category, date?: string) => void;
  actions: MealActions;
}

export function CategoryPage({
  category,
  meals,
  today,
  onAdd,
  actions,
}: CategoryPageProps) {
  const [searchState, setSearchState] = useState({ category, value: "" });
  const search = searchState.category === category ? searchState.value : "";
  const label = categoryLabels[category].toLowerCase();
  const categoryMeals = meals.filter((meal) => meal.category === category);
  const todayMeals = categoryMeals.filter((meal) => meal.date === today);
  const upcoming = categoryMeals
    .filter((meal) => meal.date > today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const upcomingDates = [...new Set(upcoming.map((meal) => meal.date))];
  const seen = new Set<string>();
  const ideas = [...categoryMeals]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((meal) => {
      const key = meal.name.toLocaleLowerCase().trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const filteredIdeas = ideas.filter((meal) =>
    meal.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  return (
    <div className={`category-page category-${category}`}>
      <div className="category-primary">
        <section className="ios-section" aria-labelledby="category-today-title">
          <div className="ios-section-header">
            <h2 id="category-today-title" className="ios-section-title">
              Today’s {category === "snack" ? "snacks" : label}
            </h2>
            <span className="ios-section-count">
              {todayMeals.length} {todayMeals.length === 1 ? "meal" : "meals"}
            </span>
          </div>
          <div className="ios-group category-meal-list">
            {todayMeals.length ? (
              todayMeals.map((meal) => (
                <MealItem key={meal.id} meal={meal} {...actions} />
              ))
            ) : (
              <div className="ios-empty-row">
                <p>Nothing planned for today.</p>
                <button
                  className="ios-inline-add"
                  onClick={() => onAdd(category, today)}
                >
                  <Plus size={18} />
                  Add {category === "snack" ? "snack" : label}
                </button>
              </div>
            )}
            {todayMeals.length > 0 && (
              <button
                className="ios-list-add"
                onClick={() => onAdd(category, today)}
              >
                <Plus size={18} />
                Add another
              </button>
            )}
          </div>
        </section>

        <section
          className="ios-section"
          aria-labelledby="category-upcoming-title"
        >
          <div className="ios-section-header">
            <h2 id="category-upcoming-title" className="ios-section-title">
              Upcoming
            </h2>
            {upcoming.length > 0 && (
              <span className="ios-section-count">{upcoming.length}</span>
            )}
          </div>
          {upcoming.length ? (
            upcomingDates.map((date) => (
              <section
                className="upcoming-date-group"
                key={date}
                aria-label={formatDate(date, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              >
                <div className="upcoming-date-heading">
                  <h3>
                    <time dateTime={date}>
                      {formatDate(date, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </time>
                  </h3>
                </div>
                <div className="ios-group category-meal-list">
                  {upcoming
                    .filter((meal) => meal.date === date)
                    .map((meal) => (
                      <MealItem key={meal.id} meal={meal} {...actions} />
                    ))}
                </div>
              </section>
            ))
          ) : (
            <div className="ios-group">
              <div className="ios-empty-row">
                <p>No upcoming meals.</p>
                <span>Choose a future date when you add your next meal.</span>
              </div>
            </div>
          )}
        </section>
      </div>

      <section
        className="ios-section category-ideas"
        aria-labelledby="category-ideas-title"
      >
        <div className="ios-section-header">
          <h2 id="category-ideas-title" className="ios-section-title">
            Your {category === "snack" ? "snack" : label} ideas
          </h2>
          <span className="ios-section-count">{ideas.length}</span>
        </div>
        {ideas.length > 0 && (
          <label className="ios-search">
            <Search size={18} />
            <span className="sr-only">Search {label} ideas</span>
            <input
              type="search"
              placeholder="Search your meals"
              value={search}
              onChange={(event) =>
                setSearchState({ category, value: event.target.value })
              }
            />
          </label>
        )}
        <div className="ios-group ideas-list">
          {ideas.length ? (
            filteredIdeas.length ? (
              filteredIdeas.map((meal) => (
                <button
                  key={meal.id}
                  className="ios-row idea-row"
                  aria-label={`Use ${meal.name} again`}
                  onClick={() => actions.onCopy({ ...meal, date: today })}
                >
                  <span className="ios-row-copy">
                    <span className="ios-row-title">{meal.name}</span>
                    <span className="ios-row-detail">Add to another day</span>
                  </span>
                  <Plus size={20} className="idea-add-icon" />
                </button>
              ))
            ) : (
              <div className="ios-empty-row">
                <p>No meals match “{search.trim()}”.</p>
              </div>
            )
          ) : (
            <div className="ios-empty-row">
              <p>Your favourites start here.</p>
              <span>Meals you add will appear here, ready to plan again.</span>
            </div>
          )}
        </div>
        {ideas.length > 0 && (
          <p className="ios-section-note">Tap a meal to enjoy it again.</p>
        )}
      </section>
    </div>
  );
}
