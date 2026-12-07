import { useEffect, useRef } from "react";
import type { MouseEvent, ReactNode } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cookie,
  Copy,
  ShoppingBasket,
  MoreHorizontal,
  Moon,
  Pencil,
  Plus,
  Repeat2,
  Settings2,
  Shuffle,
  Sun,
  Trash2,
  Utensils,
} from "lucide-react";
import { addDays, formatDate, isDateKey, weekDates } from "../lib/dates";
import type { Food } from "../lib/foods";
import { CATEGORIES } from "../lib/meals";
import type { Category, Meal } from "../lib/meals";
import type { MealActions, Path, PlannerView } from "../lib/ui";
import { KitchenScreen, RecipeStatus } from "../../shared/KitchenScreen";
import type { KitchenScreenProps } from "../../shared/KitchenScreen";
import type { RecipeMatch } from "../../shared/kitchen";
import {
  matchRecipe,
  RECIPES,
  normaliseIngredientName,
} from "../../shared/kitchen";

export const tomatoCategoryLabels: Record<Category, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snacks",
};
const categoryIcons = {
  breakfast: Coffee,
  lunch: Sun,
  dinner: Moon,
  snack: Cookie,
};
const categoryPaths: Record<Category, Path> = {
  breakfast: "/breakfast",
  lunch: "/lunch",
  dinner: "/dinner",
  snack: "/snacks",
};

export interface TomatoPlannerProps {
  path: string;
  today: string;
  date: string;
  view: PlannerView;
  meals: Meal[];
  foods?: Food[];
  kitchen: KitchenScreenProps;
  theme: "light" | "dark";
  suggestions: Record<string, Partial<Record<Category, RecipeMatch>>>;
  actions: MealActions;
  onNavigate: (path: Path, date?: string, view?: PlannerView) => void;
  onDate: (date: string) => void;
  onAdd: (category?: Category, date?: string) => void;
  onSuggestToday: () => void;
  onPlanWeek: () => void;
  onSwap: (meal: Meal) => void;
  onKeepSuggestion: (category: Category, date: string) => void;
  onSwapSuggestion: (category: Category, date: string) => void;
  onError: (message: string) => void;
  notices?: ReactNode;
  children?: ReactNode;
}

export function TomatoFoodImage({
  food,
  category,
  className = "",
}: {
  food?: Pick<Food, "image">;
  category: Category;
  className?: string;
}) {
  const Icon = categoryIcons[category];
  return (
    <span
      className={`food-image ${className} food-image-${category}`}
      aria-hidden="true"
    >
      <Icon size={30} />
      {food?.image && (
        <img
          src={food.image}
          alt=""
          loading="lazy"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      )}
    </span>
  );
}

function MealMenu({ meal, actions }: { meal: Meal; actions: MealActions }) {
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
    <details
      className="meal-menu tomato-card-menu"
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
  );
}

