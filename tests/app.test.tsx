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
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../src/App";
import { addDays, formatDate, todayKey, weekDates } from "../src/lib/dates";
import { createBackup, loadMeals, STORAGE_KEY } from "../src/lib/meals";
import type { Meal } from "../src/lib/meals";

let downloadedBlob: Blob | null = null;
let clickedDownload = "";

beforeAll(() => {
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: false,
    media,
    addEventListener() {},
    removeEventListener() {},
  }));
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value() {},
  });
  // jsdom does not implement the browser's native dialog or download surfaces.
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
      this.querySelector<HTMLElement>("[autofocus]")?.focus();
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
      downloadedBlob = blob;
      return "blob:on-my-plate-test";
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: () => {},
  });
});

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/planner?view=day");
  downloadedBlob = null;
  clickedDownload = "";
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clickedDownload = this.download;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function openOptions(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  await user.click(screen.getByLabelText(`Options for ${name}`));
}

async function openSettings(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Open settings" }));
}

async function openPlanner(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    within(
      screen.getByRole("navigation", { name: "Main navigation" }),
    ).getByRole("link", { name: "Week" }),
  );
}

function storedMeals() {
  return loadMeals().meals;
}

async function addMeal(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
  category = "Breakfast",
  date?: string,
  note?: string,
) {
  await user.click(screen.getByRole("button", { name: "Add meal" }));
  const dialog = within(screen.getByRole("dialog"));
  await user.type(dialog.getByLabelText(/Meal name/), name);
  await user.click(dialog.getByRole("radio", { name: category }));
  if (date)
    fireEvent.change(dialog.getByLabelText(/^Date/), {
      target: { value: date },
    });
  if (note) await user.type(dialog.getByLabelText(/A note to yourself/), note);
  await user.click(dialog.getByRole("button", { name: "Save meal" }));
  expect(screen.queryByRole("dialog")).toBeNull();
}

function uploadFile(content: string, filename = "meal-backup.json") {
  const file = new File([content], filename, { type: "application/json" });
  // Preserve real upload handling while providing the modern File.text API.
  Object.defineProperty(file, "text", { value: async () => content });
  return file;
}

async function blobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsText(blob);
  });
}

