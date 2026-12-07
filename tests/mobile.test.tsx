// @vitest-environment jsdom
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../src/App";
import { addDays, todayKey, weekDates } from "../src/lib/dates";
import { loadMeals, createBackup, STORAGE_KEY } from "../src/lib/meals";
import { loadFoods, FOODS_STORAGE_KEY } from "../src/lib/foods";
import { loadKitchen, KITCHEN_STORAGE_KEY } from "../src/lib/kitchenStorage";
import { findRecipe } from "../shared/kitchen";

let backup: Blob | null;
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
  });
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: (blob: Blob) => {
      backup = blob;
      return "blob:mobile-backup";
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: () => {},
  });
});
beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  backup = null;
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function bottomNavigation() {
  return within(screen.getByRole("navigation", { name: "Main navigation" }));
}
async function add(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
  category: string,
  note = "",
) {
  await user.click(screen.getByRole("button", { name: "Add meal" }));
  const sheet = within(screen.getByRole("dialog"));
  await user.type(sheet.getByLabelText(/Meal name/), name);
  await user.click(sheet.getByRole("radio", { name: category }));
  if (note) await user.type(sheet.getByLabelText(/A note to yourself/), note);
  await user.click(sheet.getByRole("button", { name: "Save meal" }));
}
async function stock(
  user: ReturnType<typeof userEvent.setup>,
  names: string[],
) {
  const search = screen.getByRole("searchbox", { name: "Search ingredients" });
  for (const name of names) {
    await user.clear(search);
    await user.type(search, name);
    await user.click(
      screen.getByRole("button", { name: `Add ${name} to My Kitchen` }),
    );
  }
  await user.clear(search);
}
async function readBlob(blob: Blob) {
  return new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });
}