export function TomatoPlanner(props: TomatoPlannerProps) {
  const {
    path,
    today,
    date,
    view,
    meals,
    foods = [],
    kitchen,
    theme,
    suggestions,
    actions,
    onNavigate,
    onDate,
    onAdd,
    onSuggestToday,
    onPlanWeek,
    onSwap,
    onKeepSuggestion,
    onSwapSuggestion,
    onError,
    notices,
    children,
  } = props;
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(path);
  const category = (Object.keys(categoryPaths) as Category[]).find(
    (key) => categoryPaths[key] === path,
  );
  const isToday = path === "/";
  const isWeek = path === "/planner" && view === "week";
  const isFoods = path === "/meals";
  const title = isToday
    ? date === today
      ? "Today"
      : formatDate(date, { weekday: "long" })
    : isWeek
      ? "This Week"
      : isFoods
        ? "My Kitchen"
        : path === "/settings"
          ? "Settings"
          : category
            ? tomatoCategoryLabels[category]
            : path === "/planner"
              ? "Planner"
              : "Page not found";
  const days = weekDates(date);
  const dayMeals = meals.filter((meal) => meal.date === date);
  const plannedCategories = CATEGORIES.filter(
    (key) => key !== "snack" && dayMeals.some((meal) => meal.category === key),
  ).length;
  const daySuggestions = suggestions[date] ?? {};
  const hasSuggestions = Object.keys(daySuggestions).length > 0;
  const availableIds = new Set(
    kitchen.inventory
      .filter((item) => item.available)
      .map((item) => item.ingredientId),
  );
  useEffect(() => {
    document.title = `${title} — On My Plate`;
    if (previousPath.current !== path) {
      main.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
      previousPath.current = path;
    }
  }, [path, title]);
  function follow(
    event: MouseEvent<HTMLAnchorElement>,
    target: Path,
    selectedDate?: string,
    selectedView?: PlannerView,
  ) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    onNavigate(target, selectedDate, selectedView);
  }
  function shift(amount: number) {
    try {
      onDate(addDays(date, amount));
    } catch {
      onError("You have reached the edge of the calendar.");
    }
  }
  function foodFor(meal: Meal) {
    return foods.find(
      (food) =>
        food.category === meal.category &&
        food.name.trim().toLocaleLowerCase() ===
          meal.name.trim().toLocaleLowerCase(),
    );
  }
  function statusForSavedMeal(meal: Meal) {
    const recipe = RECIPES.find(
      (item) =>
        item.categories.includes(meal.category) &&
        normaliseIngredientName(item.name) ===
          normaliseIngredientName(meal.name),
    );
    return recipe ? matchRecipe(recipe, availableIds) : undefined;
  }
  function todaySection(chosen: Category) {
    const Icon = categoryIcons[chosen];
    const saved = dayMeals.filter((meal) => meal.category === chosen);
    const proposed = daySuggestions[chosen];
    return (
      <section
        className="today-meal"
        key={chosen}
        aria-label={tomatoCategoryLabels[chosen]}
      >
        <div className="meal-section-heading">
          <h3>
            <Icon size={16} />
            {tomatoCategoryLabels[chosen]}
          </h3>
          <span className={saved.length ? "meal-state is-kept" : "meal-state"}>
            {saved.length ? (
              <>
                <Check size={12} />
                On your plate
              </>
            ) : proposed ? (
              "Suggested for you"
            ) : (
              "A little room for something good"
            )}
          </span>
        </div>
        {saved.map((meal) => (
          <div
            className="today-meal-card meal-card-kept tomato-saved-card"
            key={meal.id}
          >
            <div className="meal-card-content">
              <TomatoFoodImage food={foodFor(meal)} category={chosen} />
              <button
                className="meal-copy tomato-meal-edit"
                aria-label={`Edit ${meal.name}`}
                onClick={() => actions.onEdit(meal)}
              >
                <h4>{meal.name}</h4>
                <p>
                  {meal.note ||
                    foodFor(meal)?.detail ||
                    "Something to look forward to."}
                </p>
                {statusForSavedMeal(meal) && (
                  <RecipeStatus match={statusForSavedMeal(meal)!} compact />
                )}
              </button>
              <MealMenu meal={meal} actions={actions} />
            </div>
            <div className="meal-card-actions">
              <button
                onClick={() => onSwap(meal)}
                aria-label={`Swap ${meal.name}`}
              >
                <ArrowRightLeft size={16} />
                Swap
              </button>
              <span className="tomato-kept">
                <CheckCheck size={17} />
                Kept
              </span>
            </div>
          </div>
        ))}
        {!saved.length &&
          (proposed ? (
            <div className="today-meal-card">
              <div className="meal-card-content">
                <TomatoFoodImage food={proposed.recipe} category={chosen} />
                <div className="meal-copy">
                  <h4>{proposed.recipe.name}</h4>
                  <p>{proposed.recipe.description}</p>
                  <RecipeStatus match={proposed} />
                </div>
              </div>
              <div className="meal-card-actions">
                <button
                  onClick={() => onSwapSuggestion(chosen, date)}
                  aria-label={`Swap ${chosen} suggestion`}
                >
                  <ArrowRightLeft size={16} />
                  Swap
                </button>
                <button
                  onClick={() => onKeepSuggestion(chosen, date)}
                  aria-label={`Keep ${chosen} suggestion`}
                  disabled={!proposed.canPrepare}
                >
                  <Check size={17} />
                  Keep
                </button>
              </div>
            </div>
          ) : (
            <button
              className="tomato-today-empty"
              onClick={() => onAdd(chosen, date)}
              aria-label={`Add ${chosen === "snack" ? "a snack" : chosen}`}
            >
              <span className={`tomato-empty-category category-${chosen}`}>
                <Icon size={23} />
              </span>
              <span>
                <strong>Nothing planned yet</strong>
                <small>Add something you love.</small>
              </span>
              <Plus size={21} />
            </button>
          ))}
        {!!saved.length && (
          <button
            className="tomato-add-another"
            onClick={() => onAdd(chosen, date)}
          >
            <Plus size={14} />
            Add another {chosen === "snack" ? "snack" : chosen}
          </button>
        )}
      </section>
    );
  }
  const tabs = [
    { path: "/" as Path, label: "Today", Icon: Sun, active: isToday },
    {
      path: "/planner" as Path,
      label: "Week",
      Icon: CalendarDays,
      active: path === "/planner",
    },
    {
      path: "/meals" as Path,
      label: "My Kitchen",
      Icon: ShoppingBasket,
      active: isFoods || !!category,
    },
  ];
  return (
    <div className="tomato-root" data-theme={theme}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <div className="preview-stage">
        <header className="preview-topbar">
          {category || path === "/settings" ? (
            <a
              className="tomato-back"
              href={category ? "/meals" : "/"}
              onClick={(event) =>
                follow(
                  event,
                  category ? "/meals" : "/",
                  category ? undefined : today,
                )
              }
            >
              <ChevronLeft size={21} />
              {category ? "My Kitchen" : "Today"}
            </a>
          ) : (
            <a
              className="preview-wordmark"
              href="/"
              aria-label="On My Plate home"
              onClick={(event) => follow(event, "/", today)}
            >
              <span className="preview-logo">
                <Utensils size={16} />
              </span>
              on my plate<span className="wordmark-dot">.</span>
            </a>
          )}
          <button
            className="circle-control settings-control"
            aria-label="Open settings"
            onClick={() => onNavigate("/settings")}
          >
            <Settings2 size={21} />
          </button>
        </header>
        <main
          className="preview-main"
          id="main-content"
          ref={main}
          tabIndex={-1}
        >
          <header className="preview-page-heading">
            <p className="eyebrow">
              {isToday
                ? formatDate(date, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })
                : isWeek
                  ? formatDate(date, { month: "long", year: "numeric" })
                  : isFoods
                    ? "GOOD THINGS AT HOME"
                    : category
                      ? "YOUR PERSONAL MEALS"
                      : "MAKE YOURSELF AT HOME"}
            </p>
            <div className="tomato-heading-row">
              <h1>
                {title}
                <span>.</span>
              </h1>
              {(isToday || path === "/planner" || category) && (
                <button
                  className="tomato-add-meal circle-control"
                  aria-label={category ? `Add ${category}` : "Add meal"}
                  onClick={() => onAdd(category, date)}
                >
                  <Plus size={24} />
                </button>
              )}
            </div>
            <p className="heading-support">
              {isToday
                ? "Good food. One less thing to think about."
                : isWeek
                  ? "A little plan. A much easier week."
                  : isFoods
                    ? "What you have. What you can make."
                    : category
                      ? "The meals you’ve planned, ready to enjoy again."
                      : path === "/settings"
                        ? "A little space that feels like you."
                        : "A little less wondering what to eat."}
            </p>
          </header>
          {notices}
          {isToday ? (
            <div className="preview-screen">
              {!kitchen.inventory.some((item) => item.available) && (
                <button
                  className="kitchen-today-prompt"
                  onClick={() => onNavigate("/meals")}
                >
                  <ShoppingBasket size={20} />
                  <span>
                    <strong>Start with what’s at home</strong>
                    <small>
                      Add your ingredients to find meals you can make.
                    </small>
                  </span>
                  <ChevronRight size={18} />
                </button>
              )}
              {kitchen.inventory.some((item) => item.available) &&
                !hasSuggestions && (
                  <button
                    className="kitchen-today-prompt"
                    onClick={() => onNavigate("/meals")}
                  >
                    <ShoppingBasket size={20} />
                    <span>
                      <strong>No matching meals yet</strong>
                      <small>
                        Add a few more ingredients to find a starting point.
                      </small>
                    </span>
                    <ChevronRight size={18} />
                  </button>
                )}
              <div className="tomato-day-controls">
                <button
                  className="circle-control"
                  aria-label="Previous day"
                  onClick={() => shift(-1)}
                >
                  <ChevronLeft size={19} />
                </button>
                <label className="tomato-date-input">
                  <CalendarDays size={16} />
                  <span>Choose a date</span>
                  <input
                    type="date"
                    aria-label="Choose a date"
                    min="0001-01-01"
                    max="9999-12-31"
                    value={date}
                    onChange={(event) => {
                      if (isDateKey(event.target.value))
                        onDate(event.target.value);
                    }}
                  />
                </label>
                {date !== today && (
                  <button
                    className="tomato-date-today"
                    onClick={() => onDate(today)}
                  >
                    Today
                  </button>
                )}
                <button
                  className="circle-control"
                  aria-label="Next day"
                  onClick={() => shift(1)}
                >
                  <ChevronRight size={19} />
                </button>
              </div>
              <div className="section-heading">
                <h2>On your plate</h2>
                <span className="daily-progress">
                  <span className="progress-dots" aria-hidden="true">
                    {[0, 1, 2].map((index) => (
                      <i
                        key={index}
                        className={index < plannedCategories ? "filled" : ""}
                      />
                    ))}
                  </span>
                  {plannedCategories} of 3 planned
                </span>
              </div>
              <div className="today-meals">
                {CATEGORIES.filter(
                  (chosen) =>
                    chosen !== "snack" ||
                    dayMeals.some((meal) => meal.category === "snack") ||
                    daySuggestions.snack,
                ).map(todaySection)}
              </div>
              {!dayMeals.some((meal) => meal.category === "snack") &&
                !daySuggestions.snack && (
                  <button
                    className="tomato-add-snack"
                    onClick={() => onAdd("snack", date)}
                  >
                    <Cookie size={16} />
                    Add a snack
                    <Plus size={16} />
                  </button>
                )}
              <button
                className="preview-primary suggest-button"
                onClick={onSuggestToday}
              >
                <Shuffle size={20} />
                <span>
                  {hasSuggestions
                    ? "Try a few other ideas"
                    : "Suggest for today"}
                </span>
                <ArrowRight size={19} />
              </button>
              <p className="action-footnote">
                Based on your kitchen. Missing essentials are always shown.
              </p>
            </div>
          ) : isWeek ? (
            <div className="preview-screen week-screen">
              <div className="week-range">
                <button
                  className="circle-control"
                  aria-label="Previous week"
                  onClick={() => shift(-7)}
                >
                  <ChevronLeft size={21} />
                </button>
                <strong>
                  {formatDate(days[0], { month: "short", day: "numeric" })}
                  <span> — </span>
                  {formatDate(days[days.length - 1], {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </strong>
                <button
                  className="circle-control"
                  aria-label="Next week"
                  onClick={() => shift(7)}
                >
                  <ChevronRight size={21} />
                </button>
              </div>
              <div className="week-date-strip" aria-label="Choose a day">
                {days.map((day) => (
                  <button
                    key={day}
                    className={date === day ? "selected" : ""}
                    aria-pressed={date === day}
                    aria-label={formatDate(day, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                    onClick={() => {
                      onDate(day);
                      document
                        .getElementById(`plan-day-${day}`)
                        ?.scrollIntoView({
                          behavior: window.matchMedia(
                            "(prefers-reduced-motion: reduce)",
                          ).matches
                            ? "instant"
                            : "smooth",
                          block: "start",
                        });
                    }}
                  >
                    <span>{formatDate(day, { weekday: "narrow" })}</span>
                    <strong>{formatDate(day, { day: "numeric" })}</strong>
                    <i
                      className={
                        meals.some((meal) => meal.date === day) ||
                        Object.keys(suggestions[day] ?? {}).length
                          ? "has-plan"
                          : ""
                      }
                    />
                  </button>
                ))}
              </div>
              <button
                className="preview-primary plan-week-button"
                onClick={onPlanWeek}
              >
                <CalendarDays size={20} />
                <span>Plan my week</span>
                <ArrowRight size={19} />
              </button>
              <p className="action-footnote">
                Seven days from the same kitchen. Your saved meals stay.
              </p>
              <div className="week-day-list">
                {days.map((day) => {
                  const planned = meals
                    .filter((meal) => meal.date === day)
                    .sort(
                      (a, b) =>
                        CATEGORIES.indexOf(a.category) -
                        CATEGORIES.indexOf(b.category),
                    );
                  const proposed = CATEGORIES.flatMap((chosen) => {
                    const match = suggestions[day]?.[chosen];
                    return match &&
                      !planned.some((meal) => meal.category === chosen)
                      ? [{ category: chosen, match }]
                      : [];
                  });
                  return (
                    <section
                      className={`week-day ${date === day ? "selected-day" : ""}`}
                      id={`plan-day-${day}`}
                      key={day}
                      aria-label={formatDate(day, {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    >
                      <div className="week-day-heading">
                        <h2>
                          {formatDate(day, { weekday: "long" })}
                          <span>
                            {formatDate(day, {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                        </h2>
                        {day === today ? (
                          <span className="today-badge">Today</span>
                        ) : (
                          <button
                            className="tomato-day-add circle-control"
                            aria-label={`Add meal on ${day}`}
                            onClick={() => onAdd(undefined, day)}
                          >
                            <Plus size={17} />
                          </button>
                        )}
                      </div>
                      {planned.length || proposed.length ? (
                        <div className="week-day-card">
                          {planned.map((meal) => {
                            const Icon = categoryIcons[meal.category];
                            return (
                              <div className="week-meal-row" key={meal.id}>
                                <span
                                  className={`week-category-icon category-${meal.category}`}
                                >
                                  <Icon size={18} />
                                </span>
                                <button
                                  className="tomato-week-meal-edit"
                                  aria-label={`Edit ${meal.name}`}
                                  onClick={() => actions.onEdit(meal)}
                                >
                                  <span className="week-meal-category">
                                    {tomatoCategoryLabels[meal.category]}
                                  </span>
                                  <h3>{meal.name}</h3>
                                  {statusForSavedMeal(meal) && (
                                    <RecipeStatus
                                      match={statusForSavedMeal(meal)!}
                                      compact
                                    />
                                  )}
                                </button>
                                <button
                                  className="week-swap"
                                  aria-label={`Swap ${meal.name} on ${day}`}
                                  onClick={() => onSwap(meal)}
                                >
                                  <ArrowRightLeft size={17} />
                                </button>
                                <MealMenu meal={meal} actions={actions} />
                              </div>
                            );
                          })}
                          {proposed.map(({ category: chosen, match }) => {
                            const Icon = categoryIcons[chosen];
                            return (
                              <div
                                className="week-meal-row kitchen-week-proposal"
                                key={`suggestion-${chosen}`}
                              >
                                <span
                                  className={`week-category-icon category-${chosen}`}
                                >
                                  <Icon size={18} />
                                </span>
                                <div className="kitchen-week-copy">
                                  <span className="week-meal-category">
                                    {tomatoCategoryLabels[chosen]} · Suggested
                                  </span>
                                  <h3>{match.recipe.name}</h3>
                                  <RecipeStatus match={match} compact />
                                </div>
                                <button
                                  className="week-swap"
                                  aria-label={`Swap ${chosen} suggestion on ${day}`}
                                  onClick={() => onSwapSuggestion(chosen, day)}
                                >
                                  <ArrowRightLeft size={17} />
                                </button>
                                <button
                                  className="kitchen-week-keep"
                                  aria-label={`Keep ${chosen} suggestion on ${day}`}
                                  disabled={!match.canPrepare}
                                  onClick={() => onKeepSuggestion(chosen, day)}
                                >
                                  <Check size={19} />
                                </button>
                              </div>
                            );
                          })}
                          <button
                            className="tomato-week-add"
                            onClick={() => onAdd(undefined, day)}
                          >
                            <Plus size={15} />
                            Add a meal
                          </button>
                        </div>
                      ) : (
                        <div className="tomato-week-empty">
                          <span>
                            <Utensils size={19} />
                          </span>
                          <div>
                            <strong>A little room for possibility</strong>
                            <p>Let’s put something good here.</p>
                          </div>
                          <button
                            className="circle-control"
                            aria-label={`Add meal on ${day}`}
                            onClick={() => onAdd(undefined, day)}
                          >
                            <Plus size={20} />
                          </button>
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            </div>
          ) : isFoods ? (
            <KitchenScreen {...kitchen} />
          ) : (
            <div className="tomato-legacy-content">{children}</div>
          )}
          <footer className="preview-page-footer">
            <span className="footer-plate" aria-hidden="true" />A little less
            wondering what to eat.
          </footer>
        </main>
        <nav className="preview-tabs" aria-label="Main navigation">
          {tabs.map(({ path: target, label, Icon, active }) => (
            <a
              key={target}
              href={target === "/planner" ? "/planner?view=week" : target}
              className={active ? "active" : ""}
              aria-current={active ? "page" : undefined}
              onClick={(event) =>
                follow(
                  event,
                  target,
                  target === "/" ? today : undefined,
                  target === "/planner" ? "week" : undefined,
                )
              }
            >
              <span className="preview-tab-icon">
                <Icon size={22} strokeWidth={active ? 2.3 : 1.8} />
              </span>
              <span>{label}</span>
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}
