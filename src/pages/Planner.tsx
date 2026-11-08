import {
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sun,
} from "lucide-react";
import {
  addDays,
  addMonths,
  formatDate,
  isDateKey,
  monthDays,
  weekDates,
} from "../lib/dates";
import { CATEGORIES } from "../lib/meals";
import type { Category, Meal } from "../lib/meals";
import type { MealActions, PlannerView } from "../lib/ui";
import { MealCard, MealItem } from "../components/MealCard";

interface Props {
  meals: Meal[];
  today: string;
  date: string;
  view: PlannerView;
  onDate: (date: string, view?: PlannerView) => void;
  onView: (view: PlannerView) => void;
  onAdd: (category?: Category, date?: string) => void;
  actions: MealActions;
  onError: (message: string) => void;
}

export function Planner({
  meals,
  today,
  date,
  view,
  onDate,
  onView,
  onAdd,
  actions,
  onError,
}: Props) {
  const days = weekDates(date);
  const byDate = new Map<string, Meal[]>();
  for (const meal of meals)
    byDate.set(meal.date, [...(byDate.get(meal.date) ?? []), meal]);
  const dayMeals = byDate.get(date) ?? [];
  const count =
    view === "day"
      ? dayMeals.length
      : meals.filter((meal) =>
          view === "week"
            ? days.includes(meal.date)
            : meal.date.slice(0, 7) === date.slice(0, 7),
        ).length;
  const dateTitle =
    view === "month"
      ? formatDate(date, { month: "long", year: "numeric" })
      : view === "week"
        ? `${formatDate(days[0], { month: "short", day: "numeric" })} – ${formatDate(days[days.length - 1], { month: "short", day: "numeric", year: "numeric" })}`
        : formatDate(date, {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          });
  function move(direction: number) {
    try {
      onDate(
        view === "month"
          ? addMonths(date, direction)
          : addDays(date, direction * (view === "week" ? 7 : 1)),
      );
    } catch {
      onError("You have reached the edge of the calendar.");
    }
  }
  return (
    <div className="planner-page">
      <div className="planner-controls">
        <div className="view-tabs" role="tablist" aria-label="Planning view">
          {(
            [
              { id: "day", label: "Today", Icon: Sun },
              { id: "week", label: "Week", Icon: CalendarDays },
              { id: "month", label: "Month", Icon: Calendar },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              id={`tab-${id}`}
              role="tab"
              aria-selected={view === id}
              aria-controls="plan-panel"
              tabIndex={view === id ? 0 : -1}
              className={`view-tab ${view === id ? "active" : ""}`}
              onClick={() => onView(id)}
              onKeyDown={(event) => {
                const ids: PlannerView[] = ["day", "week", "month"];
                const i = ids.indexOf(view);
                const next =
                  event.key === "ArrowRight"
                    ? ids[(i + 1) % 3]
                    : event.key === "ArrowLeft"
                      ? ids[(i + 2) % 3]
                      : event.key === "Home"
                        ? "day"
                        : event.key === "End"
                          ? "month"
                          : null;
                if (next) {
                  event.preventDefault();
                  onView(next);
                  document.getElementById(`tab-${next}`)?.focus();
                }
              }}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
        <span className="planner-total">
          {count} {count === 1 ? "meal" : "meals"} planned
        </span>
      </div>
      <div id="plan-panel" role="tabpanel" aria-labelledby={`tab-${view}`}>
        <div className="date-toolbar">
          <div>
            <h2 aria-live="polite">{dateTitle}</h2>
            {view === "day" && (
              <p>
                {date === today
                  ? "A little plan for today."
                  : "Make a little room for something good."}
              </p>
            )}
          </div>
          <div className="date-controls">
            <button
              className="button secondary small"
              onClick={() => onDate(today)}
            >
              Today
            </button>
            <div className="arrow-group">
              <button
                className="icon-button"
                aria-label={`Previous ${view}`}
                onClick={() => move(-1)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                className="icon-button"
                aria-label={`Next ${view}`}
                onClick={() => move(1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
            <label className="date-picker-button" title="Jump to a date">
              <CalendarDays size={18} />
              <input
                type="date"
                aria-label="Jump to date"
                min="0001-01-01"
                max="9999-12-31"
                value={date}
                onChange={(event) => {
                  if (isDateKey(event.target.value)) onDate(event.target.value);
                }}
              />
            </label>
          </div>
        </div>
        {view === "day" && (
          <>
            <div className="day-rail">
              {days.map((day) => (
                <button
                  key={day}
                  className={`rail-day ${day === date ? "selected" : ""} ${day === today ? "current-day" : ""}`}
                  aria-pressed={day === date}
                  aria-label={formatDate(day, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                  onClick={() => onDate(day)}
                >
                  <span className="rail-weekday">
                    {formatDate(day, { weekday: "short" })}
                  </span>
                  <span className="rail-number">{Number(day.slice(-2))}</span>
                  <i
                    className={`rail-dot ${(byDate.get(day)?.length ?? 0) > 0 ? "has-meals" : ""}`}
                  />
                </button>
              ))}
            </div>
            <div className="day-grid">
              {CATEGORIES.map((category) => (
                <MealCard
                  key={category}
                  category={category}
                  meals={dayMeals.filter((meal) => meal.category === category)}
                  onAdd={(category) => onAdd(category, date)}
                  {...actions}
                />
              ))}
            </div>
          </>
        )}
        {view === "week" && (
          <div className="week-grid">
            {days.map((day) => {
              const planned = byDate.get(day) ?? [];
              return (
                <section
                  key={day}
                  className={`week-day ${day === today ? "week-today" : ""}`}
                >
                  <div className="week-day-heading">
                    <button
                      onClick={() => {
                        onDate(day, "day");
                      }}
                      aria-label={`Open ${formatDate(day, { weekday: "long", month: "long", day: "numeric" })}`}
                    >
                      <span>{formatDate(day, { weekday: "short" })}</span>
                      <strong>{Number(day.slice(-2))}</strong>
                      {day === today && (
                        <span className="small-today">Today</span>
                      )}
                    </button>
                    <button
                      className="icon-button"
                      aria-label={`Add meal for ${day}`}
                      onClick={() => onAdd("breakfast", day)}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                  <div className="week-meals">
                    {planned.length ? (
                      CATEGORIES.flatMap((category) =>
                        planned
                          .filter((meal) => meal.category === category)
                          .map((meal) => (
                            <MealItem
                              key={meal.id}
                              meal={meal}
                              compact
                              {...actions}
                            />
                          )),
                      )
                    ) : (
                      <button
                        className="week-empty"
                        onClick={() => onAdd("breakfast", day)}
                      >
                        <Plus size={17} />
                        <span>Add a meal</span>
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
        {view === "month" && (
          <>
            <div className="calendar">
              <div className="calendar-weekdays">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                  (day) => (
                    <span key={day}>{day}</span>
                  ),
                )}
              </div>
              <div className="calendar-grid">
                {monthDays(date).map((day, index) => {
                  if (day === null)
                    return (
                      <span
                        key={`blank-${index}`}
                        className="calendar-day"
                        aria-hidden="true"
                      />
                    );
                  const planned = byDate.get(day) ?? [];
                  return (
                    <button
                      key={day}
                      className={`calendar-day ${day.slice(0, 7) !== date.slice(0, 7) ? "other-month" : ""} ${day === date ? "selected" : ""} ${day === today ? "calendar-today" : ""}`}
                      aria-label={`${formatDate(day, { weekday: "long", month: "long", day: "numeric" })}, ${planned.length} meals`}
                      aria-pressed={day === date}
                      onClick={() => onDate(day)}
                    >
                      <span className="calendar-number">
                        {Number(day.slice(-2))}
                      </span>
                      <span className="calendar-meal-names">
                        {planned.slice(0, 2).map((meal) => (
                          <span key={meal.id}>
                            <i
                              className={`meal-category-dot ${meal.category}`}
                            />
                            {meal.name}
                          </span>
                        ))}
                        {planned.length > 2 && (
                          <span>+{planned.length - 2} more</span>
                        )}
                      </span>
                      <span className="calendar-dots" aria-hidden="true">
                        {planned.slice(0, 4).map((meal) => (
                          <i
                            key={meal.id}
                            className={`meal-category-dot ${meal.category}`}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="selected-date-heading">
              <h2>
                {formatDate(date, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </h2>
              <button
                className="text-button"
                onClick={() => onAdd("breakfast", date)}
              >
                <Plus size={16} />
                Add meal
              </button>
            </div>
            <div className="day-grid">
              {CATEGORIES.map((category) => (
                <MealCard
                  key={category}
                  category={category}
                  meals={dayMeals.filter((meal) => meal.category === category)}
                  onAdd={(category) => onAdd(category, date)}
                  {...actions}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
