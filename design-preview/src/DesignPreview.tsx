import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cookie,
  Heart,
  Moon,
  Plus,
  Settings2,
  Shuffle,
  Sun,
  Utensils,
  X,
} from "lucide-react";
import { FoodsScreen } from "./FoodsScreen";
import { PreviewSheet } from "./PreviewSheet";
import {
  categoryLabels,
  dateKey,
  formatDate,
  initialFavourites,
  initialFoods,
  mainCategories,
  mondayOf,
  shiftDay,
} from "./model";
import type { Food, FoodCategory, MainCategory } from "./model";

type Page = "today" | "week" | "foods";
type Choice = { foodId: string; kept: boolean };
type DayPlan = Record<MainCategory, Choice>;
type Sheet =
  | { type: "swap"; category: MainCategory; day: string }
  | { type: "settings" }
  | { type: "custom" };
const icons = { breakfast: Coffee, lunch: Sun, dinner: Moon, snacks: Cookie };
const tabs = [
  { id: "today" as const, label: "Today", Icon: Sun },
  { id: "week" as const, label: "Week", Icon: CalendarDays },
  { id: "foods" as const, label: "My Foods", Icon: Heart },
];
const getPage = (): Page =>
  ["today", "week", "foods"].includes(location.hash.slice(1))
    ? (location.hash.slice(1) as Page)
    : "today";

