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
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../src/App";
import { formatDate, todayKey, weekDates } from "../src/lib/dates";
import { loadMeals, STORAGE_KEY } from "../src/lib/meals";

beforeAll(() => {
  vi.stubGlobal("scrollTo", () => {});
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
});
beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: false,
    media,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
function navigation() {
  return within(screen.getByRole("navigation", { name: "Main navigation" }));
}
async function viewCategory(
  user: ReturnType<typeof userEvent.setup>,
  category: string,
) {
  await user.click(navigation().getByRole("link", { name: "My Foods" }));
  await user.click(
    within(screen.getByRole("group", { name: "Food categories" })).getByRole(
      "button",
      { name: category },
    ),
  );
  await user.click(
    screen.getByRole("button", {
      name: `View planned ${category.toLowerCase()}`,
    }),
  );
}

describe("production tomato navigation and preserved routes", () => {
  it("starts with a real empty Today and opens the new Monday-first Week without a reload", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(document.title).toBe("Today — On My Plate");
    expect(
      screen.getByRole("heading", { level: 1, name: /^Today/ }),
    ).toBeTruthy();
    expect(
      screen.getByText("Good food. One less thing to think about."),
    ).toBeTruthy();
    expect(screen.getAllByText("Nothing planned yet")).toHaveLength(3);
    expect(
      navigation()
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Today", "Week", "My Foods"]);
    expect(
      navigation()
        .getByRole("link", { name: "Today" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    await user.click(navigation().getByRole("link", { name: "Week" }));
    expect(window.location.pathname).toBe("/planner");
    expect(new URLSearchParams(location.search).get("view")).toBe("week");
    expect(
      screen.getByRole("heading", { level: 1, name: /^This Week/ }),
    ).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("main"));
    expect(
      navigation()
        .getByRole("link", { name: "Week" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      weekDates(todayKey()).map((date) =>
        screen.getByRole("region", {
          name: formatDate(date, {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          }),
        }),
      ),
    ).toHaveLength(7);
    expect(loadMeals().meals).toEqual([]);
  });

  it.each([
    {
      path: "/breakfast",
      heading: "Breakfast",
      category: "breakfast",
      radio: "Breakfast",
      add: "Add breakfast",
    },
    {
      path: "/lunch",
      heading: "Lunch",
      category: "lunch",
      radio: "Lunch",
      add: "Add lunch",
    },
    {
      path: "/dinner",
      heading: "Dinner",
      category: "dinner",
      radio: "Dinner",
      add: "Add dinner",
    },
    {
      path: "/snacks",
      heading: "Snacks",
      category: "snack",
      radio: "Snack",
      add: "Add snack",
    },
  ])(
    "preserves $path and its category defaults",
    async ({ path, heading, category, radio, add }) => {
      const user = userEvent.setup();
      window.history.replaceState(null, "", path);
      render(<App />);
      expect(
        screen.getByRole("heading", {
          level: 1,
          name: new RegExp(`^${heading}`),
        }),
      ).toBeTruthy();
      expect(
        navigation()
          .getByRole("link", { name: "My Foods" })
          .getAttribute("aria-current"),
      ).toBe("page");
      await user.click(screen.getAllByRole("button", { name: add })[0]);
      const dialog = within(screen.getByRole("dialog"));
      expect(
        (dialog.getByRole("radio", { name: radio }) as HTMLInputElement)
          .checked,
      ).toBe(true);
      expect((dialog.getByLabelText(/^Date/) as HTMLInputElement).value).toBe(
        todayKey(),
      );
      await user.type(
        dialog.getByLabelText(/Meal name/),
        `${heading} favourite`,
      );
      await user.click(dialog.getByRole("button", { name: "Save meal" }));
      expect(window.location.pathname).toBe(path);
      expect(loadMeals().meals).toMatchObject([
        { name: `${heading} favourite`, category, date: todayKey() },
      ]);
      expect(
        screen.getByRole("button", { name: `Edit ${heading} favourite` }),
      ).toBeTruthy();
    },
  );

  it("uses one existing plan across category, Today, and Week screens", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/breakfast");
    render(<App />);
    await user.click(
      screen.getAllByRole("button", { name: "Add breakfast" })[0],
    );
    const dialog = within(screen.getByRole("dialog"));
    await user.type(dialog.getByLabelText(/Meal name/), "Eggs on toast");
    await user.type(dialog.getByLabelText(/A note to yourself/), "With tea");
    await user.click(dialog.getByRole("button", { name: "Save meal" }));
    const original = loadMeals().meals[0];
    await user.click(navigation().getByRole("link", { name: "Today" }));
    const breakfast = within(screen.getByRole("region", { name: "Breakfast" }));
    expect(breakfast.getByText("Eggs on toast")).toBeTruthy();
    expect(screen.getByText("1 of 3 planned")).toBeTruthy();
    await user.click(
      breakfast.getByRole("button", { name: "Edit Eggs on toast" }),
    );
    const editor = within(screen.getByRole("dialog"));
    await user.clear(editor.getByLabelText(/Meal name/));
    await user.type(editor.getByLabelText(/Meal name/), "Eggs and avocado");
    await user.click(editor.getByRole("button", { name: "Save meal" }));
    await user.click(navigation().getByRole("link", { name: "Week" }));
    await user.click(
      screen.getByRole("button", { name: "Edit Eggs and avocado" }),
    );
    expect(
      (screen.getByLabelText(/A note to yourself/) as HTMLTextAreaElement)
        .value,
    ).toBe("With tea");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(loadMeals().meals[0].id).toBe(original.id);
    await viewCategory(user, "Lunch");
    expect(screen.queryByText("Eggs and avocado")).toBeNull();
    expect(screen.getByText("Nothing planned for today.")).toBeTruthy();
    await viewCategory(user, "Breakfast");
    expect(
      within(
        screen.getByRole("region", { name: "Today’s breakfast" }),
      ).getByText("Eggs and avocado"),
    ).toBeTruthy();
    expect(loadMeals().meals).toHaveLength(1);
  });

  it("restores the selected week across browser Back and Forward and preserves year-boundary navigation", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 31, 12));
    const user = userEvent.setup();
    render(<App />);
    await user.click(navigation().getByRole("link", { name: "Week" }));
    expect(new URLSearchParams(location.search).get("date")).toBe("2026-12-31");
    await user.click(screen.getByRole("button", { name: "Next week" }));
    expect(new URLSearchParams(location.search).get("date")).toBe("2027-01-07");
    expect(
      screen
        .getByRole("button", { name: "Thursday, January 7, 2027" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    act(() => window.history.back());
    await waitFor(() =>
      expect(new URLSearchParams(location.search).get("date")).toBe(
        "2026-12-31",
      ),
    );
    expect(
      screen
        .getByRole("button", { name: "Thursday, December 31, 2026" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    act(() => window.history.forward());
    await waitFor(() =>
      expect(new URLSearchParams(location.search).get("date")).toBe(
        "2027-01-07",
      ),
    );
    await user.click(navigation().getByRole("link", { name: "My Foods" }));
    act(() => window.history.back());
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { level: 1, name: /^This Week/ }),
      ).toBeTruthy(),
    );
    expect(new URLSearchParams(location.search).get("date")).toBe("2027-01-07");
    expect(new URLSearchParams(location.search).get("view")).toBe("week");
  });

  it("keeps old month/day links working and rejects invalid date/view query values", () => {
    window.history.replaceState(
      null,
      "",
      "/planner?date=2024-02-29&view=month",
    );
    const app = render(<App />);
    expect(
      screen.getByRole("tab", { name: "Month" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(screen.getByRole("heading", { name: "February 2024" })).toBeTruthy();
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2024-02-29");
    app.unmount();
    window.history.replaceState(
      null,
      "",
      "/planner?date=2026-02-30&view=missing",
    );
    render(<App />);
    expect(
      screen.getByRole("tab", { name: "Day" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe(todayKey());
  });

  it("opens My Foods as a full page, preserves category access, and reaches Settings from its header", async () => {
    const user = userEvent.setup();
    render(<App />);
    const foodsLink = navigation().getByRole("link", { name: "My Foods" });
    expect(foodsLink.getAttribute("href")).toBe("/meals");
    await user.click(foodsLink);
    expect(
      screen.getByRole("heading", { level: 1, name: /^My Foods/ }),
    ).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(foodsLink.getAttribute("aria-current")).toBe("page");
    const categories = within(
      screen.getByRole("group", { name: "Food categories" }),
    );
    expect(
      categories.getAllByRole("button").map((button) => button.textContent),
    ).toEqual(["Breakfast", "Lunch", "Dinner", "Snacks"]);
    await user.click(categories.getByRole("button", { name: "Snacks" }));
    await user.click(
      screen.getByRole("button", { name: "View planned snacks" }),
    );
    expect(location.pathname).toBe("/snacks");
    expect(
      screen.getByRole("heading", { level: 1, name: /^Snacks/ }),
    ).toBeTruthy();
    expect(
      navigation()
        .getByRole("link", { name: "My Foods" })
        .getAttribute("aria-current"),
    ).toBe("page");
    await user.click(screen.getByRole("button", { name: "Open settings" }));
    expect(
      screen.getByRole("heading", { level: 1, name: /^Settings/ }),
    ).toBeTruthy();
    expect(
      navigation()
        .getAllByRole("link")
        .every((link) => link.getAttribute("aria-current") === null),
    ).toBe(true);
    await user.click(navigation().getByRole("link", { name: "Week" }));
    expect(
      screen.getByRole("heading", { level: 1, name: /^This Week/ }),
    ).toBeTruthy();
    await user.click(navigation().getByRole("link", { name: "Today" }));
    expect(
      screen.getByRole("heading", { level: 1, name: /^Today/ }),
    ).toBeTruthy();
  });

  it("restores a selected Today date from a direct link, reload, and history", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/?date=2027-01-01");
    const app = render(<App />);
    expect(
      (screen.getByLabelText("Choose a date") as HTMLInputElement).value,
    ).toBe("2027-01-01");
    await user.click(screen.getByRole("button", { name: "Previous day" }));
    expect(
      (screen.getByLabelText("Choose a date") as HTMLInputElement).value,
    ).toBe("2026-12-31");
    act(() => window.history.back());
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Choose a date") as HTMLInputElement).value,
      ).toBe("2027-01-01"),
    );
    app.unmount();
    render(<App />);
    expect(
      (screen.getByLabelText("Choose a date") as HTMLInputElement).value,
    ).toBe("2027-01-01");
    await user.click(navigation().getByRole("link", { name: "Today" }));
    expect(
      (screen.getByLabelText("Choose a date") as HTMLInputElement).value,
    ).toBe(todayKey());
    expect(new URLSearchParams(location.search).get("date")).toBe(todayKey());
  });

  it("recovers unknown routes without losing meals", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/not-a-real-page");
    render(<App />);
    expect(
      screen.getByRole("heading", { level: 1, name: /^Page not found/ }),
    ).toBeTruthy();
    expect(screen.getByText("This plate is empty.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Back to Today" }));
    expect(location.pathname).toBe("/");
    expect(
      screen.getByRole("heading", { level: 1, name: /^Today/ }),
    ).toBeTruthy();
    expect(loadMeals().meals).toEqual([]);
  });
});
