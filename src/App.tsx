import { undoGeneratedPlan } from "../shared/planUndo";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Utensils,
  X,
} from "lucide-react";
import { todayKey, weekDates } from "./lib/dates";
import { createFullBackup, parseFullBackup } from "./lib/fullBackup";
import { emptyFoodsSnapshot } from "./lib/foods";
import {
  findRecipe,
  matchRecipe,
  suggestDay,
  suggestWeek,
} from "../shared/kitchen";
import type { RecipeMatch } from "../shared/kitchen";
import { useKitchen } from "./hooks/useKitchen";
import { emptyKitchenSnapshot } from "./lib/kitchenStorage";
import { RecipeSwap } from "../shared/RecipeSwap";
import type { Category, Meal } from "./lib/meals";
import type { MealActions, Path, ToastMessage } from "./lib/ui";
import { MealEditor } from "./components/MealEditor";
import type { EditorState } from "./components/MealEditor";
import { Modal } from "./components/Modal";
import { RepeatMeal } from "./components/RepeatMeal";
import { TomatoPlanner } from "./components/TomatoPlanner";
import { InstallApp, PwaNotice } from "./components/InstallApp";
import { usePwa } from "./hooks/usePwa";
import { CategoryPage } from "./pages/CategoryPage";
import { Planner } from "./pages/Planner";
import { Settings } from "./pages/Settings";
import { useTheme } from "./hooks/useTheme";
import { useMeals } from "./hooks/useMeals";
import { useFoods } from "./hooks/useFoods";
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
  const library = useFoods(setToast);
  const kitchen = useKitchen(setToast);
  const today = useDeviceToday();
  const route = useRoute(today);
  const theme = useTheme();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [repeating, setRepeating] = useState<Meal | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [importing, setImporting] = useState(false);
  const [kitchenSheetOpen, setKitchenSheetOpen] = useState(false);
  const [swapping, setSwapping] = useState<{
    meal?: Meal;
    category: Category;
    date: string;
  } | null>(null);
  const suggestions = useMemo(() => {
    const result: Record<string, Partial<Record<Category, RecipeMatch>>> = {};
    for (const [date, plan] of Object.entries(kitchen.snapshot.plans)) {
      result[date] = {};
      for (const category of Object.keys(plan) as Category[]) {
        const recipe = findRecipe(plan[category] ?? "");
        if (recipe && recipe.categories.includes(category))
          result[date][category] = matchRecipe(recipe, kitchen.availableIds);
      }
    }
    // Opening Today already answers “what can I eat?”; explicit swaps are persisted.
    if (route.path === "/")
      result[route.date] = {
        ...suggestDay(kitchen.availableIds, 0),
        ...result[route.date],
      };
    return result;
  }, [kitchen.snapshot, route.date, route.path]);
  const suggestionRound = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const toastActionRef = useRef<HTMLButtonElement>(null);
  const category = (Object.keys(categoryPaths) as Category[]).find(
    (key) => categoryPaths[key] === route.path,
  );
  const pwa = usePwa({
    canUpdate:
      !editor &&
      !repeating &&
      !confirmation &&
      !swapping &&
      !kitchenSheetOpen &&
      !storageError &&
      !library.error &&
      !kitchen.error,
  });
  useEffect(() => {
    if (toast?.action?.label === "Undo")
      toastActionRef.current?.focus({ preventScroll: true });
  }, [toast]);
  useEffect(() => {
    if (!toast || toast.error) return;
    const timeout = setTimeout(
      () => setToast(null),
      toast.action ? 12_000 : 5_000,
    );
    return () => clearTimeout(timeout);
  }, [toast]);

  function navigate(
    path: Path,
    date?: string,
    view?: "day" | "week" | "month",
  ) {
    route.navigate(path, date, view ?? (date ? "day" : undefined));
  }
  function suggestToday() {
    const choices = suggestDay(kitchen.availableIds, ++suggestionRound.current);
    if (!Object.keys(choices).length) {
      navigate("/meals");
      setToast({
        message:
          "No matching meals yet. Add a few more ingredients to your kitchen.",
      });
      return;
    }
    const next = { ...kitchen.snapshotRef.current.plans[route.date] };
    for (const category of Object.keys(choices) as Category[]) {
      if (
        !mealsRef.current.some(
          (meal) => meal.date === route.date && meal.category === category,
        )
      )
        next[category] = choices[category]!.recipe.id;
    }
    kitchen.setPlans(
      { ...kitchen.snapshotRef.current.plans, [route.date]: next },
      "Fresh ideas from your kitchen. Any missing essentials are shown.",
    );
  }
  function keepSuggestion(category: Category, date = route.date) {
    const choice = suggestions[date]?.[category];
    if (!choice) return;
    if (!choice.canPrepare) {
      setToast({
        message: `Still needed: ${choice.missingIngredients.map((item) => item.name).join(", ")}.`,
        error: true,
      });
      return;
    }
    if (
      mealsRef.current.some(
        (meal) => meal.date === date && meal.category === category,
      )
    ) {
      setToast({
        message: "You already have a meal here. Use Swap to change it.",
      });
      return;
    }
    persist(
      [
        ...mealsRef.current,
        {
          id: crypto.randomUUID(),
          name: choice.recipe.name,
          date,
          category,
          note: "",
        },
      ],
      "Meal added to your plate.",
    );
  }
  function planWeek() {
    const dates = weekDates(route.date);
    const choices = suggestWeek(
      kitchen.availableIds,
      ++suggestionRound.current,
    );
    if (!choices.some((day) => Object.keys(day).length)) {
      navigate("/meals");
      setToast({
        message:
          "Add a few ingredients first. We’ll show what you can make and what’s missing.",
      });
      return;
    }
    const previous = kitchen.snapshotRef.current.plans;
    const next = { ...previous };
    dates.forEach((date, index) => {
      next[date] = { ...next[date] };
      for (const category of Object.keys(choices[index]) as Category[]) {
        if (
          !mealsRef.current.some(
            (meal) => meal.date === date && meal.category === category,
          )
        )
          next[date][category] = choices[index][category]!.recipe.id;
      }
    });
    if (kitchen.setPlans(next))
      setToast({
        message:
          "Seven days suggested. Missing ingredients are shown; your saved meals are kept.",
        action: {
          label: "Undo",
          run: () =>
            kitchen.setPlans((current) =>
              undoGeneratedPlan(current, previous, next),
            ),
        },
      });
  }
  function addMeal(
    chosen: Category = category ?? "breakfast",
    date = route.path === "/planner" || route.path === "/" ? route.date : today,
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
        createFullBackup(
          mealsRef.current,
          library.rawCorrupt === undefined || library.hasWorkingSnapshot
            ? library.snapshotRef.current
            : undefined,
          kitchen.rawCorrupt === undefined || kitchen.hasWorkingSnapshot
            ? kitchen.snapshotRef.current
            : undefined,
        ),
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
      const imported = parseFullBackup(await file.text());
      setConfirmation({
        title: "Restore your meal plan?",
        description: `Import ${imported.meals.length} ${imported.meals.length === 1 ? "meal" : "meals"} from “${file.name}”? This will replace the ${mealsRef.current.length} meals in your current plan.${imported.foods ? " Your previous food library will also be restored." : " Your previous food library will stay as it is."}${imported.kitchen ? " Your kitchen and suggestions will also be restored." : " Your kitchen will stay as it is."} Export a backup first if you want to keep them.`,
        label: "Restore this backup",
        action: () => {
          const previous = mealsRef.current;
          const previousFoods = library.snapshotRef.current;
          const previousKitchen = kitchen.snapshotRef.current;
          if (
            imported.kitchen &&
            !kitchen.applySnapshot(imported.kitchen, true)
          )
            return;
          if (imported.foods && !library.applySnapshot(imported.foods, true))
            return;
          persist(
            imported.meals,
            `${imported.meals.length} ${imported.meals.length === 1 ? "meal" : "meals"} restored.`,
            {
              label: "Undo",
              run: () => {
                if (imported.foods) library.applySnapshot(previousFoods, true);
                if (imported.kitchen)
                  kitchen.applySnapshot(previousKitchen, true);
                persist(previous, "Previous plan restored.");
              },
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
  return (
    <>
      <TomatoPlanner
        path={route.path}
        today={today}
        date={route.date}
        view={route.view}
        meals={meals}
        foods={library.foods}
        theme={theme.resolved}
        suggestions={suggestions}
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
          onDialogChange: setKitchenSheetOpen,
          migrationNotice: kitchen.snapshot.legacyFoodsPresent
            ? "Your previous foods and saved meals are preserved. Add the ingredients you have at home to get kitchen-based suggestions."
            : undefined,
        }}
        actions={actions}
        onNavigate={navigate}
        onDate={(date) =>
          route.navigate(
            route.path === "/" ? "/" : "/planner",
            date,
            route.view,
          )
        }
        onAdd={addMeal}
        onSuggestToday={suggestToday}
        onPlanWeek={planWeek}
        onSwap={(meal) =>
          setSwapping({ meal, category: meal.category, date: meal.date })
        }
        onKeepSuggestion={keepSuggestion}
        onSwapSuggestion={(category, date) => setSwapping({ category, date })}
        onError={(message) => setToast({ message, error: true })}
        notices={
          <>
            <PwaNotice pwa={pwa} />
            {kitchen.error && (
              <div className="storage-warning" role="alert">
                <CircleAlert size={20} />
                <div>
                  <strong>Your kitchen needs attention.</strong>
                  <p>{kitchen.error}</p>
                  <div className="warning-actions">
                    <button
                      className="text-button"
                      onClick={
                        kitchen.rawCorrupt !== undefined
                          ? () =>
                              download(
                                kitchen.rawCorrupt!,
                                "on-my-plate-kitchen-recovery.json",
                              )
                          : exportBackup
                      }
                    >
                      {kitchen.rawCorrupt !== undefined
                        ? "Download original kitchen"
                        : "Export data"}
                    </button>
                    <button
                      className="text-button"
                      onClick={() => fileRef.current?.click()}
                    >
                      Restore a backup
                    </button>
                    {kitchen.rawCorrupt !== undefined && (
                      <button
                        className="text-button"
                        onClick={() =>
                          setConfirmation({
                            title: "Start a fresh kitchen?",
                            description:
                              "This replaces unreadable kitchen data. Your saved meals and previous food library stay intact. Download the original first for recovery.",
                            label: "Start fresh",
                            action: () =>
                              kitchen.applySnapshot(
                                emptyKitchenSnapshot(),
                                true,
                              ),
                          })
                        }
                      >
                        Start fresh
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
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
            {library.error && (
              <div className="storage-warning" role="alert">
                <CircleAlert size={20} />
                <div>
                  <strong>Your food library needs attention.</strong>
                  <p>{library.error}</p>
                  <div className="warning-actions">
                    <button
                      className="text-button"
                      onClick={
                        library.rawCorrupt !== undefined
                          ? () =>
                              download(
                                library.rawCorrupt!,
                                "on-my-plate-foods-recovery.json",
                              )
                          : exportBackup
                      }
                    >
                      <ArrowDownToLine size={14} />
                      {library.rawCorrupt !== undefined
                        ? "Download original foods"
                        : "Export data"}
                    </button>
                    {library.rawCorrupt !== undefined && (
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
                              title: "Start a fresh food library?",
                              description:
                                "This replaces the unreadable food library. Your meal plan is kept. Download the original first if you need it for recovery.",
                              label: "Start fresh",
                              action: () => {
                                library.applySnapshot(
                                  emptyFoodsSnapshot(),
                                  true,
                                );
                              },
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
          </>
        }
      >
        {route.path === "/planner" ? (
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
          <>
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
            <InstallApp pwa={pwa} onExport={exportBackup} />
          </>
        ) : route.path === "/" || route.path === "/meals" ? null : (
          <div className="panel not-found">
            <Utensils size={32} />
            <h2>This plate is empty.</h2>
            <p>
              That page doesn’t exist, but your meals are right where you left
              them.
            </p>
            <button className="button primary" onClick={() => navigate("/")}>
              Back to Today
              <ArrowRight size={16} />
            </button>
          </div>
        )}
      </TomatoPlanner>
      {swapping && (
        <RecipeSwap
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
              const previous = mealsRef.current.find(
                (meal) => meal.id === swapping.meal!.id,
              );
              if (!previous) {
                setToast({
                  message:
                    "This meal was removed in another tab. Choose another meal.",
                  error: true,
                });
                setSwapping(null);
                return;
              }
              if (!choice.recipe.categories.includes(previous.category)) {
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
                    meal.id === previous.id
                      ? { ...meal, name: choice.recipe.name }
                      : meal,
                  ),
                  "Meal swapped. Your date and notes are kept.",
                )
              )
                setSwapping(null);
            } else {
              if (
                kitchen.setPlans({
                  ...kitchen.snapshotRef.current.plans,
                  [swapping.date]: {
                    ...kitchen.snapshotRef.current.plans[swapping.date],
                    [swapping.category]: choice.recipe.id,
                  },
                })
              )
                setSwapping(null);
            }
          }}
        />
      )}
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
                route.navigate("/planner", meal.date, route.view);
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
            <button
              ref={toastActionRef}
              className="toast-action"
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
