import { CalendarDays, History, Plus, Search } from "lucide-react";
import { useState } from "react";
import { MealItem } from "../components/MealCard";
import { categoryIcons, categoryLabels } from "../components/MealEditor";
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
  const plural = {
    breakfast: "breakfasts",
    lunch: "lunches",
    dinner: "dinners",
    snack: "snacks",
  }[category];
  const Icon = categoryIcons[category];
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
    <div className={`category-layout category-${category}`}>
      <div className="category-main">
        <section
          className="category-today panel"
          aria-labelledby="category-today-title"
        >
          <div className="panel-header">
            <div className="panel-heading">
              <Icon size={18} />
              <h2 id="category-today-title">
                Today’s {category === "snack" ? "snacks" : label}
              </h2>
            </div>
            <span className="count-badge">
              {todayMeals.length} {todayMeals.length === 1 ? "meal" : "meals"}
            </span>
          </div>
          {todayMeals.length ? (
            <div className="category-meal-list">
              {todayMeals.map((meal) => (
                <MealItem key={meal.id} meal={meal} {...actions} />
              ))}
            </div>
          ) : (
            <div className="category-empty">
              <span className={`category-icon ${category}`}>
                <Icon size={22} strokeWidth={1.5} />
              </span>
              <div>
                <h3>Nothing planned for today.</h3>
                <p>
                  {category === "snack"
                    ? "A little something for the in-between."
                    : `A little room for your kind of ${label}.`}
                </p>
              </div>
              <button
                className="button secondary"
                onClick={() => onAdd(category, today)}
              >
                <Plus size={15} />
                Add {category === "snack" ? "snack" : label}
              </button>
            </div>
          )}
          <div className="panel-footer">
            <span>
              {formatDate(today, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </span>
            {todayMeals.length > 0 && (
              <button
                className="text-button"
                onClick={() => onAdd(category, today)}
              >
                <Plus size={14} />
                Add another
              </button>
            )}
          </div>
        </section>

        <section
          className="category-upcoming panel"
          aria-labelledby="category-upcoming-title"
        >
          <div className="panel-header">
            <div className="panel-heading">
              <CalendarDays size={17} />
              <h2 id="category-upcoming-title">Coming up</h2>
            </div>
            <span className="count-badge">{upcoming.length}</span>
          </div>
          {upcoming.length ? (
            <div className="upcoming-days">
              {upcomingDates.map((date) => (
                <section className="upcoming-day" key={date}>
                  <div className="upcoming-day-heading">
                    <h3>
                      <time dateTime={date}>
                        {formatDate(date, {
                          weekday: "long",
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </time>
                    </h3>
                    <button
                      className="icon-button"
                      aria-label={`Add ${label} for ${formatDate(date, { month: "long", day: "numeric" })}`}
                      onClick={() => onAdd(category, date)}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                  {upcoming
                    .filter((meal) => meal.date === date)
                    .map((meal) => (
                      <MealItem key={meal.id} meal={meal} {...actions} />
                    ))}
                </section>
              ))}
            </div>
          ) : (
            <div className="simple-empty">
              <CalendarDays size={23} strokeWidth={1.5} />
              <h3>No upcoming {plural} yet.</h3>
              <p>Add a meal and choose any date that suits you.</p>
              <button
                className="text-button"
                onClick={() => onAdd(category, today)}
              >
                Plan something ahead <Plus size={14} />
              </button>
            </div>
          )}
        </section>
      </div>

      <section
        className="category-ideas panel"
        aria-labelledby="category-ideas-title"
      >
        <div className="panel-header">
          <div className="panel-heading">
            <History size={17} />
            <h2 id="category-ideas-title">
              Your {category === "snack" ? "snack" : label} ideas
            </h2>
          </div>
          <span className="count-badge">{ideas.length}</span>
        </div>
        <p className="ideas-description">
          Meals you’ve added, ready to enjoy again.
        </p>
        {ideas.length ? (
          <>
            <label className="ideas-search">
              <Search size={15} />
              <span className="sr-only">Search {label} ideas</span>
              <input
                type="search"
                placeholder="Find a familiar favourite…"
                value={search}
                onChange={(event) =>
                  setSearchState({ category, value: event.target.value })
                }
              />
            </label>
            <div className="ideas-list">
              {filteredIdeas.length ? (
                filteredIdeas.map((meal) => (
                  <button
                    key={meal.id}
                    className="idea-item"
                    aria-label={`Use ${meal.name} again`}
                    onClick={() => actions.onCopy({ ...meal, date: today })}
                  >
                    <span className={`idea-symbol category-icon ${category}`}>
                      <Icon size={16} strokeWidth={1.6} />
                    </span>
                    <span>
                      <strong>{meal.name}</strong>
                      <small>Plan it again</small>
                    </span>
                    <Plus size={16} />
                  </button>
                ))
              ) : (
                <p className="ideas-no-results">
                  No meals match “{search.trim()}”.
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="ideas-empty">
            <span className="empty-symbol">
              <History size={24} strokeWidth={1.4} />
            </span>
            <h3>Your favourites start here.</h3>
            <p>
              Once you add a {category === "snack" ? "snack" : label}, you can
              find it here and plan it again.
            </p>
          </div>
        )}
        <div className="ideas-footnote">
          A familiar favourite is always a good idea.
        </div>
      </section>
    </div>
  );
}
