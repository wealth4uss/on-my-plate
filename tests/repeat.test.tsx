// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RepeatMeal } from "../src/components/RepeatMeal";
import type { Meal } from "../src/lib/meals";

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
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const meal: Meal = {
  id: "original",
  name: "Rice and chicken",
  date: "2026-12-31",
  category: "dinner",
  note: "With vegetables",
};

describe("repeat on selected dates", () => {
  it("defaults to the next week across New Year and saves several selected dates", async () => {
    const user = userEvent.setup();
    const save = vi.fn();
    render(<RepeatMeal meal={meal} onClose={vi.fn()} onSave={save} />);
    expect(
      screen
        .getByRole("button", { name: /Repeat on .*January 7, 2027/ })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    await user.click(
      screen.getByRole("button", { name: /Repeat on .*January 8, 2027/ }),
    );
    await user.click(screen.getByRole("button", { name: "Next repeat month" }));
    await user.click(
      screen.getByRole("button", { name: /Repeat on .*February 1, 2027/ }),
    );
    await user.click(screen.getByRole("button", { name: "Repeat meal" }));
    expect(save).toHaveBeenCalledWith([
      "2027-01-07",
      "2027-01-08",
      "2027-02-01",
    ]);
    expect(meal.id).toBe("original");
    expect(meal.date).toBe("2026-12-31");
  });

  it("prevents repeating on the original date and validates an empty selection", async () => {
    const user = userEvent.setup();
    const save = vi.fn();
    render(<RepeatMeal meal={meal} onClose={vi.fn()} onSave={save} />);
    expect(
      (
        screen.getByRole("button", {
          name: /Repeat on .*December 31, 2026/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    await user.click(
      screen.getByRole("button", { name: "Remove January 7, 2027" }),
    );
    await user.click(screen.getByRole("button", { name: "Repeat meal" }));
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/at least one date/);
    await user.click(screen.getByRole("button", { name: "Next week" }));
    await user.click(screen.getByRole("button", { name: "Repeat meal" }));
    expect(save).toHaveBeenCalledWith(["2027-01-07"]);
  });

  it("keeps selection and shows parent validation errors", async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    render(
      <RepeatMeal
        meal={meal}
        onClose={close}
        onSave={() => "This plan needs recovery before saving."}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Repeat meal" }));
    expect(screen.getByRole("alert").textContent).toBe(
      "This plan needs recovery before saving.",
    );
    expect(
      screen.getByRole("button", { name: "Remove January 7, 2027" }),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(close).toHaveBeenCalledOnce();
  });

  it("handles the final supported calendar month without overflow", async () => {
    const user = userEvent.setup();
    const save = vi.fn();
    render(
      <RepeatMeal
        meal={{ ...meal, date: "9999-12-31" }}
        onClose={vi.fn()}
        onSave={save}
      />,
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Next repeat month",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Next week" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    await user.click(
      screen.getByRole("button", { name: /Repeat on .*December 30, 9999/ }),
    );
    await user.click(screen.getByRole("button", { name: "Repeat meal" }));
    expect(save).toHaveBeenCalledWith(["9999-12-30"]);
  });
});
