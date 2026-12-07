// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Blob as NodeBlob } from "node:buffer";
import { DesignPreview } from "../src/DesignPreview";
import { PREVIEW_FOODS_KEY, initialFoodLibrary } from "../src/foodLibrary";
import { PREVIEW_PLANS_KEY } from "../src/previewPlans";
import { PREVIEW_MEALS_KEY } from "../src/useKitchenMeals";
import { INGREDIENTS, RECIPES } from "../../shared/kitchen";
import { emptyKitchenSnapshot, PREVIEW_KITCHEN_STORAGE_KEY } from "../../src/lib/kitchenStorage";

const productionSentinels = {
  "on-my-plate:meals:v1": '{"version":1,"meals":[{"id":"existing-real-meal","name":"Do not change my meal","date":"2026-12-07","category":"breakfast","note":"Preserve this exactly"}]}',
  "on-my-plate:foods:v1": '{"version":1,"customFoods":[],"favouriteIds":[]}',
  "on-my-plate:theme:v1": "dark",
  "on-my-plate:kitchen:v1": "production kitchen must never be read or changed",
};
const today = "2026-12-07";
const previewTheme = "on-my-plate:design-preview:theme:v1";

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) { this.setAttribute("open", ""); },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) { this.removeAttribute("open"); },
  });
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${today}T12:00:00`));
  localStorage.clear();
  for (const [key, value] of Object.entries(productionSentinels)) localStorage.setItem(key, value);
  window.history.replaceState(null, "", "/#foods");
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false, media: query, addEventListener() {}, removeEventListener() {},
  }));
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value() {} });
});
afterEach(() => {
  cleanup();
  for (const [key, value] of Object.entries(productionSentinels)) expect(localStorage.getItem(key)).toBe(value);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

type User = ReturnType<typeof userEvent.setup>;
async function navigate(user: User, page: "Today" | "Week" | "My Kitchen") {
  await user.click(within(screen.getByRole("navigation", { name: "Main navigation" })).getByRole("link", { name: page }));
  await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: page === "Week" ? /^This Week/ : new RegExp(`^${page}`) })).toBeTruthy());
}
async function addCatalogue(user: User, name: string) {
  const search = screen.getByRole("searchbox", { name: "Search ingredients" });
  await user.clear(search);
  await user.type(search, name);
  await user.click(screen.getByRole("button", { name: `Add ${name} to My Kitchen` }));
  await user.clear(search);
}
async function remove(user: User, name: string) {
  await user.click(screen.getByRole("button", { name: `Actions for ${name}` }));
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove from My Kitchen" }));
}
function storedKitchen() { return JSON.parse(localStorage.getItem(PREVIEW_KITCHEN_STORAGE_KEY)!); }
function fillKitchen() {
  localStorage.setItem(PREVIEW_KITCHEN_STORAGE_KEY, JSON.stringify({
    ...emptyKitchenSnapshot(), inventory: INGREDIENTS.map(ingredient => ({ ingredientId: ingredient.id, available: true })),
  }));
}

describe("isolated My Kitchen user journeys", () => {
  it("adds and searches ingredients without meal categories, persists unavailable states, and deletes custom ingredients with Undo", async () => {
    const user = userEvent.setup();
    const mounted = render(<DesignPreview />);
    expect(screen.getByRole("heading", { level: 1, name: /^My Kitchen/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "My Foods" })).toBeNull();
    await addCatalogue(user, "Rice");
    await user.click(screen.getByRole("button", { name: "Add a custom ingredient" }));
    const sheet = within(screen.getByRole("dialog"));
    await user.type(sheet.getByRole("textbox", { name: "Ingredient name" }), "Grandma’s garden greens");
    expect(sheet.queryByRole("radiogroup")).toBeNull();
    await user.click(sheet.getByRole("button", { name: "Add to My Kitchen" }));
    expect(screen.getByRole("button", { name: "Grandma’s garden greens, available" }).getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Actions for Rice" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Mark unavailable" }));
    expect(screen.getByRole("button", { name: "Rice, unavailable" }).getAttribute("aria-pressed")).toBe("false");
    await remove(user, "Grandma’s garden greens");
    expect(storedKitchen().customIngredients).toEqual([]);
    expect(screen.queryByRole("button", { name: "Actions for Grandma’s garden greens" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Undo" }));
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(storedKitchen().customIngredients).toHaveLength(1);
    mounted.unmount();
    const restored = render(<DesignPreview />);
    expect(screen.getByRole("button", { name: "Rice, unavailable" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Grandma’s garden greens, available" })).toBeTruthy();
    await remove(user, "Grandma’s garden greens");
    restored.unmount();
    render(<DesignPreview />);
    expect(screen.queryByRole("button", { name: "Actions for Grandma’s garden greens" })).toBeNull();
    expect(storedKitchen().customIngredients).toEqual([]);
    expect(screen.getByRole("button", { name: "Rice, unavailable" })).toBeTruthy();
  });

  it("removes a built-in ingredient persistently, supports Undo, and lets it be re-added from the catalogue", async () => {
    const user = userEvent.setup();
    const mounted = render(<DesignPreview />);
    await addCatalogue(user, "Eggs");
    await remove(user, "Eggs");
    expect(storedKitchen().inventory).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("button", { name: "Eggs, available" })).toBeTruthy();
    await remove(user, "Eggs");
    mounted.unmount();
    render(<DesignPreview />);
    expect(screen.queryByRole("button", { name: "Eggs, available" })).toBeNull();
    await addCatalogue(user, "Eggs");
    expect(storedKitchen().inventory).toEqual([{ ingredientId: "eggs", available: true }]);
  });

  it("shows missing essentials, blocks keeping an unpreparable meal, and updates matches when inventory changes", async () => {
    const user = userEvent.setup();
    render(<DesignPreview />);
    await addCatalogue(user, "Bread");
    await addCatalogue(user, "Eggs");
    await navigate(user, "Today");
    const breakfast = within(screen.getByRole("region", { name: "Breakfast" }));
    await user.click(breakfast.getByRole("button", { name: "Swap breakfast suggestion" }));
    const swap = within(screen.getByRole("dialog"));
    await user.click(swap.getByRole("radio", { name: name => name.startsWith("Eggs on toast") }));
    expect(swap.getByText(/Needs cooking oil/)).toBeTruthy();
    await user.click(swap.getByRole("button", { name: "Use as an idea" }));
    expect(breakfast.getByRole("heading", { name: "Eggs on toast" })).toBeTruthy();
    expect((breakfast.getByRole("button", { name: "Keep breakfast suggestion" }) as HTMLButtonElement).disabled).toBe(true);
    expect(localStorage.getItem(PREVIEW_MEALS_KEY)).toBeNull();
    await navigate(user, "My Kitchen");
    await addCatalogue(user, "Cooking oil");
    await navigate(user, "Today");
    const ready = within(screen.getByRole("region", { name: "Breakfast" }));
    expect(ready.getByText("Ready to make")).toBeTruthy();
    await user.click(ready.getByRole("button", { name: "Keep breakfast suggestion" }));
    const saved = JSON.parse(localStorage.getItem(PREVIEW_MEALS_KEY)!);
    expect(saved.meals).toEqual([expect.objectContaining({ name: "Eggs on toast", date: today, category: "breakfast" })]);
    expect(storedKitchen().inventory.every((entry: { available: boolean }) => entry.available)).toBe(true);
  });

  it("preserves legacy scheduled food snapshots even when their library food had been removed, through week generation and refresh", async () => {
    const user = userEvent.setup();
    const library = { ...initialFoodLibrary(), removedBuiltinIds: ["avocado-toast"], favouriteIds: [] };
    const oldFoods = JSON.stringify(library);
    const oldPlans = JSON.stringify({ version: 1, plans: {
      [today]: { breakfast: { food: { id: "avocado-toast", name: "My saved family breakfast", category: "breakfast", detail: "Preserve this personal note" }, kept: true } },
    } });
    localStorage.setItem(PREVIEW_FOODS_KEY, oldFoods);
    localStorage.setItem(PREVIEW_PLANS_KEY, oldPlans);
    fillKitchen();
    const mounted = render(<DesignPreview />);
    expect(screen.getByText(/Your previous foods and suggestions are preserved/)).toBeTruthy();
    await remove(user, "Rice");
    await navigate(user, "Today");
    expect(within(screen.getByRole("region", { name: "Breakfast" })).getByRole("heading", { name: "My saved family breakfast" })).toBeTruthy();
    await navigate(user, "Week");
    await user.click(screen.getByRole("button", { name: "Plan my week" }));
    await user.click(screen.getByRole("button", { name: `Keep lunch suggestion on ${today}` }));
    const saved = JSON.parse(localStorage.getItem(PREVIEW_MEALS_KEY)!);
    expect(saved.meals).toContainEqual({ id: `legacy-preview-${today}-breakfast`, name: "My saved family breakfast", category: "breakfast", date: today, note: "Preserve this personal note" });
    expect(localStorage.getItem(PREVIEW_FOODS_KEY)).toBe(oldFoods);
    expect(localStorage.getItem(PREVIEW_PLANS_KEY)).toBe(oldPlans);
    mounted.unmount();
    window.history.replaceState(null, "", "/#today");
    render(<DesignPreview />);
    expect(within(screen.getByRole("region", { name: "Breakfast" })).getByRole("heading", { name: "My saved family breakfast" })).toBeTruthy();
  });

  it("generates and swaps a seven-day recipe plan, then restores suggestions and kept meals after reload without consuming ingredients", async () => {
    const user = userEvent.setup();
    fillKitchen();
    const mounted = render(<DesignPreview />);
    await navigate(user, "Week");
    await user.click(screen.getByRole("button", { name: "Plan my week" }));
    const generated = storedKitchen();
    expect(Object.keys(generated.plans)).toHaveLength(7);
    expect(screen.getAllByRole("region")).toHaveLength(7);
    const firstRecipe = generated.plans[today].breakfast;
    const alternate = RECIPES.find(recipe => recipe.categories.includes("breakfast") && recipe.id !== firstRecipe)!;
    await user.click(screen.getByRole("button", { name: `Swap breakfast suggestion on ${today}` }));
    const swap = within(screen.getByRole("dialog"));
    await user.click(swap.getByRole("radio", { name: name => name.startsWith(alternate.name) }));
    await user.click(swap.getByRole("button", { name: "This sounds good" }));
    expect(storedKitchen().plans[today].breakfast).toBe(alternate.id);
    await user.click(screen.getByRole("button", { name: `Keep breakfast suggestion on ${today}` }));
    const saved = JSON.parse(localStorage.getItem(PREVIEW_MEALS_KEY)!);
    expect(saved.meals).toContainEqual(expect.objectContaining({ name: alternate.name, date: today, category: "breakfast" }));
    const beforeReload = storedKitchen();
    expect(beforeReload.inventory).toEqual(generated.inventory);
    mounted.unmount();
    render(<DesignPreview />);
    expect(storedKitchen()).toEqual(beforeReload);
    expect(screen.getByRole("button", { name: `Edit ${alternate.name}` })).toBeTruthy();
    expect(screen.getAllByRole("region")).toHaveLength(7);
  });

  it("protects unsaved custom ingredient text and persists both light and dark appearance only in the preview", async () => {
    const user = userEvent.setup();
    const mounted = render(<DesignPreview />);
    await user.click(screen.getByRole("button", { name: "Add a custom ingredient" }));
    const add = within(screen.getByRole("dialog"));
    await user.type(add.getByRole("textbox", { name: "Ingredient name" }), "Unsaved garden produce");
    await user.click(add.getByRole("button", { name: "Cancel" }));
    await user.click(add.getByRole("button", { name: "Keep editing" }));
    expect((add.getByRole("textbox", { name: "Ingredient name" }) as HTMLInputElement).value).toBe("Unsaved garden produce");
    await user.click(add.getByRole("button", { name: "Cancel" }));
    await user.click(add.getByRole("button", { name: "Discard" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Open settings" }));
    await user.click(screen.getByRole("button", { name: "Dark" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(previewTheme)).toBe("dark");
    mounted.unmount();
    const dark = render(<DesignPreview />);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("button", { name: "Dark" }).getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Light" }));
    dark.unmount();
    render(<DesignPreview />);
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem(previewTheme)).toBe("light");
  });

  it.each(["current", "legacy"] as const)("exports unreadable %s meal data with the exact source key and original bytes for recovery", async source => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.stubGlobal("Blob", NodeBlob);
    const corrupt = "{original unreadable meal bytes 🔐";
    const key = source === "current" ? PREVIEW_MEALS_KEY : PREVIEW_PLANS_KEY;
    localStorage.setItem(key, corrupt);
    localStorage.setItem(PREVIEW_FOODS_KEY, "unreadable original food library bytes");
    let exported: Blob | undefined;
    vi.stubGlobal("URL", class extends URL {
      static createObjectURL(blob: Blob) { exported = blob; return "blob:preview-test-backup"; }
      static revokeObjectURL() {}
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<DesignPreview />);
    fireEvent.click(screen.getByRole("button", { name: "Open settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Export data" }));
    expect(exported).toBeDefined();
    const backup = JSON.parse(await exported!.text());
    expect(backup.preview).toBe(true);
    expect(backup.unreadablePreviewMeals).toEqual({ key, content: corrupt });
    expect(backup.legacyPreviewData[PREVIEW_FOODS_KEY]).toBe("unreadable original food library bytes");
    expect(localStorage.getItem(key)).toBe(corrupt);
    act(() => { vi.advanceTimersByTime(1000); });
  });
});
