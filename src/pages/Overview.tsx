import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CirclePlus,
  Leaf,
  Plus,
  Utensils,
} from "lucide-react";
import { categoryIcons, categoryLabels } from "../components/MealEditor";
import { formatDate, weekDates } from "../lib/dates";
import { CATEGORIES } from "../lib/meals";
import type { Category, Meal } from "../lib/meals";
import type { Path } from "../lib/ui";

interface OverviewProps {
  meals: Meal[];
  today: string;
  onAdd: (category?: Category, date?: string) => void;
  onNavigate: (path: Path, date?: string) => void;
}

const categoryPaths: Record<Category, Path> = {
  breakfast: "/breakfast",
  lunch: "/lunch",
  dinner: "/dinner",
  snack: "/snacks",
};

export function Overview({ meals, today, onAdd, onNavigate }: OverviewProps) {
  const days = weekDates(today);
  const daySet = new Set(days);
  const todayMeals = meals.filter((meal) => meal.date === today);
  const weekMeals = meals.filter((meal) => daySet.has(meal.date));
  const plannedDays = new Set(weekMeals.map((meal) => meal.date)).size;
  const upcoming = meals
    .filter((meal) => meal.date >= today)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category),
    );
  const nextMeal = upcoming[0];
  const NextIcon = nextMeal ? categoryIcons[nextMeal.category] : CalendarDays;

  return (
    <div className="overview-grid">
      <section
        className="today-summary panel"
        aria-labelledby="today-summary-title"
      >
        <div className="panel-header">
          <div className="panel-heading">
            <Utensils size={17} />
            <h2 id="today-summary-title">On your plate today</h2>
          </div>
          <span className="count-badge">
            {todayMeals.length} {todayMeals.length === 1 ? "meal" : "meals"}
          </span>
        </div>
        {todayMeals.length ? (
          <div className="summary-meals">
            {CATEGORIES.map((category) => {
              const planned = todayMeals.filter(
                (meal) => meal.category === category,
              );
              const Icon = categoryIcons[category];
              return (
                <button
                  key={category}
                  className="summary-meal"
                  onClick={() => onNavigate(categoryPaths[category])}
                >
                  <span className={`category-icon ${category}`}>
                    <Icon size={18} strokeWidth={1.7} />
                  </span>
                  <span className="summary-meal-text">
                    <span className="summary-category">
                      {category === "snack"
                        ? "Snacks"
                        : categoryLabels[category]}
                    </span>
                    <span
                      className={
                        planned.length ? "summary-name" : "summary-name muted"
                      }
                    >
                      {planned.length ? planned[0].name : "Nothing planned yet"}
                    </span>
                  </span>
                  {planned.length > 1 && (
                    <span className="summary-extra">+{planned.length - 1}</span>
                  )}
                  <ArrowUpRight size={15} className="summary-arrow" />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="overview-empty">
            <span className="empty-symbol">
              <Utensils size={25} strokeWidth={1.4} />
            </span>
            <h3>A fresh day. An open plate.</h3>
            <p>Add something you’re looking forward to eating.</p>
            <button
              className="button primary"
              onClick={() => onAdd("breakfast", today)}
            >
              <Plus size={16} /> Add your first meal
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
          <button
            className="text-button"
            onClick={() => onNavigate("/planner", today)}
          >
            View today <ArrowRight size={14} />
          </button>
        </div>
      </section>

      <section className="next-meal panel" aria-labelledby="next-meal-title">
        <div className="panel-header">
          <div className="panel-heading">
            <CalendarDays size={17} />
            <h2 id="next-meal-title">Next on your plan</h2>
          </div>
          <span className="small-status-dot" aria-hidden="true" />
        </div>
        <div className="next-meal-body">
          <span
            className={`next-meal-symbol category-icon ${nextMeal?.category ?? "neutral"}`}
          >
            <NextIcon size={24} strokeWidth={1.5} />
          </span>
          {nextMeal ? (
            <>
              <p className="overline">
                {nextMeal.date === today
                  ? "Today"
                  : formatDate(nextMeal.date, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}{" "}
                · {categoryLabels[nextMeal.category]}
              </p>
              <h3>{nextMeal.name}</h3>
              <p className="next-meal-note">
                {nextMeal.note || "One less thing to think about."}
              </p>
            </>
          ) : (
            <>
              <p className="overline">A LITTLE ROOM FOR SOMETHING GOOD</p>
              <h3>What sounds good next?</h3>
              <p>Plan a meal for any day. You’ll find it here.</p>
            </>
          )}
        </div>
        <button
          className="next-meal-link"
          onClick={() =>
            nextMeal
              ? onNavigate("/planner", nextMeal.date)
              : onAdd("lunch", today)
          }
        >
          {nextMeal ? "See it in your planner" : "Plan a meal"}
          <ArrowUpRight size={16} />
        </button>
      </section>

      <section
        className="overview-week panel"
        aria-labelledby="overview-week-title"
      >
        <div className="panel-header">
          <div className="panel-heading">
            <CalendarDays size={17} />
            <h2 id="overview-week-title">Your week, at a glance</h2>
          </div>
          <span className="panel-detail">
            {formatDate(days[0], { month: "short", day: "numeric" })} –{" "}
            {formatDate(days[days.length - 1], {
              month: "short",
              day: "numeric",
            })}
          </span>
        </div>
        <div className="mini-week">
          {days.map((day) => {
            const planned = weekMeals.filter((meal) => meal.date === day);
            return (
              <button
                key={day}
                className={`mini-week-day ${day === today ? "is-today" : ""}`}
                aria-label={`${formatDate(day, { weekday: "long", month: "long", day: "numeric" })}, ${planned.length} ${planned.length === 1 ? "meal" : "meals"}`}
                onClick={() => onNavigate("/planner", day)}
              >
                <span className="mini-week-label">
                  {formatDate(day, { weekday: "short" })}
                </span>
                <span className="mini-week-number">
                  {Number(day.slice(-2))}
                </span>
                <span className="mini-week-dots" aria-hidden="true">
                  {CATEGORIES.filter((category) =>
                    planned.some((meal) => meal.category === category),
                  ).map((category) => (
                    <i
                      key={category}
                      className={`meal-category-dot ${category}`}
                    />
                  ))}
                </span>
                <span className="mini-week-count">
                  {planned.length
                    ? `${planned.length} ${planned.length === 1 ? "meal" : "meals"}`
                    : "Open"}
                </span>
              </button>
            );
          })}
        </div>
        <div className="panel-footer">
          <span>
            {plannedDays
              ? `${plannedDays} ${plannedDays === 1 ? "day" : "days"} with something good planned.`
              : "A little planning goes a long way."}
          </span>
          <button
            className="text-button"
            onClick={() => onNavigate("/planner", today)}
          >
            Open planner <ArrowRight size={14} />
          </button>
        </div>
      </section>

      <section className="week-stat panel" aria-labelledby="week-stat-title">
        <div className="panel-header">
          <div className="panel-heading">
            <Leaf size={17} />
            <h2 id="week-stat-title">A little ahead</h2>
          </div>
        </div>
        <div className="week-stat-total">
          <strong>{weekMeals.length}</strong>
          <span>
            {weekMeals.length === 1 ? "meal planned" : "meals planned"}
            <small>this week</small>
          </span>
        </div>
        <div className="week-stat-categories">
          {CATEGORIES.map((category) => (
            <div key={category}>
              <span>
                <i className={`meal-category-dot ${category}`} />
                {category === "snack" ? "Snacks" : categoryLabels[category]}
              </span>
              <strong>
                {weekMeals.filter((meal) => meal.category === category).length}
              </strong>
            </div>
          ))}
        </div>
        <button
          className="week-stat-add text-button"
          onClick={() => onAdd("dinner", today)}
        >
          <CirclePlus size={15} /> Make a little plan
        </button>
      </section>
    </div>
  );
}
