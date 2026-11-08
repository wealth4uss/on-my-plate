import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, MouseEvent } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  CalendarDays,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Coffee,
  Cookie,
  LayoutGrid,
  Leaf,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings as SettingsIcon,
  ShieldCheck,
  Sun,
  Utensils,
  X,
} from "lucide-react";
import { formatDate, todayKey } from "./lib/dates";
import { createBackup, parseBackup } from "./lib/meals";
import type { Category, Meal } from "./lib/meals";
import type { MealActions, Path, ToastMessage } from "./lib/ui";
import {
  MealEditor,
  categoryIcons,
  categoryLabels,
} from "./components/MealEditor";
import type { EditorState } from "./components/MealEditor";
import { Modal } from "./components/Modal";
import { RepeatMeal } from "./components/RepeatMeal";
import { Overview } from "./pages/Overview";
import { CategoryPage } from "./pages/CategoryPage";
import { Planner } from "./pages/Planner";
import { Settings } from "./pages/Settings";
import { useTheme } from "./hooks/useTheme";
import { useMeals } from "./hooks/useMeals";
import { useRoute } from "./hooks/useRoute";
import { useDeviceToday } from "./hooks/useDeviceToday";

interface Confirmation {
  title: string;
  description: string;
  label: string;
  action: () => void;
}
const categoryPaths: Record<Category, Path> = {
  breakfast: "/breakfast",
  lunch: "/lunch",
  dinner: "/dinner",
  snack: "/snacks",
};
const navigation = [
  { path: "/" as Path, label: "Overview", Icon: LayoutGrid },
  { path: "/planner" as Path, label: "Planner", Icon: CalendarDays },
  { path: "/breakfast" as Path, label: "Breakfast", Icon: Coffee },
  { path: "/lunch" as Path, label: "Lunch", Icon: Sun },
  { path: "/dinner" as Path, label: "Dinner", Icon: Moon },
  { path: "/snacks" as Path, label: "Snacks", Icon: Cookie },
];
const descriptions: Record<Category, string> = {
  breakfast: "Good mornings start with something you love.",
  lunch: "A little pause. Something good on your plate.",
  dinner: "Make a little room for a lovely evening.",
  snack: "Little bites for the in-between.",
};
function download(content: string, name: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const { meals, mealsRef, storageError, rawCorrupt, persist } =
    useMeals(setToast);
  const today = useDeviceToday();
  const route = useRoute(today);
  const theme = useTheme();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [repeating, setRepeating] = useState<Meal | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [mobileMeals, setMobileMeals] = useState(false);
  const [importing, setImporting] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const previousPath = useRef(route.path);
  const category = (Object.keys(categoryPaths) as Category[]).find(
    (key) => categoryPaths[key] === route.path,
  );
  const pageTitle =
    route.path === "/"
      ? "Overview"
      : route.path === "/planner"
        ? "Planner"
        : route.path === "/settings"
          ? "Settings"
          : category
            ? category === "snack"
              ? "Snacks"
              : categoryLabels[category]
            : "Page not found";
  const hour = new Date().getHours();
  const heading =
    route.path === "/"
      ? `Good ${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}.`
      : pageTitle;
  const subtitle =
    route.path === "/"
      ? "What’s on your plate today?"
      : route.path === "/planner"
        ? "Your days, your meals. A little planning goes a long way."
        : route.path === "/settings"
          ? "A few small things to make this space yours."
          : category
            ? descriptions[category]
            : "Let’s get you back to your plate.";
  const PageIcon =
    route.path === "/"
      ? Leaf
      : route.path === "/planner"
        ? CalendarDays
        : route.path === "/settings"
          ? SettingsIcon
          : category
            ? categoryIcons[category]
            : Utensils;

  useEffect(() => {
    document.title = `${pageTitle} — On My Plate`;
    if (previousPath.current !== route.path) {
      mainRef.current?.focus({ preventScroll: true });
      window.scrollTo?.({ top: 0, behavior: "instant" });
      previousPath.current = route.path;
    }
  }, [route.path, pageTitle]);
  useEffect(() => {
    if (!toast || toast.error) return;
    const timeout = setTimeout(
      () => setToast(null),
      toast.action ? 12_000 : 5_000,
    );
    return () => clearTimeout(timeout);
  }, [toast]);

  function navigate(path: Path, date?: string) {
    route.navigate(path, date, date ? "day" : undefined);
    setMobileMeals(false);
  }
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
    navigate(path);
  }
  function addMeal(
    chosen: Category = category ?? "breakfast",
    date = route.path === "/planner" ? route.date : today,
  ) {
    if (rawCorrupt !== undefined) {
      setToast({
        message:
          "Restore a backup or start fresh using the saved-data notice first.",
        error: true,
      });
      return;
    }
    setEditor({ date, category: chosen });
  }
  const actions: MealActions = {
    onEdit: (meal) =>
      setEditor({ meal, date: meal.date, category: meal.category }),
    onMove: (meal) =>
      setEditor({ meal, date: meal.date, category: meal.category, move: true }),
    onCopy: (meal) =>
      setEditor({ meal, date: meal.date, category: meal.category, copy: true }),
    onRepeat: (meal) => setRepeating(meal),
    onDelete: (meal) => {
      persist(
        mealsRef.current.filter((item) => item.id !== meal.id),
        "Meal removed.",
        {
          label: "Undo",
          run: () => {
            if (!mealsRef.current.some((item) => item.id === meal.id))
              persist([...mealsRef.current, meal], "Meal restored.");
          },
        },
      );
    },
  };
  function exportBackup() {
    try {
      download(
        createBackup(mealsRef.current),
        `on-my-plate-${todayKey()}.json`,
      );
      setToast({ message: "Backup downloaded. Your meals, safely kept." });
    } catch {
      setToast({
        message: "The backup could not be downloaded. Please try again.",
        error: true,
      });
    }
  }
  async function restore(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImporting(true);
    try {
      if (file.size > 10 * 1024 * 1024)
        throw new Error("Please choose a backup smaller than 10 MB.");
      const imported = parseBackup(await file.text());
      setConfirmation({
        title: "Restore your meal plan?",
        description: `Import ${imported.length} ${imported.length === 1 ? "meal" : "meals"} from “${file.name}”? This will replace the ${mealsRef.current.length} meals in your current plan. Export a backup first if you want to keep them.`,
        label: "Restore this backup",
        action: () => {
          const previous = mealsRef.current;
          persist(
            imported,
            `${imported.length} ${imported.length === 1 ? "meal" : "meals"} restored.`,
            {
              label: "Undo",
              run: () => persist(previous, "Previous plan restored."),
            },
            true,
          );
        },
      });
    } catch (error) {
      setToast({
        message:
          error instanceof Error
            ? error.message
            : "This backup could not be read. Your plan has not changed.",
        error: true,
      });
    } finally {
      setImporting(false);
    }
  }
  function navLink(path: Path, label: string, Icon: typeof Sun) {
    return (
      <a
        key={path}
        href={path}
        className={`nav-link ${route.path === path ? "active" : ""}`}
        aria-label={label}
        aria-current={route.path === path ? "page" : undefined}
        title={collapsed ? label : undefined}
        onClick={(event) => follow(event, path)}
      >
        <Icon size={18} strokeWidth={1.65} />
        <span>{label}</span>
        {route.path === path && <i className="nav-active-dot" />}
      </a>
    );
  }

  return (
    <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar" aria-label="Sidebar">
        <a
          href="/"
          className="brand"
          aria-label="On My Plate home"
          onClick={(event) => follow(event, "/")}
        >
          <span className="brand-mark">
            <Utensils size={18} />
          </span>
          <span>
            On My Plate<span className="brand-period">.</span>
          </span>
        </a>
        <button
          className="sidebar-collapse icon-button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? (
            <PanelLeftOpen size={17} />
          ) : (
            <PanelLeftClose size={17} />
          )}
        </button>
        <div className="workspace-label">
          <span className="workspace-symbol">P</span>
          <span>
            My personal space<small>Just for you</small>
          </span>
        </div>
        <nav aria-label="Main navigation">
          <span className="nav-section-label">YOUR SPACE</span>
          {navigation
            .slice(0, 2)
            .map(({ path, label, Icon }) => navLink(path, label, Icon))}
          <span className="nav-section-label meals-nav-label">MY MEALS</span>
          {navigation
            .slice(2)
            .map(({ path, label, Icon }) => navLink(path, label, Icon))}
        </nav>
        <div className="sidebar-bottom">
          {navLink("/settings", "Settings", SettingsIcon)}
          <div className="sidebar-note">
            <ShieldCheck size={15} />
            <span>
              Simple. Personal. Yours.<small>Saved on this device.</small>
            </span>
          </div>
          <div className="sidebar-signoff">
            <span className="mini-plate" />
            <span>A little less wondering.</span>
          </div>
        </div>
      </aside>
      <div className="main-layout">
        <header className="app-topbar">
          <div className="breadcrumb">
            <span className="desktop-breadcrumb">
              My personal space <ChevronRight size={13} />
            </span>
            <PageIcon size={15} />
            <span>{pageTitle}</span>
          </div>
          <a
            className="mobile-brand"
            href="/"
            onClick={(event) => follow(event, "/")}
          >
            <span className="brand-mark">
              <Utensils size={16} />
            </span>
            On My Plate<span>.</span>
          </a>
          <div className="topbar-actions">
            <span className="save-status">
              <i className={storageError ? "unsaved-dot" : "saved-dot"} />
              {storageError ? "Unsaved changes" : "All changes saved"}
            </span>
            <button
              className="icon-button theme-toggle"
              aria-label={`Switch to ${theme.resolved === "light" ? "dark" : "light"} mode`}
              title={`Switch to ${theme.resolved === "light" ? "dark" : "light"} mode`}
              onClick={() =>
                theme.setPreference(
                  theme.resolved === "light" ? "dark" : "light",
                )
              }
            >
              {theme.resolved === "light" ? (
                <Moon size={18} />
              ) : (
                <Sun size={18} />
              )}
            </button>
          </div>
        </header>
        <main
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          className="main-content"
        >
          <div className="page-header">
            <div>
              <div className={`page-symbol ${category ?? "neutral"}`}>
                <PageIcon size={27} strokeWidth={1.55} />
              </div>
              {route.path === "/" && (
                <p className="page-date">
                  <time dateTime={today}>
                    {formatDate(today, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </time>
                </p>
              )}
              <h1>{heading}</h1>
              <p className="page-subtitle">{subtitle}</p>
            </div>
            {route.known && route.path !== "/settings" && (
              <button
                className="button primary page-add"
                onClick={() => addMeal()}
              >
                <Plus size={17} />
                {category
                  ? `Add ${category === "snack" ? "snack" : categoryLabels[category].toLowerCase()}`
                  : "Add meal"}
              </button>
            )}
          </div>
          {storageError && (
            <div className="storage-warning" role="alert">
              <CircleAlert size={20} />
              <div>
                <strong>
                  {rawCorrupt !== undefined
                    ? "Let’s take care of your saved plan."
                    : "Your plan needs a backup."}
                </strong>
                <p>{storageError}</p>
                <div className="warning-actions">
                  <button
                    className="text-button"
                    onClick={
                      rawCorrupt !== undefined
                        ? () =>
                            download(rawCorrupt, "on-my-plate-recovery.json")
                        : exportBackup
                    }
                  >
                    <ArrowDownToLine size={14} />
                    {rawCorrupt !== undefined
                      ? "Download original data"
                      : "Download backup"}
                  </button>
                  {rawCorrupt !== undefined && (
                    <>
                      <button
                        className="text-button"
                        onClick={() => fileRef.current?.click()}
                      >
                        Restore a backup
                      </button>
                      <button
                        className="text-button"
                        onClick={() =>
                          setConfirmation({
                            title: "Start with a clean plate?",
                            description:
                              "This replaces the unreadable saved data with an empty plan. Download the original data first if you want to keep it for recovery.",
                            label: "Start fresh",
                            action: () =>
                              persist(
                                [],
                                "Your fresh plan is ready.",
                                undefined,
                                true,
                              ),
                          })
                        }
                      >
                        Start fresh
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
          <div key={route.path} className="page-content">
            {route.path === "/" ? (
              <Overview
                meals={meals}
                today={today}
                onAdd={addMeal}
                onNavigate={navigate}
              />
            ) : route.path === "/planner" ? (
              <Planner
                meals={meals}
                today={today}
                date={route.date}
                view={route.view}
                onDate={(date, view) => route.navigate("/planner", date, view)}
                onView={(view) => route.navigate("/planner", route.date, view)}
                onAdd={addMeal}
                actions={actions}
                onError={(message) => setToast({ message, error: true })}
              />
            ) : category ? (
              <CategoryPage
                key={category}
                category={category}
                meals={meals}
                today={today}
                onAdd={addMeal}
                actions={actions}
              />
            ) : route.path === "/settings" ? (
              <Settings
                theme={theme.preference}
                onTheme={theme.setPreference}
                themeError={theme.error}
                mealsCount={meals.length}
                onExport={exportBackup}
                onImport={() => fileRef.current?.click()}
                importing={importing}
                storageError={storageError}
              />
            ) : (
              <div className="panel not-found">
                <Utensils size={32} />
                <h2>This plate is empty.</h2>
                <p>
                  That page doesn’t exist, but your meals are right where you
                  left them.
                </p>
                <button
                  className="button primary"
                  onClick={() => navigate("/")}
                >
                  Back to overview
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
          <footer className="page-footer">
            <span>
              <Leaf size={13} />A little less wondering what to eat.
            </span>
            <button onClick={() => navigate("/settings")}>
              <ShieldCheck size={13} />
              Your data stays with you.
            </button>
          </footer>
        </main>
      </div>
      <nav className="mobile-navigation" aria-label="Mobile navigation">
        <a
          href="/"
          aria-current={route.path === "/" ? "page" : undefined}
          onClick={(event) => follow(event, "/")}
        >
          <LayoutGrid size={20} />
          <span>Overview</span>
        </a>
        <a
          href="/planner"
          aria-current={route.path === "/planner" ? "page" : undefined}
          onClick={(event) => follow(event, "/planner")}
        >
          <CalendarDays size={20} />
          <span>Planner</span>
        </a>
        <button
          aria-expanded={mobileMeals}
          aria-current={category ? "page" : undefined}
          onClick={() => setMobileMeals(true)}
        >
          <Utensils size={20} />
          <span>Meals</span>
        </button>
        <a
          href="/settings"
          aria-current={route.path === "/settings" ? "page" : undefined}
          onClick={(event) => follow(event, "/settings")}
        >
          <SettingsIcon size={20} />
          <span>Settings</span>
        </a>
      </nav>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        tabIndex={-1}
        aria-label="Restore JSON backup"
        onChange={restore}
      />
      {editor && (
        <MealEditor
          editor={editor}
          onClose={() => setEditor(null)}
          onSave={(meal, isNew) => {
            if (!isNew && !mealsRef.current.some((item) => item.id === meal.id))
              return "This meal was removed in another tab. Your draft is still here. Close this editor and add it as a new meal.";
            const next = isNew
              ? [...mealsRef.current, meal]
              : mealsRef.current.map((item) =>
                  item.id === meal.id ? meal : item,
                );
            if (
              persist(
                next,
                isNew
                  ? editor.copy
                    ? "Meal copied."
                    : "Meal added to your plate."
                  : editor.move
                    ? "Meal moved."
                    : "Your changes are saved.",
              )
            ) {
              if (route.path === "/planner")
                route.navigate("/planner", meal.date);
              setEditor(null);
            } else
              return "Your original data is protected. Resolve the saved-data notice before saving.";
          }}
        />
      )}
      {repeating && (
        <RepeatMeal
          meal={repeating}
          onClose={() => setRepeating(null)}
          onSave={(dates) => {
            if (!mealsRef.current.some((item) => item.id === repeating.id))
              return "This meal was removed in another tab. Close this dialog and choose another meal.";
            const copies = dates.map((date) => ({
              ...repeating,
              id: crypto.randomUUID(),
              date,
            }));
            if (
              persist(
                [...mealsRef.current, ...copies],
                `Meal repeated on ${dates.length} ${dates.length === 1 ? "date" : "dates"}.`,
                {
                  label: "View",
                  run: () => {
                    route.navigate("/planner", dates[0], "day");
                    setToast(null);
                  },
                },
              )
            ) {
              setRepeating(null);
            } else
              return "Resolve the saved-data notice before repeating this meal.";
          }}
        />
      )}
      {mobileMeals && (
        <Modal
          title="What’s on your plate?"
          subtitle="A little space for every kind of meal."
          onClose={() => setMobileMeals(false)}
        >
          <div className="mobile-meal-links">
            {(Object.keys(categoryPaths) as Category[]).map((key) => {
              const Icon = categoryIcons[key];
              return (
                <a
                  key={key}
                  href={categoryPaths[key]}
                  onClick={(event) => follow(event, categoryPaths[key])}
                >
                  <span className={`category-icon ${key}`}>
                    <Icon size={21} />
                  </span>
                  <span>
                    {key === "snack" ? "Snacks" : categoryLabels[key]}
                  </span>
                  <ChevronRight size={17} />
                </a>
              );
            })}
          </div>
        </Modal>
      )}
      {confirmation && (
        <Modal
          title={confirmation.title}
          subtitle={confirmation.description}
          onClose={() => setConfirmation(null)}
        >
          <div className="form-actions confirm-actions">
            <button
              className="button secondary"
              onClick={() => setConfirmation(null)}
            >
              Keep current plan
            </button>
            <button
              className="button primary"
              onClick={() => {
                confirmation.action();
                setConfirmation(null);
              }}
            >
              {confirmation.label}
            </button>
          </div>
        </Modal>
      )}
      {toast && (
        <div
          className={`toast ${toast.error ? "toast-error" : ""}`}
          role={toast.error ? "alert" : "status"}
        >
          <span>
            {toast.error ? (
              <CircleAlert size={19} />
            ) : (
              <CircleCheck size={19} />
            )}
          </span>
          <p>{toast.message}</p>
          {toast.action && (
            <button className="toast-action" onClick={toast.action.run}>
              {toast.action.label}
            </button>
          )}
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