function FoodImage({
  food,
  className = "",
}: {
  food: Food;
  className?: string;
}) {
  const Icon = icons[food.category];
  return (
    <span className={`food-image ${className} food-image-${food.category}`}>
      <Icon size={30} aria-hidden="true" />
      {food.image && (
        <img
          src={food.image}
          alt=""
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}
    </span>
  );
}

export function DesignPreview() {
  const [page, setPage] = useState<Page>(getPage);
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    new URLSearchParams(location.search).get("theme") === "dark"
      ? "dark"
      : "light",
  );
  const [today] = useState(() => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    return date;
  });
  const [foods, setFoods] = useState(initialFoods);
  const [favourites, setFavourites] = useState(
    () => new Set(initialFavourites),
  );
  const initialPlan: DayPlan = {
    breakfast: { foodId: "avocado-toast", kept: true },
    lunch: { foodId: "jollof", kept: false },
    dinner: { foodId: "pasta", kept: false },
  };
  const [plans, setPlans] = useState<Record<string, DayPlan>>(() => {
    const start = mondayOf(today);
    const samples = Object.fromEntries(
      Array.from({ length: 7 }, (_, i) => [
        dateKey(shiftDay(start, i)),
        {
          breakfast: {
            foodId: i % 2 ? "berry-oats" : "avocado-toast",
            kept: false,
          },
          lunch: { foodId: i % 2 ? "grain-bowl" : "jollof", kept: false },
          dinner: { foodId: i % 2 ? "salmon" : "pasta", kept: false },
        },
      ]),
    );
    return { ...samples, [dateKey(today)]: initialPlan };
  });
  const [weekStart, setWeekStart] = useState(() => mondayOf(today));
  const [selectedDay, setSelectedDay] = useState(() => dateKey(today));
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [swapChoice, setSwapChoice] = useState("");
  const [message, setMessage] = useState("");
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] =
    useState<FoodCategory>("breakfast");
  const [customDiscard, setCustomDiscard] = useState(false);
  const [round, setRound] = useState(0);
  const headings = { today: "Today", week: "This Week", foods: "My Foods" };
  const contentRef = useRef<HTMLElement>(null);
  const scrolls = useRef<Record<Page, number>>({ today: 0, week: 0, foods: 0 });
  const currentPage = useRef(page);
  useEffect(() => {
    const changed = () => {
      scrolls.current[currentPage.current] = window.scrollY;
      setPage(getPage());
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  useEffect(() => {
    document.title = `${headings[page]} — On My Plate Design Preview`;
    if (currentPage.current !== page) {
      window.scrollTo({ top: scrolls.current[page], behavior: "instant" });
      contentRef.current?.focus({ preventScroll: true });
      currentPage.current = page;
    }
  }, [page]);
  useEffect(() => {
    document.documentElement.style.colorScheme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#000000" : "#F2F2F7");
  }, [theme]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 3400);
    return () => clearTimeout(timer);
  }, [message]);
  function getFood(id: string) {
    return foods.find((food) => food.id === id)!;
  }
  function candidate(category: MainCategory, offset: number) {
    const all = foods.filter((food) => food.category === category);
    const selected = all.filter((food) => favourites.has(food.id));
    const pool = selected.length ? selected : all;
    return pool[offset % pool.length];
  }
  function suggestedPlan(offset: number): DayPlan {
    return Object.fromEntries(
      mainCategories.map((category, index) => [
        category,
        { foodId: candidate(category, offset + index).id, kept: false },
      ]),
    ) as DayPlan;
  }
  function suggestToday() {
    setRound(round + 1);
    setPlans((old) => {
      const key = dateKey(today);
      const next = suggestedPlan(round + 1);
      for (const category of mainCategories)
        if (old[key][category].kept) next[category] = old[key][category];
      return { ...old, [key]: next };
    });
    setMessage("A fresh little plan for today. Keep what sounds good.");
  }
  function toggleKeep(day: string, category: MainCategory) {
    const choice = plans[day][category];
    setPlans((old) => ({
      ...old,
      [day]: { ...old[day], [category]: { ...choice, kept: !choice.kept } },
    }));
    setMessage(
      choice.kept
        ? "Back to an idea. You can choose something else."
        : `${categoryLabels[category]} is on your plate.`,
    );
  }
  function openSwap(day: string, category: MainCategory) {
    setSwapChoice(plans[day][category].foodId);
    setSheet({ type: "swap", day, category });
  }
  function applySwap() {
    if (sheet?.type !== "swap") return;
    setPlans((old) => ({
      ...old,
      [sheet.day]: {
        ...old[sheet.day],
        [sheet.category]: { foodId: swapChoice, kept: false },
      },
    }));
    setSheet(null);
    setMessage("A little change of plan. Looking good.");
  }
  function planWeek() {
    setRound(round + 1);
    setPlans((old) => {
      const next = { ...old };
      for (let i = 0; i < 7; i++) {
        const key = dateKey(shiftDay(weekStart, i));
        const suggestion = suggestedPlan(round + i);
        for (const category of mainCategories)
          if (old[key]?.[category]?.kept)
            suggestion[category] = old[key][category];
        next[key] = suggestion;
      }
      return next;
    });
    setMessage("Your week, a little easier. Swap anything you fancy.");
  }
  function closeSheet() {
    if (sheet?.type === "custom" && customName.trim()) {
      setCustomDiscard(true);
      return;
    }
    setSheet(null);
    setCustomDiscard(false);
  }
  function addCustom(event: FormEvent) {
    event.preventDefault();
    if (!customName.trim()) return;
    const food: Food = {
      id: `custom-${Date.now()}`,
      name: customName.trim(),
      detail: "A favourite of yours",
      category: customCategory,
    };
    setFoods((old) => [...old, food]);
    setFavourites((old) => new Set([...old, food.id]));
    setCustomName("");
    setSheet(null);
    setMessage(`${food.name} added to your favourites.`);
  }
  const todaysPlan = plans[dateKey(today)];
  const kept = mainCategories.filter(
    (category) => todaysPlan[category].kept,
  ).length;
  const weekDays = Array.from({ length: 7 }, (_, i) => shiftDay(weekStart, i));
  return (
    <div className="preview-root" data-theme={theme}>
      <div className="preview-stage">
        <header className="preview-topbar">
          <a
            className="preview-wordmark"
            href="#today"
            aria-label="On My Plate Today"
          >
            <span className="preview-logo">
              <Utensils size={16} />
            </span>
            on my plate<span className="wordmark-dot">.</span>
          </a>
          <button
            className="circle-control settings-control"
            aria-label="Open appearance settings"
            onClick={() => setSheet({ type: "settings" })}
          >
            <Settings2 size={21} />
          </button>
        </header>
        <main className="preview-main" ref={contentRef} tabIndex={-1}>
          <header className="preview-page-heading">
            <p className="eyebrow">
              {page === "today"
                ? formatDate(today, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })
                : page === "week"
                  ? `${formatDate(weekStart, { month: "long" })} ${weekStart.getFullYear()}`
                  : "GOOD THINGS, HAND-PICKED"}
            </p>
            <h1>
              {headings[page]}
              <span>.</span>
            </h1>
            <p className="heading-support">
              {page === "today"
                ? "Good food. One less thing to think about."
                : page === "week"
                  ? "A little plan. A much easier week."
                  : "Your favourites. Always an option."}
            </p>
          </header>
          <div className="preview-screen" hidden={page !== "today"}>
            <div className="section-heading">
              <h2>On your plate</h2>
              <span className="daily-progress">
                <span className="progress-dots" aria-hidden="true">
                  {mainCategories.map((_, i) => (
                    <i key={i} className={i < kept ? "filled" : ""} />
                  ))}
                </span>
                {kept} of 3 kept
              </span>
            </div>
            <div className="today-meals">
              {mainCategories.map((category) => {
                const Icon = icons[category];
                const choice = todaysPlan[category];
                const food = getFood(choice.foodId);
                return (
                  <section
                    className="today-meal"
                    key={category}
                    aria-label={categoryLabels[category]}
                  >
                    <div className="meal-section-heading">
                      <h3>
                        <Icon size={16} />
                        {categoryLabels[category]}
                      </h3>
                      <span
                        className={
                          choice.kept ? "meal-state is-kept" : "meal-state"
                        }
                      >
                        {choice.kept ? (
                          <>
                            <Check size={12} />
                            On your plate
                          </>
                        ) : (
                          "Suggested for you"
                        )}
                      </span>
                    </div>
                    <div
                      className={`today-meal-card ${choice.kept ? "meal-card-kept" : ""}`}
                    >
                      <div className="meal-card-content">
                        <FoodImage food={food} />
                        <div className="meal-copy">
                          <h4>{food.name}</h4>
                          <p>{food.detail}</p>
                        </div>
                      </div>
                      <div className="meal-card-actions">
                        <button
                          onClick={() => openSwap(dateKey(today), category)}
                          aria-label={`Swap ${category}`}
                        >
                          <ArrowRightLeft size={16} />
                          Swap
                        </button>
                        <button
                          className={choice.kept ? "kept-button" : ""}
                          onClick={() => toggleKeep(dateKey(today), category)}
                          aria-label={`${choice.kept ? "Unkeep" : "Keep"} ${category}`}
                          aria-pressed={choice.kept}
                        >
                          {choice.kept ? (
                            <CheckCheck size={17} />
                          ) : (
                            <Check size={17} />
                          )}
                          {choice.kept ? "Kept" : "Keep"}
                        </button>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
            <button
              className="preview-primary suggest-button"
              onClick={suggestToday}
              disabled={kept === 3}
            >
              {kept === 3 ? <CheckCheck size={20} /> : <Shuffle size={20} />}
              <span>
                {kept === 3 ? "You’re all set for today" : "Suggest for today"}
              </span>
              {kept !== 3 && <ArrowRight size={19} />}
            </button>
            <p className="action-footnote">
              A few ideas from your favourites. Always your choice.
            </p>
          </div>
          <div className="preview-screen week-screen" hidden={page !== "week"}>
            <div className="week-range">
              <button
                className="circle-control"
                aria-label="Previous week"
                onClick={() => {
                  const next = shiftDay(weekStart, -7);
                  setWeekStart(next);
                  setSelectedDay(dateKey(next));
                }}
              >
                <ChevronLeft size={21} />
              </button>
              <strong>
                {formatDate(weekStart, { month: "short", day: "numeric" })}
                <span> — </span>
                {formatDate(shiftDay(weekStart, 6), {
                  month: "short",
                  day: "numeric",
                })}
              </strong>
              <button
                className="circle-control"
                aria-label="Next week"
                onClick={() => {
                  const next = shiftDay(weekStart, 7);
                  setWeekStart(next);
                  setSelectedDay(dateKey(next));
                }}
              >
                <ChevronRight size={21} />
              </button>
            </div>
            <div className="week-date-strip" aria-label="Choose a day">
              {weekDays.map((day) => {
                const key = dateKey(day);
                return (
                  <button
                    key={key}
                    className={selectedDay === key ? "selected" : ""}
                    aria-pressed={selectedDay === key}
                    aria-label={formatDate(day, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                    onClick={() => {
                      setSelectedDay(key);
                      document
                        .getElementById(`preview-day-${key}`)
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
                    <strong>{day.getDate()}</strong>
                    <i className={plans[key] ? "has-plan" : ""} />
                  </button>
                );
              })}
            </div>
            <button
              className="preview-primary plan-week-button"
              onClick={planWeek}
            >
              <CalendarDays size={20} />
              <span>Plan my week</span>
              <ArrowRight size={19} />
            </button>
            <p className="action-footnote">
              Keep your favourites. Leave the rest to a little inspiration.
            </p>
            <div className="week-day-list">
              {weekDays.map((day) => {
                const key = dateKey(day);
                const plan = plans[key];
                const isToday = key === dateKey(today);
                return (
                  <section
                    className={`week-day ${selectedDay === key ? "selected-day" : ""}`}
                    key={key}
                    id={`preview-day-${key}`}
                    aria-label={formatDate(day, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                  >
                    <div className="week-day-heading">
                      <h2>
                        {formatDate(day, { weekday: "long" })}
                        <span>
                          {formatDate(day, { month: "short", day: "numeric" })}
                        </span>
                      </h2>
                      {isToday && <span className="today-badge">Today</span>}
                    </div>
                    {plan ? (
                      <div className="week-day-card">
                        {mainCategories.map((category) => {
                          const food = getFood(plan[category].foodId);
                          const Icon = icons[category];
                          return (
                            <div className="week-meal-row" key={category}>
                              <span
                                className={`week-category-icon category-${category}`}
                              >
                                <Icon size={18} />
                              </span>
                              <div>
                                <span className="week-meal-category">
                                  {categoryLabels[category]}
                                </span>
                                <h3>{food.name}</h3>
                              </div>
                              <button
                                className="week-swap"
                                aria-label={`Swap ${category} on ${formatDate(day, { weekday: "long" })}`}
                                onClick={() => openSwap(key, category)}
                              >
                                <ArrowRightLeft size={17} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="week-empty">
                        <span>
                          <Utensils size={19} />
                        </span>
                        <div>
                          <strong>A little room for possibility</strong>
                          <p>Let’s put something good here.</p>
                        </div>
                        <button
                          className="circle-control"
                          aria-label={`Suggest meals for ${formatDate(day, { weekday: "long" })}`}
                          onClick={() => {
                            setPlans((old) => ({
                              ...old,
                              [key]: suggestedPlan(round),
                            }));
                            setMessage("A little inspiration for your day.");
                          }}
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
          <div className="preview-screen" hidden={page !== "foods"}>
            <FoodsScreen
              foods={foods}
              selected={favourites}
              onToggle={(id) =>
                setFavourites((old) => {
                  const next = new Set(old);
                  if (next.has(id)) next.delete(id);
                  else next.add(id);
                  return next;
                })
              }
              onAddCustom={() => {
                setCustomName("");
                setCustomCategory("breakfast");
                setCustomDiscard(false);
                setSheet({ type: "custom" });
              }}
            />
          </div>
          <footer className="preview-page-footer">
            <span className="footer-plate" aria-hidden="true" />A little less
            wondering what to eat.
            <small>Design preview · Sample meals · Nothing is saved</small>
          </footer>
        </main>
        <nav className="preview-tabs" aria-label="Main navigation">
          {tabs.map(({ id, label, Icon }) => (
            <a
              href={`#${id}`}
              key={id}
              className={page === id ? "active" : ""}
              aria-current={page === id ? "page" : undefined}
            >
              <span className="preview-tab-icon">
                <Icon size={22} strokeWidth={page === id ? 2.3 : 1.8} />
              </span>
              <span>{label}</span>
            </a>
          ))}
        </nav>
        {message && (
          <div className="preview-toast" role="status">
            <span>
              <Check size={15} />
            </span>
            <p>{message}</p>
            <button aria-label="Dismiss message" onClick={() => setMessage("")}>
              <X size={17} />
            </button>
          </div>
        )}
        {sheet?.type === "swap" && (
          <PreviewSheet
            title={`A little switch for ${sheet.category}`}
            subtitle="What sounds good instead?"
            onClose={closeSheet}
          >
            <div
              className="swap-options"
              role="radiogroup"
              aria-label={`${categoryLabels[sheet.category]} choices`}
            >
              {foods
                .filter((food) => food.category === sheet.category)
                .map((food) => (
                  <label
                    className={`swap-option ${swapChoice === food.id ? "selected" : ""}`}
                    key={food.id}
                  >
                    <input
                      type="radio"
                      name="swap-food"
                      value={food.id}
                      checked={swapChoice === food.id}
                      onChange={() => setSwapChoice(food.id)}
                    />
                    <FoodImage food={food} />
                    <span className="swap-option-copy">
                      <strong>{food.name}</strong>
                      <span>{food.detail}</span>
                    </span>
                    <span className="selection-circle" aria-hidden="true">
                      {swapChoice === food.id && <Check size={13} />}
                    </span>
                  </label>
                ))}
            </div>
            <button
              className="preview-primary sheet-confirm"
              onClick={applySwap}
            >
              <Check size={19} />
              This sounds good
            </button>
            <button className="sheet-cancel-action" onClick={closeSheet}>
              Keep my current meal
            </button>
          </PreviewSheet>
        )}
        {sheet?.type === "settings" && (
          <PreviewSheet
            title="Make yourself at home"
            subtitle="A little change of scenery."
            onClose={closeSheet}
          >
            <div
              className="appearance-options"
              role="group"
              aria-label="Appearance"
            >
              {(["light", "dark"] as const).map((mode) => (
                <button
                  key={mode}
                  className={theme === mode ? "selected" : ""}
                  aria-pressed={theme === mode}
                  onClick={() => setTheme(mode)}
                >
                  <span
                    className={`appearance-mini appearance-mini-${mode}`}
                    aria-hidden="true"
                  >
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>
                    {mode === "light" ? <Sun size={17} /> : <Moon size={17} />}{" "}
                    {mode === "light" ? "Light" : "Dark"}
                  </span>
                  <span className="selection-circle" aria-hidden="true">
                    {theme === mode && <Check size={13} />}
                  </span>
                </button>
              ))}
            </div>
            <p className="preview-settings-note">
              This is a design preview. Meals, favourites, and appearance
              changes stay here and reset when you reload. Your real meal plan
              is untouched.
            </p>
            <button className="preview-primary" onClick={() => setSheet(null)}>
              Lovely, let’s go
            </button>
          </PreviewSheet>
        )}
        {sheet?.type === "custom" && (
          <PreviewSheet
            title={customDiscard ? "Keep your new food?" : "Something you love"}
            subtitle={
              customDiscard
                ? "Your food hasn’t been added yet."
                : "Add a favourite of your own."
            }
            onClose={closeSheet}
          >
            {customDiscard ? (
              <div className="custom-discard">
                <button
                  autoFocus
                  className="preview-primary"
                  onClick={() => setCustomDiscard(false)}
                >
                  <ArrowLeft size={18} />
                  Keep editing
                </button>
                <button
                  className="sheet-cancel-action destructive"
                  onClick={() => {
                    setCustomName("");
                    setCustomDiscard(false);
                    setSheet(null);
                  }}
                >
                  Discard changes
                </button>
              </div>
            ) : (
              <form className="custom-food-form" onSubmit={addCustom}>
                <label htmlFor="custom-food-name">
                  Food name
                  <input
                    id="custom-food-name"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="What do you love to eat?"
                    maxLength={80}
                    required
                    autoComplete="off"
                    enterKeyHint="done"
                  />
                </label>
                <fieldset>
                  <legend>Feels right for</legend>
                  <div className="custom-categories">
                    {(["breakfast", "lunch", "dinner", "snacks"] as const).map(
                      (category) => {
                        const Icon = icons[category];
                        return (
                          <label
                            className={
                              customCategory === category ? "selected" : ""
                            }
                            key={category}
                          >
                            <input
                              type="radio"
                              name="custom-category"
                              value={category}
                              checked={customCategory === category}
                              onChange={() => setCustomCategory(category)}
                            />
                            <Icon size={19} />
                            <span>{categoryLabels[category]}</span>
                          </label>
                        );
                      },
                    )}
                  </div>
                </fieldset>
                <button className="preview-primary" type="submit">
                  <Plus size={20} />
                  Add to My Foods
                </button>
                <p className="action-footnote">
                  Just for this preview. A little taste of what’s possible.
                </p>
              </form>
            )}
          </PreviewSheet>
        )}
      </div>
      <aside className="preview-desktop-note">
        <span className="preview-desktop-mark">
          <Utensils size={22} />
        </span>
        <span>
          On My Plate <small>A fresh perspective.</small>
        </span>
        <p>
          A mobile design study.
          <br />
          Three screens. A simpler daily ritual.
        </p>
        <span className="desktop-preview-badge">Interactive preview</span>
      </aside>
    </div>
  );
}
