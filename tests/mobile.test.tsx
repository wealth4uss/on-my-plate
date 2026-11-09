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

    await user.click(
      bottomNavigation().getByRole("link", { name: "My Foods" }),
    );
    await user.click(
      within(screen.getByRole("group", { name: "Food categories" })).getByRole(
        "button",
        { name: "Lunch" },
      ),
    );
    await user.click(
      screen.getByRole("button", { name: "View planned lunch" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Use Lemon chicken soup again" }),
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

  it("uses selected favourites for suggestions, saves only on Keep, and swaps without losing the original identity or note", async () => {
    const user = userEvent.setup();
    const app = render(<App />);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    await user.click(
      bottomNavigation().getByRole("link", { name: "My Foods" }),
    );
    expect(screen.getByText("0 favourites")).toBeTruthy();
    await user.click(
      screen.getByRole("button", {
        name: "Avocado & eggs on toast, not a favourite",
      }),
    );
    await user.click(
      screen.getByRole("button", {
        name: "Berry overnight oats, not a favourite",
      }),
    );
    expect(loadFoods().snapshot.favouriteIds).toEqual([
      "avocado-toast",
      "berry-oats",
    ]);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    await user.click(bottomNavigation().getByRole("link", { name: "Today" }));
    await user.click(screen.getByRole("button", { name: "Suggest for today" }));
    expect(loadMeals().meals).toEqual([]);
    expect(
      screen.getByRole("button", { name: "Keep breakfast suggestion" }),
    ).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Keep breakfast suggestion" }),
    );
    const saved = loadMeals().meals[0];
    expect(loadMeals().meals).toHaveLength(1);
    expect(saved).toMatchObject({
      date: todayKey(),
      category: "breakfast",
      note: "",
    });
    expect(["Avocado & eggs on toast", "Berry overnight oats"]).toContain(
      saved.name,
    );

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
    const alternative =
      saved.name === "Avocado & eggs on toast"
        ? "Berry overnight oats"
        : "Avocado & eggs on toast";
    await user.click(
      swap.getByRole("radio", {
        name: new RegExp(alternative.replace(/[&]/g, "&")),
      }),
    );
    await user.click(swap.getByRole("button", { name: "This sounds good" }));
    expect(loadMeals().meals).toEqual([
      { ...saved, name: alternative, note: "Keep this little note" },
    ]);
    app.unmount();
    render(<App />);
    expect(
      screen.getByRole("button", { name: `Edit ${alternative}` }),
    ).toBeTruthy();
    expect(loadFoods().snapshot.favouriteIds).toEqual([
      "avocado-toast",
      "berry-oats",
    ]);
    expect(loadMeals().meals[0].id).toBe(saved.id);
  });

  it("plans a whole week from favourites, preserves existing records, provides Undo, and never duplicates a second run", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 31, 12));
    const user = userEvent.setup();
    render(<App />);
    await add(user, "My original dinner", "Dinner", "Keep this plan exactly");
    const original = loadMeals().meals[0];
    await user.click(
      bottomNavigation().getByRole("link", { name: "My Foods" }),
    );
    await user.click(
      screen.getByRole("button", {
        name: "Avocado & eggs on toast, not a favourite",
      }),
    );
    const categories = within(
      screen.getByRole("group", { name: "Food categories" }),
    );
    await user.click(categories.getByRole("button", { name: "Lunch" }));
    await user.click(
      screen.getByRole("button", {
        name: "Chicken & avocado rice bowl, not a favourite",
      }),
    );
    await user.click(categories.getByRole("button", { name: "Dinner" }));
    await user.click(
      screen.getByRole("button", {
        name: "Tomato & basil pasta, not a favourite",
      }),
    );
    await user.click(bottomNavigation().getByRole("link", { name: "Week" }));
    await user.click(screen.getByRole("button", { name: "Plan my week" }));
    const planned = loadMeals().meals;
    expect(planned).toHaveLength(21);
    expect(planned).toContainEqual(original);
    expect(new Set(planned.map((meal) => meal.id)).size).toBe(21);
    for (const date of weekDates("2026-12-31")) {
      expect(
        planned
          .filter((meal) => meal.date === date)
          .map((meal) => meal.category)
          .sort(),
      ).toEqual(["breakfast", "dinner", "lunch"]);
    }
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(loadMeals().meals).toEqual([original]);
    await user.click(screen.getByRole("button", { name: "Plan my week" }));
    const secondPlan = loadMeals().meals;
    await user.click(screen.getByRole("button", { name: "Plan my week" }));
    expect(loadMeals().meals).toEqual(secondPlan);
    expect(loadMeals().meals).toHaveLength(21);
    expect(loadMeals().meals.find((meal) => meal.id === original.id)).toEqual(
      original,
    );
  });

  it("persists custom foods and restores them with meals while keeping old meal-only backups compatible", async () => {
    const user = userEvent.setup();
    let app = render(<App />);
    await user.click(
      bottomNavigation().getByRole("link", { name: "My Foods" }),
    );
    await user.click(screen.getByRole("button", { name: "Add a custom food" }));
    const custom = within(screen.getByRole("dialog"));
    await user.type(
      custom.getByLabelText("Food name"),
      "Egusi soup & pounded yam",
    );
    await user.click(custom.getByRole("radio", { name: "Lunch" }));
    await user.click(custom.getByRole("button", { name: "Close dialog" }));
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Keep editing" }),
    );
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect((screen.getByLabelText("Food name") as HTMLInputElement).value).toBe(
      "Egusi soup & pounded yam",
    );
    await user.click(screen.getByRole("button", { name: "Add to My Foods" }));
    const foodSnapshot = loadFoods().snapshot;
    expect(foodSnapshot.customFoods).toMatchObject([
      { name: "Egusi soup & pounded yam", category: "lunch" },
    ]);
    expect(foodSnapshot.favouriteIds).toEqual([foodSnapshot.customFoods[0].id]);
    app.unmount();
    app = render(<App />);
    await user.type(
      screen.getByRole("searchbox", { name: "Search your foods" }),
      "Egusi",
    );
    expect(
      screen
        .getByRole("button", { name: "Egusi soup & pounded yam, favourite" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    await user.click(bottomNavigation().getByRole("link", { name: "Today" }));
    await user.click(screen.getByRole("button", { name: "Suggest for today" }));
    await user.click(
      screen.getByRole("button", { name: "Keep lunch suggestion" }),
    );
    const meals = loadMeals().meals;
    expect(meals).toMatchObject([
      { name: "Egusi soup & pounded yam", category: "lunch", date: todayKey() },
    ]);
    await user.click(screen.getByRole("button", { name: "Open settings" }));
    await user.click(screen.getByRole("button", { name: "Export data" }));
    const content = await readBlob(backup!);
    expect(JSON.parse(content)).toMatchObject({
      version: 1,
      meals,
      foods: foodSnapshot,
    });

    const replacement = {
      ...meals[0],
      id: "legacy-import",
      name: "Legacy tomato soup",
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
    expect(loadFoods().snapshot).toEqual(foodSnapshot);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(loadMeals().meals).toEqual(meals);
    expect(loadFoods().snapshot).toEqual(foodSnapshot);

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
    expect(loadFoods().snapshot).toEqual(foodSnapshot);
    expect(localStorage.getItem(FOODS_STORAGE_KEY)).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(loadMeals().meals).toEqual([]);
    expect(loadFoods().snapshot.customFoods).toEqual([]);
    expect(loadFoods().snapshot.favouriteIds).toEqual([]);
  });
});
