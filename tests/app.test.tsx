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
import { addDays, todayKey } from "../src/lib/dates";
import { createBackup, loadMeals, STORAGE_KEY } from "../src/lib/meals";
import type { Meal } from "../src/lib/meals";

let downloadedBlob: Blob | null = null;
let clickedDownload = "";

beforeAll(() => {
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
  await user.click(
    screen.getByRole("button", { name: "Add meal" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  await user.type(dialog.getByLabelText(/Meal name/), name);
  await user.click(dialog.getByRole("radio", { name: category }));
  if (date)
    fireEvent.change(dialog.getByLabelText(/^Date/), {
      target: { value: date },
    });
  if (note) await user.type(dialog.getByLabelText(/A note to yourself/), note);
  await user.click(dialog.getByRole("button", { name: "Add to my plate" }));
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
    expect(
      screen.getAllByText(
        /A good day starts here|A little midday pause|End the day deliciously|For the in-between/,
      ),
    ).toHaveLength(4);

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

    await user.click(
      screen.getByRole("button", { name: "Edit Toast and eggs details" }),
    );
    const dialog = within(screen.getByRole("dialog"));
    await user.clear(dialog.getByLabelText(/Meal name/));
    await user.type(dialog.getByLabelText(/Meal name/), "Avocado toast");
    await user.click(dialog.getByRole("button", { name: "Save changes" }));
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
    await user.click(
      screen.getByRole("button", { name: "Delete Roasted vegetables" }),
    );
    expect(
      screen.queryByRole("button", { name: "Edit Roasted vegetables" }),
    ).toBeNull();
    expect(storedMeals()).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(storedMeals()).toEqual([original]);
    expect(screen.getByText("Use the last carrots")).toBeTruthy();
  });

  it("copies from the weekly view and repeats the original exactly one week across a year boundary", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(user, "Jollof rice", "Dinner", "2026-12-31", "With plantain");
    const original = storedMeals()[0];
    await user.click(screen.getByRole("tab", { name: "This Week" }));
    await user.click(
      screen.getByRole("button", { name: "Copy Jollof rice to another day" }),
    );
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText(/^Date/), {
      target: { value: "2027-01-10" },
    });
    await user.click(dialog.getByRole("button", { name: "Copy meal" }));
    const copied = storedMeals().find((meal) => meal.date === "2027-01-10")!;
    expect(copied).toMatchObject({
      name: original.name,
      category: original.category,
      note: original.note,
    });
    expect(copied.id).not.toBe(original.id);
    expect(storedMeals()).toContainEqual(original);

    fireEvent.change(screen.getByLabelText("Jump to date"), {
      target: { value: "2026-12-31" },
    });
    await user.click(
      screen.getByRole("button", { name: "Repeat Jollof rice next week" }),
    );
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
      screen.getByRole("tab", { name: "Today" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(screen.getByText("1 meal planned")).toBeTruthy();
    expect(screen.getByLabelText("Jump to date").getAttribute("value")).toBe(
      "2027-01-07",
    );
  });

  it("navigates day, Monday-first week, and month views across month and year boundaries", async () => {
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

    await user.click(screen.getByRole("tab", { name: "This Week" }));
    const weeklyAdds = screen.getAllByRole("button", { name: /^Add meal for/ });
    expect(
      weeklyAdds.map((button) => button.getAttribute("aria-label")),
    ).toEqual([
      "Add meal for 2026-12-28",
      "Add meal for 2026-12-29",
      "Add meal for 2026-12-30",
      "Add meal for 2026-12-31",
      "Add meal for 2027-01-01",
      "Add meal for 2027-01-02",
      "Add meal for 2027-01-03",
    ]);
    await user.click(screen.getByRole("button", { name: "Next week" }));
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2027-01-07");
    await user.click(screen.getByRole("tab", { name: "This Month" }));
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
    await user.click(screen.getByRole("button", { name: "Back up & restore" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: /Download a backup/,
      }),
    );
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
    expect(screen.getByText("With bread")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(storedMeals()).toEqual([original]);

    await user.click(screen.getByRole("button", { name: "Back up & restore" }));
    await user.upload(
      screen.getByLabelText("Restore JSON backup"),
      uploadFile(createBackup([restored])),
    );
    await user.click(
      await screen.findByRole("button", { name: "Keep current plan" }),
    );
    expect(storedMeals()).toEqual([original]);
  });

  it("rejects malformed backup files without changing the current plan", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(user, "Porridge");
    const saved = localStorage.getItem(STORAGE_KEY);
    await user.click(screen.getByRole("button", { name: "Back up & restore" }));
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
    await user.click(
      screen.getByRole("button", { name: "Add meal" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe("{damaged-original");
    await user.click(
      screen.getByRole("button", { name: "Download original data" }),
    );
    expect(await blobText(downloadedBlob!)).toBe("{damaged-original");
    await user.click(
      screen.getByRole("button", { name: "Start fresh" }),
    );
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
    expect(screen.getByText("Changes kept in this tab")).toBeTruthy();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Download backup" }),
    );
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
    expect(screen.getByText("Changes kept in this tab")).toBeTruthy();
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
    await user.click(
      screen.getByRole("button", { name: "Add meal" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe("{corrupt-other-tab");
  });

  it("keeps the editing draft and reports a conflict if another tab deletes its meal", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addMeal(user, "Original lunch", "Lunch");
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
    await user.click(dialog.getByRole("button", { name: "Save changes" }));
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
    expect(
      screen.getByRole("heading", { name: "On the menu today." }),
    ).toBeTruthy();
    expect(addDays(todayKey(), 7)).toBe("2027-01-08");
  });
});