describe("mobile meal-planning journeys", () => {
  it("keeps Today in breakfast, lunch, dinner, snack order regardless of insertion order", async () => {
    const user = userEvent.setup();
    render(<App />);
    await add(user, "Apple slices", "Snack");
    await add(user, "Tomato pasta", "Dinner");
    await add(user, "Rice bowl", "Lunch");
    await add(user, "Oats and berries", "Breakfast", "Warm the milk");
    const groupNames = ["Breakfast", "Lunch", "Dinner", "Snacks"];
    const groups = screen
      .getAllByRole("region")
      .filter((region) =>
        groupNames.includes(region.getAttribute("aria-label") ?? ""),
      );
    expect(groups.map((group) => group.getAttribute("aria-label"))).toEqual(
      groupNames,
    );
    expect(
      groups.map((group) =>
        within(group)
          .getAllByRole("button", { name: /^Edit / })
          .find(
            (button) =>
              !button.getAttribute("aria-label")?.endsWith(" details"),
          )
          ?.getAttribute("aria-label"),
      ),
    ).toEqual([
      "Edit Oats and berries",
      "Edit Rice bowl",
      "Edit Tomato pasta",
      "Edit Apple slices",
    ]);
    expect(screen.getByText("3 of 3 planned")).toBeTruthy();
    expect(loadMeals().meals).toHaveLength(4);
    expect(
      loadMeals().meals.find((meal) => meal.name === "Oats and berries")?.note,
    ).toBe("Warm the milk");
  });

  it("adds, edits, repeats, reuses, deletes, undoes, exports, and reopens a plan through three tabs and Settings", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 31, 12));
    const user = userEvent.setup();
    const app = render(<App />);
    await add(user, "Chicken soup", "Lunch", "With crusty bread");
    const originalId = loadMeals().meals[0].id;
    await user.click(screen.getByRole("button", { name: "Edit Chicken soup" }));
    const edit = within(screen.getByRole("dialog"));
    await user.clear(edit.getByLabelText(/Meal name/));
    await user.type(edit.getByLabelText(/Meal name/), "Lemon chicken soup");
    await user.click(edit.getByRole("button", { name: "Save meal" }));
    expect(loadMeals().meals[0].id).toBe(originalId);

    await user.click(bottomNavigation().getByRole("link", { name: "Week" }));
    await user.click(screen.getByLabelText("Options for Lemon chicken soup"));
    await user.click(
      screen.getByRole("button", { name: "Repeat Lemon chicken soup" }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Repeat meal",
      }),
    );
    expect(loadMeals().meals.map((meal) => meal.date)).toEqual([
      "2026-12-31",
      "2027-01-07",
    ]);
    await user.click(screen.getByRole("button", { name: "View" }));
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2027-01-07");

    await user.click(screen.getByLabelText("Options for Lemon chicken soup"));
    await user.click(
      screen.getByRole("button", {
        name: "Copy Lemon chicken soup to another day",
      }),
    );
    const copy = within(screen.getByRole("dialog"));
    fireEvent.change(copy.getByLabelText("Date"), {
      target: { value: "2027-01-01" },
    });
    await user.click(copy.getByRole("button", { name: "Save meal" }));
    expect(new Set(loadMeals().meals.map((meal) => meal.id)).size).toBe(3);

    await user.click(bottomNavigation().getByRole("link", { name: "Today" }));
    expect(
      (screen.getByLabelText("Choose a date") as HTMLInputElement).value,
    ).toBe("2026-12-31");
    await user.click(screen.getByLabelText("Options for Lemon chicken soup"));
    await user.click(
      screen.getByRole("button", { name: "Delete Lemon chicken soup" }),
    );
    expect(loadMeals().meals).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(loadMeals().meals.find((meal) => meal.id === originalId)?.note).toBe(
      "With crusty bread",
    );

    await user.click(screen.getByRole("button", { name: "Open settings" }));
    await user.click(screen.getByRole("button", { name: "Export data" }));
    expect(JSON.parse(await readBlob(backup!)).meals).toEqual(
      loadMeals().meals,
    );
    await user.click(bottomNavigation().getByRole("link", { name: "Today" }));
    app.unmount();
    render(<App />);
    expect(
      screen.getByRole("button", { name: "Edit Lemon chicken soup" }),
    ).toBeTruthy();
    expect(loadMeals().meals).toHaveLength(3);
  });

  it("adds directly to a chosen future date and returns to the current device day", async () => {
    const user = userEvent.setup();
    render(<App />);
    const future = addDays(todayKey(), 7);
    fireEvent.change(screen.getByLabelText("Choose a date"), {
      target: { value: future },
    });
    await user.click(screen.getByRole("button", { name: "Add dinner" }));
    const sheet = within(screen.getByRole("dialog"));
    expect((sheet.getByLabelText("Date") as HTMLInputElement).value).toBe(
      future,
    );
    expect(
      (sheet.getByRole("radio", { name: "Dinner" }) as HTMLInputElement)
        .checked,
    ).toBe(true);
    await user.type(sheet.getByLabelText(/Meal name/), "New Year noodles");
    await user.click(sheet.getByRole("button", { name: "Save meal" }));
    expect(loadMeals().meals[0]).toMatchObject({
      name: "New Year noodles",
      date: future,
      category: "dinner",
    });
    expect(
      (screen.getByLabelText("Choose a date") as HTMLInputElement).value,
    ).toBe(future);
    expect(
      screen.getByRole("button", { name: "Edit New Year noodles" }),
    ).toBeTruthy();
    await user.click(bottomNavigation().getByRole("link", { name: "Today" }));
    expect(
      (screen.getByLabelText("Choose a date") as HTMLInputElement).value,
    ).toBe(todayKey());
    expect(
      screen.queryByRole("button", { name: "Edit New Year noodles" }),
    ).toBeNull();
  });

  it("automatically matches kitchen ingredients, keeps only on request, and swaps a saved meal without losing its identity or note", async () => {
    const user = userEvent.setup();
    const app = render(<App />);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    await user.click(
      bottomNavigation().getByRole("link", { name: "My Kitchen" }),
    );
    await stock(user, ["Eggs", "Bread", "Cooking oil", "Water"]);
    const inventory = loadKitchen().snapshot.inventory;
    expect(inventory).toHaveLength(4);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    await user.click(bottomNavigation().getByRole("link", { name: "Today" }));
    const breakfast = within(screen.getByRole("region", { name: "Breakfast" }));
    expect(breakfast.getByText("Ready to make")).toBeTruthy();
    expect(loadMeals().meals).toEqual([]);
    await user.click(
      breakfast.getByRole("button", { name: "Keep breakfast suggestion" }),
    );
    const saved = loadMeals().meals[0];
    expect(saved).toMatchObject({
      name: "Eggs on toast",
      date: todayKey(),
      category: "breakfast",
      note: "",
    });
    await user.click(
      screen.getByRole("button", { name: `Edit ${saved.name}` }),
    );
    const editor = within(screen.getByRole("dialog"));
    await user.type(
      editor.getByLabelText(/A note to yourself/),
      "Keep this little note",
    );
    await user.click(editor.getByRole("button", { name: "Save meal" }));
    await user.click(
      screen.getByRole("button", { name: `Swap ${saved.name}` }),
    );
    const swap = within(screen.getByRole("dialog"));
    await user.click(swap.getByRole("radio", { name: /Boiled eggs & bread/ }));
    await user.click(swap.getByRole("button", { name: "This sounds good" }));
    expect(loadMeals().meals).toEqual([
      { ...saved, name: "Boiled eggs & bread", note: "Keep this little note" },
    ]);
    expect(loadKitchen().snapshot.inventory).toEqual(inventory);
    app.unmount();
    render(<App />);
    expect(
      screen.getByRole("button", { name: "Edit Boiled eggs & bread" }),
    ).toBeTruthy();
    expect(loadMeals().meals[0].id).toBe(saved.id);
    expect(loadKitchen().snapshot.inventory).toEqual(inventory);
  });

  it("keeps a newer category change from another tab when an older Swap sheet is saved", async () => {
    const user = userEvent.setup();
    render(<App />);
    await add(user, "My saved breakfast", "Breakfast", "Original note");
    const original = loadMeals().meals[0];
    await user.click(
      bottomNavigation().getByRole("link", { name: "My Kitchen" }),
    );
    await stock(user, ["Eggs", "Bread", "Cooking oil", "Water"]);
    await user.click(bottomNavigation().getByRole("link", { name: "Today" }));
    await user.click(
      screen.getByRole("button", { name: "Swap My saved breakfast" }),
    );
    const swap = within(screen.getByRole("dialog"));
    await user.click(swap.getByRole("radio", { name: /Boiled eggs & bread/ }));
    const latest = {
      ...original,
      name: "Other tab dinner",
      category: "dinner" as const,
      note: "Updated in another tab",
    };
    const oldValue = localStorage.getItem(STORAGE_KEY);
    const newValue = JSON.stringify({ version: 1, meals: [latest] });
    act(() => {
      localStorage.setItem(STORAGE_KEY, newValue);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STORAGE_KEY,
          oldValue,
          newValue,
          storageArea: localStorage,
        }),
      );
    });
    await user.click(swap.getByRole("button", { name: "This sounds good" }));
    expect(loadMeals().meals).toEqual([latest]);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(newValue);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain(
      "category changed in another tab",
    );
    expect(
      within(screen.getByRole("region", { name: "Dinner" })).getByRole(
        "button",
        { name: "Edit Other tab dinner" },
      ),
    ).toBeTruthy();
  });

  it("keeps the Week view after editing a saved meal and moving its date", async () => {
    const user = userEvent.setup();
    render(<App />);
    await add(user, "My week lunch", "Lunch", "Keep this note");
    const original = loadMeals().meals[0];
    await user.click(bottomNavigation().getByRole("link", { name: "Week" }));
    expect(new URLSearchParams(location.search).get("view")).toBe("week");
    await user.click(
      screen.getByRole("button", { name: "Edit My week lunch" }),
    );
    const editor = within(screen.getByRole("dialog"));
    await user.clear(editor.getByLabelText(/Meal name/));
    await user.type(editor.getByLabelText(/Meal name/), "My updated lunch");
    const nextDate = addDays(original.date, 1);
    fireEvent.change(editor.getByLabelText("Date"), {
      target: { value: nextDate },
    });
    await user.click(editor.getByRole("button", { name: "Save meal" }));
    expect(location.pathname).toBe("/planner");
    expect(new URLSearchParams(location.search).get("view")).toBe("week");
    expect(new URLSearchParams(location.search).get("date")).toBe(nextDate);
    expect(
      screen.getByRole("heading", { level: 1, name: /^This Week/ }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Edit My updated lunch" }),
    ).toBeTruthy();
    expect(loadMeals().meals).toEqual([
      { ...original, name: "My updated lunch", date: nextDate },
    ]);
  });

  it("shows missing essentials and prevents an incomplete idea from being kept", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(
      bottomNavigation().getByRole("link", { name: "My Kitchen" }),
    );
    await stock(user, ["Rice"]);
    await user.click(bottomNavigation().getByRole("link", { name: "Today" }));
    const lunch = within(screen.getByRole("region", { name: "Lunch" }));
    expect(lunch.getByText("A few things missing")).toBeTruthy();
    expect(lunch.getByText("Needs beans, water")).toBeTruthy();
    const keep = lunch.getByRole("button", {
      name: "Keep lunch suggestion",
    }) as HTMLButtonElement;
    expect(keep.disabled).toBe(true);
    await user.click(keep);
    expect(loadMeals().meals).toEqual([]);
    expect(
      screen.queryByRole("button", { name: "Keep breakfast suggestion" }),
    ).toBeNull();
    await user.click(
      bottomNavigation().getByRole("link", { name: "My Kitchen" }),
    );
    await stock(user, ["Beans", "Water"]);
    await user.click(bottomNavigation().getByRole("link", { name: "Today" }));
    const readyLunch = within(screen.getByRole("region", { name: "Lunch" }));
    expect(readyLunch.getByText("Ready to make")).toBeTruthy();
    expect(
      (
        readyLunch.getByRole("button", {
          name: "Keep lunch suggestion",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    await user.click(
      readyLunch.getByRole("button", { name: "Keep lunch suggestion" }),
    );
    expect(loadMeals().meals).toMatchObject([
      { name: "Rice & beans", category: "lunch" },
    ]);
  });

  it("generates seven days of persisted kitchen suggestions across a year boundary, preserves existing meals, and supports Undo", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 31, 12));
    const user = userEvent.setup();
    const app = render(<App />);
    await add(user, "My original dinner", "Dinner", "Keep this plan exactly");
    const original = loadMeals().meals[0];
    await user.click(
      bottomNavigation().getByRole("link", { name: "My Kitchen" }),
    );
    await stock(user, [
      "Rice",
      "Eggs",
      "Bread",
      "Cooking oil",
      "Water",
      "Tomatoes",
      "Onions",
      "Beans",
      "Plantain",
      "Palm oil",
      "Pepper",
    ]);
    const inventory = loadKitchen().snapshot.inventory;
    const previousPlans = loadKitchen().snapshot.plans;
    await user.click(bottomNavigation().getByRole("link", { name: "Week" }));
    await user.click(screen.getByRole("button", { name: "Plan my week" }));
    const planned = loadKitchen().snapshot.plans;
    const dates = weekDates("2026-12-31");
    expect(Object.keys(planned)).toEqual(dates);
    for (const date of dates) {
      for (const category of ["breakfast", "lunch", "dinner"] as const) {
        if (date === original.date && category === original.category) {
          expect(planned[date][category]).toBeUndefined();
        } else {
          expect(findRecipe(planned[date][category]!)?.categories).toContain(
            category,
          );
        }
      }
    }
    expect(loadMeals().meals).toEqual([original]);
    expect(loadKitchen().snapshot.inventory).toEqual(inventory);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(loadKitchen().snapshot.plans).toEqual(previousPlans);
    expect(loadMeals().meals).toEqual([original]);
    await user.click(screen.getByRole("button", { name: "Plan my week" }));
    const persistedPlans = loadKitchen().snapshot.plans;
    app.unmount();
    render(<App />);
    expect(loadKitchen().snapshot.plans).toEqual(persistedPlans);
    expect(loadKitchen().snapshot.inventory).toEqual(inventory);
    expect(loadMeals().meals).toEqual([original]);
    expect(
      screen.getByRole("button", { name: "Edit My original dinner" }),
    ).toBeTruthy();
  });

  it("marks ingredients unavailable, removes and undoes them, and preserves saved meals through refresh", async () => {
    const user = userEvent.setup();
    const app = render(<App />);
    await add(user, "My saved breakfast", "Breakfast", "Already planned");
    const originalBytes = localStorage.getItem(STORAGE_KEY);
    await user.click(
      bottomNavigation().getByRole("link", { name: "My Kitchen" }),
    );
    await stock(user, ["Eggs"]);
    await user.click(screen.getByRole("button", { name: "Eggs, available" }));
    expect(loadKitchen().snapshot.inventory).toEqual([
      { ingredientId: "eggs", available: false },
    ]);
    await user.click(screen.getByRole("button", { name: "Actions for Eggs" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Remove from My Kitchen",
      }),
    );
    expect(loadKitchen().snapshot.inventory).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(
      screen
        .getByRole("button", { name: "Eggs, unavailable" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    expect(loadKitchen().snapshot.inventory).toEqual([
      { ingredientId: "eggs", available: false },
    ]);
    await user.click(screen.getByRole("button", { name: "Actions for Eggs" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Remove from My Kitchen",
      }),
    );
    app.unmount();
    render(<App />);
    expect(loadKitchen().snapshot.inventory).toEqual([]);
    expect(
      screen.queryByRole("button", { name: "Eggs, available" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Eggs, unavailable" }),
    ).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(originalBytes);
    await stock(user, ["Eggs"]);
    expect(
      screen.getByRole("button", { name: "Eggs, available" }),
    ).toBeTruthy();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(originalBytes);
  });

  it("adds custom ingredients without meal categorisation and keeps legacy data, new kitchen data and meals in portable backups", async () => {
    const legacyFoods = {
      version: 1,
      customFoods: [
        {
          id: "legacy-food",
          name: "My old rice bowl",
          category: "lunch",
          detail: "Keep this old favourite",
        },
      ],
      favouriteIds: ["legacy-food"],
    };
    const oldBytes = JSON.stringify(legacyFoods);
    localStorage.setItem(FOODS_STORAGE_KEY, oldBytes);
    const user = userEvent.setup();
    let app = render(<App />);
    await user.click(
      bottomNavigation().getByRole("link", { name: "My Kitchen" }),
    );
    expect(
      screen.getByText(/Your previous foods and saved meals are preserved/),
    ).toBeTruthy();
    expect(loadKitchen().snapshot.inventory).toEqual([]);
    await user.click(
      screen.getByRole("button", { name: "Add a custom ingredient" }),
    );
    const custom = within(screen.getByRole("dialog"));
    expect(custom.queryByRole("radio")).toBeNull();
    await user.type(custom.getByLabelText("Ingredient name"), "Garden eggs");
    await user.click(custom.getByRole("button", { name: "Close sheet" }));
    expect(custom.getByText("Discard this ingredient?")).toBeTruthy();
    await user.click(custom.getByRole("button", { name: "Keep editing" }));
    expect(
      (custom.getByLabelText("Ingredient name") as HTMLInputElement).value,
    ).toBe("Garden eggs");
    await user.click(custom.getByRole("button", { name: "Add to My Kitchen" }));
    const kitchenSnapshot = loadKitchen().snapshot;
    expect(kitchenSnapshot.customIngredients).toMatchObject([
      { name: "Garden eggs" },
    ]);
    expect(kitchenSnapshot.inventory).toEqual([
      {
        ingredientId: kitchenSnapshot.customIngredients[0].id,
        available: true,
      },
    ]);
    expect(localStorage.getItem(FOODS_STORAGE_KEY)).toBe(oldBytes);
    app.unmount();
    app = render(<App />);
    await user.type(
      screen.getByRole("searchbox", { name: "Search ingredients" }),
      "Garden",
    );
    expect(
      screen
        .getByRole("button", { name: "Garden eggs, available" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    await user.click(bottomNavigation().getByRole("link", { name: "Today" }));
    await add(user, "Legacy tomato soup", "Lunch", "Preserve this too");
    const meals = loadMeals().meals;
    await user.click(screen.getByRole("button", { name: "Open settings" }));
    await user.click(screen.getByRole("button", { name: "Export data" }));
    const content = await readBlob(backup!);
    expect(JSON.parse(content)).toMatchObject({
      version: 1,
      meals,
      foods: legacyFoods,
      kitchen: kitchenSnapshot,
    });

    const replacement = {
      ...meals[0],
      id: "legacy-import",
      name: "Older backup soup",
    };
    const legacyFile = new File([createBackup([replacement])], "legacy.json", {
      type: "application/json",
    });
    Object.defineProperty(legacyFile, "text", {
      value: async () => createBackup([replacement]),
    });
    await user.upload(screen.getByLabelText("Restore JSON backup"), legacyFile);
    await user.click(
      await screen.findByRole("button", { name: "Restore this backup" }),
    );
    expect(loadMeals().meals).toEqual([replacement]);
    expect(loadKitchen().snapshot).toEqual(kitchenSnapshot);
    expect(localStorage.getItem(FOODS_STORAGE_KEY)).toBe(oldBytes);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(loadMeals().meals).toEqual(meals);
    expect(loadKitchen().snapshot).toEqual(kitchenSnapshot);

    app.unmount();
    localStorage.clear();
    window.history.replaceState(null, "", "/settings");
    app = render(<App />);
    const file = new File([content], "full-backup.json", {
      type: "application/json",
    });
    Object.defineProperty(file, "text", { value: async () => content });
    await user.upload(screen.getByLabelText("Restore JSON backup"), file);
    await user.click(
      await screen.findByRole("button", { name: "Restore this backup" }),
    );
    expect(loadMeals().meals).toEqual(meals);
    expect(loadFoods().snapshot).toEqual(legacyFoods);
    expect(loadKitchen().snapshot).toEqual(kitchenSnapshot);
    expect(localStorage.getItem(KITCHEN_STORAGE_KEY)).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(loadMeals().meals).toEqual([]);
    expect(loadFoods().snapshot.customFoods).toEqual([]);
    expect(loadKitchen().snapshot.inventory).toEqual([]);
    expect(loadKitchen().snapshot.customIngredients).toEqual([]);
    expect(loadKitchen().snapshot.plans).toEqual({});
  });
});