describe("meal planner integration", () => {
  it("starts empty, adds categories and notes, edits a meal, and persists after remount", async () => {
    const user = userEvent.setup();
    const app = render(<App />);
    expect(screen.getByText("0 meals planned")).toBeTruthy();
    expect(screen.getAllByText("Nothing planned yet")).toHaveLength(4);

    await addMeal(
      user,
      "Toast and eggs",
      "Breakfast",
      undefined,
      "With a cup of tea",
    );
    await addMeal(user, "Rice and beans", "Lunch");
    expect(storedMeals()).toMatchObject([
      {
        name: "Toast and eggs",
        category: "breakfast",
        date: todayKey(),
        note: "With a cup of tea",
      },
      { name: "Rice and beans", category: "lunch", date: todayKey(), note: "" },
    ]);

    await openOptions(user, "Toast and eggs");
    await user.click(
      screen.getByRole("button", { name: "Edit Toast and eggs details" }),
    );
    const dialog = within(screen.getByRole("dialog"));
    await user.clear(dialog.getByLabelText(/Meal name/));
    await user.type(dialog.getByLabelText(/Meal name/), "Avocado toast");
    await user.click(dialog.getByRole("button", { name: "Save meal" }));
    expect(document.activeElement).toBe(
      screen.getByLabelText("Options for Avocado toast"),
    );
    const originalId = storedMeals()[0].id;
    app.unmount();
    render(<App />);
    expect(
      screen.getByRole("button", { name: "Edit Avocado toast" }),
    ).toBeTruthy();
    expect(screen.getByText("With a cup of tea")).toBeTruthy();
    expect(storedMeals()[0].id).toBe(originalId);
    expect(screen.getByText("2 meals planned")).toBeTruthy();
  });

  it("deletes immediately and restores the exact meal with Undo", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(
      user,
      "Roasted vegetables",
      "Dinner",
      undefined,
      "Use the last carrots",
    );
    const original = storedMeals()[0];
    await openOptions(user, "Roasted vegetables");
    await user.click(
      screen.getByRole("button", { name: "Delete Roasted vegetables" }),
    );
    expect(
      screen.queryByRole("button", { name: "Edit Roasted vegetables" }),
    ).toBeNull();
    expect(storedMeals()).toEqual([]);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Undo" }),
    );
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(storedMeals()).toEqual([original]);
    expect(screen.getByText("Use the last carrots")).toBeTruthy();
  });

  it("copies from the weekly view and repeats the original exactly one week across a year boundary", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(user, "Jollof rice", "Dinner", "2026-12-31", "With plantain");
    const original = storedMeals()[0];
    await user.click(screen.getByRole("tab", { name: "Week" }));
    await openOptions(user, "Jollof rice");
    await user.click(
      screen.getByRole("button", { name: "Copy Jollof rice to another day" }),
    );
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText(/^Date/), {
      target: { value: "2027-01-10" },
    });
    await user.click(dialog.getByRole("button", { name: "Save meal" }));
    const copied = storedMeals().find((meal) => meal.date === "2027-01-10")!;
    expect(copied).toMatchObject({
      name: original.name,
      category: original.category,
      note: original.note,
    });
    expect(copied.id).not.toBe(original.id);
    expect(storedMeals()).toContainEqual(original);

    await user.click(screen.getByRole("button", { name: "Previous week" }));
    await user.click(
      screen.getByRole("button", { name: "Thursday, December 31, 2026" }),
    );
    await openOptions(user, "Jollof rice");
    await user.click(
      screen.getByRole("button", { name: "Repeat Jollof rice" }),
    );
    const repeatDialog = within(screen.getByRole("dialog"));
    expect(
      repeatDialog.getByRole("button", { name: /Remove January 7, 2027/ }),
    ).toBeTruthy();
    await user.click(repeatDialog.getByRole("button", { name: "Repeat meal" }));
    expect(storedMeals()).toHaveLength(3);
    const repeated = storedMeals().find((meal) => meal.date === "2027-01-07")!;
    expect(repeated).toMatchObject({
      name: original.name,
      category: original.category,
      note: original.note,
    });
    expect(new Set(storedMeals().map((meal) => meal.id)).size).toBe(3);
    await user.click(screen.getByRole("button", { name: "View" }));
    expect(
      screen.getByRole("tab", { name: "Day" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(screen.getByText("1 meal planned")).toBeTruthy();
    expect(screen.getByLabelText("Jump to date").getAttribute("value")).toBe(
      "2027-01-07",
    );
  });

  it("moves an existing meal without making a copy", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(
      user,
      "Vegetable stew",
      "Dinner",
      "2026-12-31",
      "Save a portion",
    );
    const original = storedMeals()[0];
    await openOptions(user, original.name);
    await user.click(
      screen.getByRole("button", { name: "Move Vegetable stew" }),
    );
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText(/^Date/), {
      target: { value: "2027-01-02" },
    });
    await user.click(dialog.getByRole("button", { name: "Save meal" }));
    expect(storedMeals()).toEqual([{ ...original, date: "2027-01-02" }]);
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2027-01-02");
    expect(
      screen.getByRole("button", { name: "Edit Vegetable stew" }),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Jump to date"), {
      target: { value: "2026-12-31" },
    });
    expect(
      screen.queryByRole("button", { name: "Edit Vegetable stew" }),
    ).toBeNull();
  });

  it("repeats a meal on multiple chosen dates and requires a selection", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(
      user,
      "Rice bowl",
      "Lunch",
      "2026-12-31",
      "With roasted squash",
    );
    const original = storedMeals()[0];
    await openOptions(user, original.name);
    await user.click(screen.getByRole("button", { name: "Repeat Rice bowl" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.click(
      dialog.getByRole("button", { name: "Remove January 7, 2027" }),
    );
    await user.click(dialog.getByRole("button", { name: "Repeat meal" }));
    expect(dialog.getByRole("alert").textContent).toBe(
      "Choose at least one date for this meal.",
    );
    expect(storedMeals()).toEqual([original]);
    await user.click(
      dialog.getByRole("button", {
        name: /Repeat on Saturday, January 9, 2027/,
      }),
    );
    await user.click(
      dialog.getByRole("button", {
        name: /Repeat on Tuesday, January 12, 2027/,
      }),
    );
    expect(
      dialog
        .getByRole("button", { name: /Repeat on Thursday, December 31, 2026/ })
        .getAttribute("disabled"),
    ).not.toBeNull();
    await user.click(dialog.getByRole("button", { name: "Repeat meal" }));
    expect(storedMeals().map((meal) => meal.date)).toEqual([
      "2026-12-31",
      "2027-01-09",
      "2027-01-12",
    ]);
    expect(new Set(storedMeals().map((meal) => meal.id)).size).toBe(3);
    expect(storedMeals().slice(1)).toMatchObject([
      { name: original.name, category: original.category, note: original.note },
      { name: original.name, category: original.category, note: original.note },
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("navigates days and Monday-first weeks while preserving old month links across calendar boundaries", async () => {
    const user = userEvent.setup();
    render(<App />);
    fireEvent.change(screen.getByLabelText("Jump to date"), {
      target: { value: "2026-12-31" },
    });
    await user.click(screen.getByRole("button", { name: "Next day" }));
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2027-01-01");
    await user.click(screen.getByRole("button", { name: "Previous day" }));
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2026-12-31");

    await user.click(screen.getByRole("tab", { name: "Week" }));
    const regions = screen.getAllByRole("region");
    expect(regions.map((region) => region.getAttribute("aria-label"))).toEqual(
      weekDates("2026-12-31").map((date) =>
        formatDate(date, {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
      ),
    );
    await user.click(screen.getByRole("button", { name: "Next week" }));
    expect(new URLSearchParams(location.search).get("date")).toBe("2027-01-07");
    act(() => {
      window.history.pushState(null, "", "/planner?date=2027-01-07&view=month");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2026-12-07");
    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2027-01-07");

    fireEvent.change(screen.getByLabelText("Jump to date"), {
      target: { value: "2024-01-31" },
    });
    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2024-02-29");
    const leapDay = screen.getByRole("button", {
      name: /February 29, 0 meals/,
    });
    await user.click(leapDay);
    await user.click(screen.getByRole("button", { name: "Add breakfast" }));
    expect(
      (
        within(screen.getByRole("dialog")).getByLabelText(
          /^Date/,
        ) as HTMLInputElement
      ).value,
    ).toBe("2024-02-29");
  });

  it("downloads valid JSON, restores it only after confirmation, and can undo the restore", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(user, "Fresh fruit", "Snack");
    const original = storedMeals()[0];
    await openSettings(user);
    await user.click(screen.getByRole("button", { name: /Export data/ }));
    expect(clickedDownload).toBe(`on-my-plate-${todayKey()}.json`);
    expect(downloadedBlob).toBeTruthy();
    expect(JSON.parse(await blobText(downloadedBlob!))).toMatchObject({
      version: 1,
      meals: [original],
    });

    const restored: Meal = {
      id: "restored-meal",
      name: "Tomato soup",
      category: "lunch",
      date: todayKey(),
      note: "With bread",
    };
    const chooseFile = vi.spyOn(
      screen.getByLabelText("Restore JSON backup"),
      "click",
    );
    await user.click(screen.getByRole("button", { name: /Import data/ }));
    expect(chooseFile).toHaveBeenCalledOnce();
    await user.upload(
      screen.getByLabelText("Restore JSON backup"),
      uploadFile(createBackup([restored])),
    );
    await screen.findByRole("button", { name: "Restore this backup" });
    expect(storedMeals()).toEqual([original]);
    await user.click(
      screen.getByRole("button", { name: "Restore this backup" }),
    );
    expect(storedMeals()).toEqual([restored]);
    await openPlanner(user);
    await user.click(screen.getByRole("button", { name: "Edit Tomato soup" }));
    expect(
      (screen.getByLabelText(/A note to yourself/) as HTMLTextAreaElement)
        .value,
    ).toBe("With bread");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(storedMeals()).toEqual([original]);

    await openSettings(user);
    await user.upload(
      screen.getByLabelText("Restore JSON backup"),
      uploadFile(createBackup([restored])),
    );
    await user.click(
      await screen.findByRole("button", { name: "Keep current plan" }),
    );
    expect(storedMeals()).toEqual([original]);
  });

  it("shows a disabled loading state while reading a backup and keeps the plan when import is cancelled", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(user, "Keep my breakfast", "Breakfast");
    const original = storedMeals();
    await openSettings(user);

    let resolveRead!: (text: string) => void;
    const pendingRead = new Promise<string>((resolve) => {
      resolveRead = resolve;
    });
    const file = new File(["pending"], "slow-backup.json", {
      type: "application/json",
    });
    Object.defineProperty(file, "text", { value: () => pendingRead });
    await user.upload(screen.getByLabelText("Restore JSON backup"), file);

    const loading = screen.getByRole("button", { name: /Reading backup…/ });
    expect((loading as HTMLButtonElement).disabled).toBe(true);
    expect(loading.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(storedMeals()).toEqual(original);

    const imported: Meal = {
      id: "import-after-reading",
      name: "A different meal",
      category: "dinner",
      date: todayKey(),
      note: "",
    };
    await act(async () => {
      resolveRead(createBackup([imported]));
      await pendingRead;
    });
    const confirmation = within(await screen.findByRole("dialog"));
    expect(
      confirmation.getByRole("button", { name: "Restore this backup" }),
    ).toBeTruthy();
    expect(storedMeals()).toEqual(original);
    await user.click(
      confirmation.getByRole("button", { name: "Keep current plan" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    const importButton = screen.getByRole("button", { name: /Import data/ });
    expect((importButton as HTMLButtonElement).disabled).toBe(false);
    expect(importButton.getAttribute("aria-busy")).toBe("false");
    expect(storedMeals()).toEqual(original);
  });

  it("rejects malformed backup files without changing the current plan", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(user, "Porridge");
    const saved = localStorage.getItem(STORAGE_KEY);
    await openSettings(user);
    await user.upload(
      screen.getByLabelText("Restore JSON backup"),
      uploadFile("{invalid"),
    );
    await screen.findByText(/This file is not valid JSON/);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(saved);
    expect(
      screen.queryByRole("button", { name: "Restore this backup" }),
    ).toBeNull();
  });

  it("protects corrupt original storage until the user explicitly starts fresh", async () => {
    const user = userEvent.setup();
    localStorage.setItem(STORAGE_KEY, "{damaged-original");
    render(<App />);
    expect(screen.getByText(/Your saved meals could not be read/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Add meal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe("{damaged-original");
    await user.click(
      screen.getByRole("button", { name: "Download original data" }),
    );
    expect(await blobText(downloadedBlob!)).toBe("{damaged-original");
    await user.click(screen.getByRole("button", { name: "Start fresh" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Start fresh",
      }),
    );
    expect(storedMeals()).toEqual([]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject({
      version: 1,
      meals: [],
    });
    await addMeal(user, "A fresh start");
    expect(storedMeals()[0].name).toBe("A fresh start");
  });

  it("keeps new meals in memory and warns clearly when browser saving fails", async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage blocked", "QuotaExceededError");
    });
    render(<App />);
    await addMeal(user, "Soup for tonight", "Dinner");
    expect(
      screen.getByRole("button", { name: "Edit Soup for tonight" }),
    ).toBeTruthy();
    expect(
      screen.getByText(/Your latest changes could not be saved/),
    ).toBeTruthy();
    expect(
      screen
        .getAllByRole("alert")
        .some((alert) =>
          alert.textContent?.includes("Your plan needs a backup."),
        ),
    ).toBe(true);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Download backup" }));
    expect(JSON.parse(await blobText(downloadedBlob!)).meals[0].name).toBe(
      "Soup for tonight",
    );
  });

  it("handles storage that cannot be read without preventing planning", async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Browser storage disabled", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Browser storage disabled", "SecurityError");
    });
    render(<App />);
    expect(screen.getByText(/Browser storage is unavailable/)).toBeTruthy();
    await addMeal(user, "A simple sandwich", "Lunch");
    expect(
      screen.getByRole("button", { name: "Edit A simple sandwich" }),
    ).toBeTruthy();
    expect(
      screen
        .getAllByRole("alert")
        .some((alert) =>
          alert.textContent?.includes("Your plan needs a backup."),
        ),
    ).toBe(true);
  });

  it("preserves the current in-memory plan if another tab writes corrupt storage", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(user, "Keep this dinner", "Dinner");
    localStorage.setItem(STORAGE_KEY, "{corrupt-other-tab");
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STORAGE_KEY,
          newValue: "{corrupt-other-tab",
          storageArea: localStorage,
        }),
      );
    });
    expect(
      screen.getByRole("button", { name: "Edit Keep this dinner" }),
    ).toBeTruthy();
    expect(screen.getByText(/Your saved meals could not be read/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Add meal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe("{corrupt-other-tab");
  });

  it("keeps the editing draft and reports a conflict if another tab deletes its meal", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(user, "Original lunch", "Lunch");
    await openOptions(user, "Original lunch");
    await user.click(
      screen.getByRole("button", { name: "Edit Original lunch details" }),
    );
    const dialog = within(screen.getByRole("dialog"));
    await user.clear(dialog.getByLabelText(/Meal name/));
    await user.type(dialog.getByLabelText(/Meal name/), "My updated lunch");
    localStorage.setItem(STORAGE_KEY, createBackup([]));
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STORAGE_KEY,
          newValue: createBackup([]),
          storageArea: localStorage,
        }),
      );
    });
    await user.click(dialog.getByRole("button", { name: "Save meal" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect((dialog.getByLabelText(/Meal name/) as HTMLInputElement).value).toBe(
      "My updated lunch",
    );
    expect(dialog.getByRole("alert").textContent).toContain(
      "removed in another tab",
    );
    expect(storedMeals()).toEqual([]);
  });

  it("updates the actual current date after midnight when the tab gains focus", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59));
    render(<App />);
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2026-12-31");
    vi.setSystemTime(new Date(2027, 0, 1, 0, 1));
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
      ).toBe("2027-01-01"),
    );
    expect(screen.getByText("A little plan for today.")).toBeTruthy();
    expect(addDays(todayKey(), 7)).toBe("2027-01-08");
  });
});
