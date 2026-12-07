import { undoGeneratedPlan } from "../../shared/planUndo";
import { useEffect, useMemo, useRef, useState } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { TomatoPlanner } from "../../src/components/TomatoPlanner";
import { MealEditor } from "../../src/components/MealEditor";
import type { EditorState } from "../../src/components/MealEditor";
import { RepeatMeal } from "../../src/components/RepeatMeal";
import { Settings } from "../../src/pages/Settings";
import { CategoryPage } from "../../src/pages/CategoryPage";
import { useDeviceToday } from "../../src/hooks/useDeviceToday";
import { weekDates } from "../../src/lib/dates";
import type { Category, Meal } from "../../src/lib/meals";
import type { MealActions, Path, ToastMessage } from "../../src/lib/ui";
import { createFullBackup, parseFullBackup } from "../../src/lib/fullBackup";
import { RecipeSwap } from "../../shared/RecipeSwap";
import { KitchenSheet } from "../../shared/KitchenScreen";
import {
  findRecipe,
  matchRecipe,
  suggestDay,
  suggestWeek,
} from "../../shared/kitchen";
import type { RecipeMatch } from "../../shared/kitchen";
import { useKitchen } from "./useKitchen";
import { useKitchenMeals } from "./useKitchenMeals";

const PREVIEW_THEME = "on-my-plate:design-preview:theme:v1";
const paths: Record<string, Path> = {
  today: "/",
  week: "/planner",
  foods: "/meals",
  kitchen: "/meals",
  settings: "/settings",
  breakfast: "/breakfast",
  lunch: "/lunch",
  dinner: "/dinner",
  snacks: "/snacks",
};
function initialPath() {
  return paths[location.hash.slice(1)] ?? "/";
}
function download(content: string, filename: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "application/json" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Shared presentation and scoped persistence. Every data key belongs to this preview. */
export function DesignPreview() {
  const today = useDeviceToday();
  const [path, setPath] = useState<Path>(initialPath);
  const [date, setDate] = useState(today);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const kitchen = useKitchen(setToast);
  const {
    meals,
    mealsRef,
    error: mealsError,
    rawCorrupt: unreadableMeals,
    persist,
  } = useKitchenMeals(setToast);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const query = new URLSearchParams(location.search).get("theme");
    if (query === "dark" || query === "light") return query;
    try {
      const saved = localStorage.getItem(PREVIEW_THEME);
      if (saved === "dark" || saved === "light") return saved;
    } catch {
      /* Appearance is still available in this tab. */
    }
    return "light";
  });
  const [themeError, setThemeError] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [repeating, setRepeating] = useState<Meal | null>(null);
  const [swapping, setSwapping] = useState<{
    meal?: Meal;
    category: Category;
    date: string;
  } | null>(null);
  const [restore, setRestore] = useState<ReturnType<
    typeof parseFullBackup
  > | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const undo = useRef<HTMLButtonElement>(null);
  const round = useRef(0);
  const suggestions = useMemo(() => {
    const result: Record<string, Partial<Record<Category, RecipeMatch>>> = {};
    for (const [day, plan] of Object.entries(kitchen.snapshot.plans)) {
      result[day] = {};
      for (const category of Object.keys(plan) as Category[]) {
        const recipe = findRecipe(plan[category] ?? "");
        if (recipe && recipe.categories.includes(category))
          result[day][category] = matchRecipe(recipe, kitchen.availableIds);
      }
    }
    if (path === "/")
      result[date] = { ...suggestDay(kitchen.availableIds), ...result[date] };
    return result;
  }, [kitchen.snapshot, date, path]);
  useEffect(() => {
    const change = () => {
      if (paths[location.hash.slice(1)]) setPath(initialPath());
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#000000" : "#F2F2F7");
    try {
      localStorage.setItem(PREVIEW_THEME, theme);
      setThemeError(null);
    } catch {
      setThemeError(
        "Appearance is available in this tab; browser saving is unavailable.",
      );
    }
  }, [theme]);
  useEffect(() => {
    if (!toast || toast.error) return;
    const timeout = setTimeout(
      () => setToast(null),
      toast.action ? 12000 : 5000,
    );
    return () => clearTimeout(timeout);
  }, [toast]);
  useEffect(() => {
    if (toast?.action?.label === "Undo")
      undo.current?.focus({ preventScroll: true });
  }, [toast]);
  function navigate(target: Path, chosen?: string) {
    setPath(target);
    if (chosen) setDate(chosen);
    else if (target === "/") setDate(today);
    const hash =
      target === "/"
        ? "today"
        : target === "/planner"
          ? "week"
          : target === "/meals"
            ? "foods"
            : target.slice(1);
    if (location.hash !== `#${hash}`) location.hash = hash;
  }
  function add(category: Category = "breakfast", chosen = date) {
    setEditor({ category, date: chosen });
  }
  function keep(category: Category, day = date) {
    const choice = suggestions[day]?.[category];
    if (!choice?.canPrepare) return;
    if (
      mealsRef.current.some(
        (meal) => meal.date === day && meal.category === category,
      )
    )
      return;
    persist(
      [
        ...mealsRef.current,
        {
          id: crypto.randomUUID(),
          name: choice.recipe.name,
          category,
          date: day,
          note: "",
        },
      ],
      "Meal added to your plate.",
    );
  }
  const actions: MealActions = {
    onEdit: (meal) =>
      setEditor({ meal, date: meal.date, category: meal.category }),
    onCopy: (meal) =>
      setEditor({ meal, date: meal.date, category: meal.category, copy: true }),
    onMove: (meal) =>
      setEditor({ meal, date: meal.date, category: meal.category, move: true }),
    onRepeat: setRepeating,
    onDelete: (meal) =>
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
      ),
  };
  function exportPreview() {
    try {
      const backup = JSON.parse(
        createFullBackup(
          mealsRef.current,
          undefined,
          kitchen.rawCorrupt === undefined || kitchen.hasWorkingSnapshot
            ? kitchen.snapshotRef.current
            : undefined,
        ),
      );
      backup.preview = true;
      backup.legacyPreviewData = Object.fromEntries(
        ["foods", "plans"].map((key) => {
          const storageKey = `on-my-plate:design-preview:${key}:v1`;
          try {
            return [storageKey, localStorage.getItem(storageKey)];
          } catch {
            return [storageKey, null];
          }
        }),
      );
      if (unreadableMeals) backup.unreadablePreviewMeals = unreadableMeals;
      if (kitchen.rawCorrupt !== undefined)
        backup.unreadableKitchen = kitchen.rawCorrupt;
      download(
        JSON.stringify(backup, null, 2),
        `on-my-plate-preview-${today}.json`,
      );
      setToast({
        message: "Preview backup downloaded. Production data was not accessed.",
      });
    } catch {
      setToast({
        message: "The preview backup could not be downloaded.",
        error: true,
      });
    }
  }
  const category =
    path === "/snacks"
      ? "snack"
      : ["/breakfast", "/lunch", "/dinner"].includes(path)
        ? (path.slice(1) as Category)
        : null;
  return (
    <>
      <TomatoPlanner
        path={path}
        today={today}
        date={date}
        view="week"
        meals={meals}
        foods={[]}
        theme={theme}
        suggestions={suggestions}
        actions={actions}
        onNavigate={navigate}
        onDate={setDate}
        onAdd={add}
        kitchen={{
          ingredients: kitchen.ingredients,
          inventory: kitchen.inventory,
          onAdd: kitchen.addIngredient,
          onAvailability: kitchen.setAvailable,
          onRemove: (id) => {
            const removed = kitchen.removeIngredient(id);
            if (removed)
              setToast({
                message: "Ingredient removed. Your planned meals are kept.",
                action: {
                  label: "Undo",
                  run: () => kitchen.undoRemoval(removed),
                },
              });
          },
          migrationNotice: kitchen.snapshot.legacyFoodsPresent
            ? "Your previous foods and suggestions are preserved. Previous suggestions stay as a plan; add ingredients for new kitchen-based ideas. Your preview backup includes the originals."
            : undefined,
        }}
        onSuggestToday={() => {
          const choices = suggestDay(kitchen.availableIds, ++round.current);
          if (!Object.keys(choices).length) {
            navigate("/meals");
            setToast({
              message:
                "No matching meals yet. Add a few more ingredients to your kitchen.",
            });
            return;
          }
          const plan = { ...kitchen.snapshotRef.current.plans[date] };
          for (const key of Object.keys(choices) as Category[])
            if (
              !mealsRef.current.some(
                (meal) => meal.date === date && meal.category === key,
              )
            )
              plan[key] = choices[key]!.recipe.id;
          kitchen.setPlans(
            { ...kitchen.snapshotRef.current.plans, [date]: plan },
            Object.keys(choices).length
              ? "Fresh ideas from your kitchen. Missing essentials are shown."
              : "Add a few ingredients in My Kitchen to see meal ideas.",
          );
        }}
        onPlanWeek={() => {
          const generated = suggestWeek(kitchen.availableIds, ++round.current);
          if (!generated.some((day) => Object.keys(day).length)) {
            navigate("/meals");
            setToast({
              message:
                "Add a few ingredients first. We’ll show what you can make and what’s missing.",
            });
            return;
          }
          const previous = kitchen.snapshotRef.current.plans;
          const next = { ...previous };
          weekDates(date).forEach((day, index) => {
            next[day] = { ...next[day] };
            for (const key of Object.keys(generated[index]) as Category[])
              if (
                !mealsRef.current.some(
                  (meal) => meal.date === day && meal.category === key,
                )
              )
                next[day][key] = generated[index][key]!.recipe.id;
          });
          if (kitchen.setPlans(next))
            setToast({
              message: "Seven days suggested. Your saved meals are kept.",
              action: {
                label: "Undo",
                run: () =>
                  kitchen.setPlans((current) =>
                    undoGeneratedPlan(current, previous, next),
                  ),
              },
            });
        }}
        onSwap={(meal) =>
          setSwapping({ meal, category: meal.category, date: meal.date })
        }
        onKeepSuggestion={keep}
        onSwapSuggestion={(category, day) =>
          setSwapping({ category, date: day })
        }
        onError={(message) => setToast({ message, error: true })}
        notices={
          <>
            {[kitchen.error, mealsError].filter(Boolean).map((error) => (
              <div className="storage-warning" role="alert" key={error}>
                <CircleAlert size={20} />
                <div>
                  <strong>Your preview data needs attention.</strong>
                  <p>{error}</p>
                  <button className="text-button" onClick={exportPreview}>
                    Export preview backup
                  </button>
                </div>
              </div>
            ))}
          </>
        }
      >
        {path === "/settings" && (
          <>
            <Settings
              theme={theme}
              onTheme={(value) =>
                setTheme(
                  value === "system"
                    ? matchMedia("(prefers-color-scheme: dark)").matches
                      ? "dark"
                      : "light"
                    : value,
                )
              }
              themeError={themeError}
              mealsCount={meals.length}
              onExport={exportPreview}
              onImport={() => file.current?.click()}
              importing={false}
              storageError={mealsError ?? kitchen.error}
            />
            <p className="kitchen-caption">
              Design preview. Ingredients, appearance and meals save only in the
              preview’s storage. Production data is untouched.
            </p>
          </>
        )}
        {category && (
          <CategoryPage
            category={category}
            meals={meals}
            today={today}
            onAdd={add}
            actions={actions}
          />
        )}
      </TomatoPlanner>
      {swapping && (
        <RecipeSwap
          key={`${swapping.date}-${swapping.category}`}
          category={swapping.category}
          availableIds={kitchen.availableIds}
          currentName={
            swapping.meal?.name ??
            suggestions[swapping.date]?.[swapping.category]?.recipe.name
          }
          requireAvailable={!!swapping.meal}
          onClose={() => setSwapping(null)}
          onSave={(choice) => {
            if (swapping.meal) {
              if (
                !mealsRef.current.some((meal) => meal.id === swapping.meal!.id)
              ) {
                setToast({
                  message: "This meal was removed in another tab.",
                  error: true,
                });
                setSwapping(null);
                return;
              }
              const latest = mealsRef.current.find(
                (meal) => meal.id === swapping.meal!.id,
              )!;
              if (!choice.recipe.categories.includes(latest.category)) {
                setToast({
                  message:
                    "This meal’s category changed in another tab. Open Swap again to see suitable options.",
                  error: true,
                });
                setSwapping(null);
                return;
              }
              if (
                persist(
                  mealsRef.current.map((meal) =>
                    meal.id === swapping.meal!.id
                      ? { ...meal, name: choice.recipe.name }
                      : meal,
                  ),
                  "Meal swapped. Your notes and date are kept.",
                )
              )
                setSwapping(null);
            } else if (
              kitchen.setPlans({
                ...kitchen.snapshotRef.current.plans,
                [swapping.date]: {
                  ...kitchen.snapshotRef.current.plans[swapping.date],
                  [swapping.category]: choice.recipe.id,
                },
              })
            )
              setSwapping(null);
          }}
        />
      )}
      {editor && (
        <MealEditor
          editor={editor}
          onClose={() => setEditor(null)}
          onSave={(meal, isNew) => {
            if (!isNew && !mealsRef.current.some((item) => item.id === meal.id))
              return "This meal was removed in another tab. Close this sheet and add a new meal.";
            if (
              persist(
                isNew
                  ? [...mealsRef.current, meal]
                  : mealsRef.current.map((item) =>
                      item.id === meal.id ? meal : item,
                    ),
                isNew ? "Meal added." : "Changes saved.",
              )
            )
              setEditor(null);
            else
              return "Your original data is protected. Restore a valid backup first.";
          }}
        />
      )}
      {repeating && (
        <RepeatMeal
          meal={repeating}
          onClose={() => setRepeating(null)}
          onSave={(dates) => {
            if (
              persist(
                [
                  ...mealsRef.current,
                  ...dates.map((day) => ({
                    ...repeating,
                    id: crypto.randomUUID(),
                    date: day,
                  })),
                ],
                "Meal repeated.",
              )
            )
              setRepeating(null);
            else
              return "Your original data is protected. Restore a valid backup first.";
          }}
        />
      )}
      <input
        ref={file}
        type="file"
        className="sr-only"
        accept=".json,application/json"
        aria-label="Restore JSON backup"
        onChange={async (event) => {
          const selected = event.target.files?.[0];
          event.target.value = "";
          if (!selected) return;
          try {
            if (selected.size > 10 * 1024 * 1024)
              throw new Error("Choose a backup smaller than 10 MB.");
            setRestore(parseFullBackup(await selected.text()));
          } catch (error) {
            setToast({
              message:
                error instanceof Error
                  ? error.message
                  : "This backup could not be read.",
              error: true,
            });
          }
        }}
      />
      {restore && (
        <KitchenSheet
          title="Restore this preview?"
          onClose={() => setRestore(null)}
        >
          <p className="kitchen-caption">
            Replace {meals.length} preview meals with {restore.meals.length}{" "}
            meals
            {restore.kitchen
              ? " and restore this kitchen"
              : ". Your kitchen will stay as it is"}
            ? Production data stays untouched.
          </p>
          <button
            className="preview-primary kitchen-save"
            onClick={() => {
              const oldMeals = mealsRef.current,
                oldKitchen = kitchen.snapshotRef.current;
              if (
                restore.kitchen &&
                !kitchen.applySnapshot(restore.kitchen, true)
              )
                return;
              const includesKitchen = !!restore.kitchen;
              persist(
                restore.meals,
                "Preview restored.",
                {
                  label: "Undo",
                  run: () => {
                    if (includesKitchen)
                      kitchen.applySnapshot(oldKitchen, true);
                    persist(oldMeals, "Previous preview restored.");
                  },
                },
                true,
              );
              setRestore(null);
            }}
          >
            Restore this backup
          </button>
          <button
            className="kitchen-secondary"
            onClick={() => setRestore(null)}
          >
            Keep current preview
          </button>
        </KitchenSheet>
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
            <button
              className="toast-action"
              ref={undo}
              onClick={toast.action.run}
            >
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
    </>
  );
}
