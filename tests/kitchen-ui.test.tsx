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
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KitchenScreen, RecipeStatus } from "../shared/KitchenScreen";
import { INGREDIENTS, matchRecipe, RECIPES } from "../shared/kitchen";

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
beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("My Kitchen presentation", () => {
  it("searches catalogue aliases and changes availability without assigning a meal category", async () => {
    const user = userEvent.setup();
    const availability = vi.fn();
    const add = vi.fn(() => INGREDIENTS[0]);
    render(
      <KitchenScreen
        ingredients={INGREDIENTS}
        inventory={[
          {
            ingredient: INGREDIENTS[0],
            ingredientId: INGREDIENTS[0].id,
            available: true,
          },
        ]}
        onAdd={add}
        onAvailability={availability}
        onRemove={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Rice, available" }));
    expect(availability).toHaveBeenCalledWith("rice", false);
    await user.type(
      screen.getByRole("searchbox", { name: "Search ingredients" }),
      "agege",
    );
    await user.click(
      screen.getByRole("button", { name: "Add Bread to My Kitchen" }),
    );
    expect(add).toHaveBeenCalledWith("Bread");
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByText("Breakfast")).toBeNull();
  });

  it("uses a destructive action sheet to remove one ingredient and keeps custom drafts until explicitly discarded", async () => {
    const user = userEvent.setup();
    const remove = vi.fn();
    render(
      <KitchenScreen
        ingredients={INGREDIENTS}
        inventory={[
          { ingredient: INGREDIENTS[0], ingredientId: "rice", available: true },
        ]}
        onAdd={() => null}
        onAvailability={vi.fn()}
        onRemove={remove}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Actions for Rice" }));
    const actions = screen.getByRole("dialog", { name: "Rice" });
    const destructive = within(actions).getByRole("button", {
      name: "Remove from My Kitchen",
    });
    expect(destructive.className).toContain("kitchen-destructive");
    await user.click(destructive);
    expect(remove).toHaveBeenCalledExactlyOnceWith("rice");
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Add a custom ingredient" }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Ingredient name" }),
      "Garden eggs",
    );
    const unload = new Event("beforeunload", { cancelable: true });
    act(() => {
      window.dispatchEvent(unload);
    });
    expect(unload.defaultPrevented).toBe(true);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByRole("dialog", { name: "Add an ingredient" }),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(
      (
        screen.getByRole("textbox", {
          name: "Ingredient name",
        }) as HTMLInputElement
      ).value,
    ).toBe("Garden eggs");
    await user.click(screen.getByRole("button", { name: "Close sheet" }));
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("distinguishes missing required ingredients from optional extras", () => {
    const recipe = RECIPES.find((item) => item.id === "rice-beans")!;
    const { rerender } = render(
      <RecipeStatus match={matchRecipe(recipe, ["rice", "beans"])} />,
    );
    expect(screen.getByText("A few things missing")).toBeTruthy();
    expect(screen.getByText("Needs water")).toBeTruthy();
    rerender(
      <RecipeStatus match={matchRecipe(recipe, ["rice", "beans", "water"])} />,
    );
    expect(screen.getByText("Ready to make")).toBeTruthy();
    expect(
      screen.getByText(/Optional extras: onions, palm oil, salt/),
    ).toBeTruthy();
    expect(screen.queryByText(/^Needs/)).toBeNull();
  });
});
