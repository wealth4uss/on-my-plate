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
import { todayKey } from "../src/lib/dates";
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
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function mainNavigation() {
  return within(screen.getByRole("navigation", { name: "Main navigation" }));
}
function mobileNavigation() {
  return within(screen.getByRole("navigation", { name: "Mobile navigation" }));
}

describe("route-based personal workspace", () => {
  it("opens the empty overview by default and navigates to the real planner without a reload", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(window.location.pathname).toBe("/");
    expect(document.title).toBe("Overview — On My Plate");
    expect(
      screen.getByRole("heading", {
        name: /Good (morning|afternoon|evening)\./,
      }),
    ).toBeTruthy();
    expect(screen.getByText("A fresh day. An open plate.")).toBeTruthy();
    expect(
      mainNavigation()
        .getByRole("link", { name: "Overview" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    await user.click(mainNavigation().getByRole("link", { name: "Planner" }));
    expect(window.location.pathname).toBe("/planner");
    expect(
      screen.getByRole("heading", { name: "Planner", level: 1 }),
    ).toBeTruthy();
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe(todayKey());
    expect(document.activeElement).toBe(screen.getByRole("main"));
    expect(
      mainNavigation()
        .getByRole("link", { name: "Planner" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(screen.getByText("0 meals planned")).toBeTruthy();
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
    "loads $path directly and defaults new meals to its category",
    async ({ path, heading, category, radio, add }) => {
      const user = userEvent.setup();
      window.history.replaceState(null, "", path);
      render(<App />);
      expect(
        screen.getByRole("heading", { level: 1, name: heading }),
      ).toBeTruthy();
      expect(
        mainNavigation()
          .getByRole("link", { name: heading })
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
      await user.click(dialog.getByRole("button", { name: "Add to my plate" }));
      expect(window.location.pathname).toBe(path);
      expect(loadMeals().meals).toMatchObject([
        { name: `${heading} favourite`, category, date: todayKey() },
      ]);
      expect(
        screen.getByRole("button", { name: `Edit ${heading} favourite` }),
      ).toBeTruthy();
    },
  );

  it("reflects one shared plan across category, overview, and planner routes", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/breakfast");
    render(<App />);
    await user.click(
      screen.getAllByRole("button", { name: "Add breakfast" })[0],
    );
    const dialog = within(screen.getByRole("dialog"));
    await user.type(dialog.getByLabelText(/Meal name/), "Eggs on toast");
    await user.type(dialog.getByLabelText(/A note to yourself/), "With tea");
    await user.click(dialog.getByRole("button", { name: "Add to my plate" }));
    const id = loadMeals().meals[0].id;

    await user.click(mainNavigation().getByRole("link", { name: "Overview" }));
    const summary = within(
      screen.getByRole("region", { name: "On your plate today" }),
    );
    expect(summary.getByText("Eggs on toast")).toBeTruthy();
    expect(summary.getByText("1 meal")).toBeTruthy();
    await user.click(
      summary.getByRole("button", { name: /Breakfast.*Eggs on toast/ }),
    );
    expect(window.location.pathname).toBe("/breakfast");
    await user.click(
      screen.getByRole("button", { name: "Edit Eggs on toast" }),
    );
    const edit = within(screen.getByRole("dialog"));
    await user.clear(edit.getByLabelText(/Meal name/));
    await user.type(edit.getByLabelText(/Meal name/), "Eggs and avocado");
    await user.click(edit.getByRole("button", { name: "Save changes" }));

    await user.click(mainNavigation().getByRole("link", { name: "Planner" }));
    expect(
      screen.getByRole("button", { name: "Edit Eggs and avocado" }),
    ).toBeTruthy();
    expect(screen.getByText("With tea")).toBeTruthy();
    expect(loadMeals().meals[0].id).toBe(id);
    await user.click(mainNavigation().getByRole("link", { name: "Lunch" }));
    expect(screen.queryByText("Eggs and avocado")).toBeNull();
    expect(screen.getByText("Nothing planned for today.")).toBeTruthy();
    await user.click(mainNavigation().getByRole("link", { name: "Overview" }));
    expect(
      within(
        screen.getByRole("region", { name: "On your plate today" }),
      ).getByText("Eggs and avocado"),
    ).toBeTruthy();
    expect(loadMeals().meals).toHaveLength(1);
  });

  it("honours direct planner query URLs and restores route/view with browser back and forward", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(mainNavigation().getByRole("link", { name: "Planner" }));
    fireEvent.change(screen.getByLabelText("Jump to date"), {
      target: { value: "2027-01-01" },
    });
    await user.click(screen.getByRole("tab", { name: "Week" }));
    expect(new URLSearchParams(window.location.search).get("view")).toBe(
      "week",
    );
    act(() => {
      window.history.back();
    });
    await waitFor(() =>
      expect(
        screen
          .getByRole("tab", { name: "Today" })
          .getAttribute("aria-selected"),
      ).toBe("true"),
    );
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2027-01-01");
    act(() => {
      window.history.forward();
    });
    await waitFor(() =>
      expect(
        screen.getByRole("tab", { name: "Week" }).getAttribute("aria-selected"),
      ).toBe("true"),
    );

    await user.click(mainNavigation().getByRole("link", { name: "Dinner" }));
    expect(window.location.pathname).toBe("/dinner");
    act(() => {
      window.history.back();
    });
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { level: 1, name: "Planner" }),
      ).toBeTruthy(),
    );
    expect(
      screen.getByRole("tab", { name: "Week" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe("2027-01-01");
  });

  it("loads a month deep link and safely handles invalid date/view query values", () => {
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
      screen.getByRole("tab", { name: "Today" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(
      (screen.getByLabelText("Jump to date") as HTMLInputElement).value,
    ).toBe(todayKey());
  });

  it("offers mobile category navigation with current-page and expanded semantics", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(
      mobileNavigation()
        .getByRole("link", { name: "Overview" })
        .getAttribute("aria-current"),
    ).toBe("page");
    const mealsButton = mobileNavigation().getByRole("button", {
      name: "Meals",
    });
    expect(mealsButton.getAttribute("aria-expanded")).toBe("false");
    await user.click(mealsButton);
    expect(mealsButton.getAttribute("aria-expanded")).toBe("true");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getAllByRole("link")).toHaveLength(4);
    await user.click(dialog.getByRole("link", { name: "Snacks" }));
    expect(window.location.pathname).toBe("/snacks");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mealsButton.getAttribute("aria-expanded")).toBe("false");
    expect(mealsButton.getAttribute("aria-current")).toBe("page");
    expect(
      mainNavigation()
        .getByRole("link", { name: "Snacks" })
        .getAttribute("aria-current"),
    ).toBe("page");
    await user.click(
      mobileNavigation().getByRole("link", { name: "Settings" }),
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeTruthy();
    expect(
      mobileNavigation()
        .getByRole("link", { name: "Settings" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(mealsButton.getAttribute("aria-current")).toBeNull();
  });

  it("shows an unknown-route recovery page and returns to overview", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/not-a-real-page");
    render(<App />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeTruthy();
    expect(screen.getByText("This plate is empty.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Back to overview" }));
    expect(window.location.pathname).toBe("/");
    expect(
      screen.getByRole("heading", {
        name: /Good (morning|afternoon|evening)\./,
      }),
    ).toBeTruthy();
    expect(loadMeals().meals).toEqual([]);
  });
});
