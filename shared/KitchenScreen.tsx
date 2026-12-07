import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Leaf,
  MoreHorizontal,
  Plus,
  Search,
  ShoppingBasket,
  Trash2,
  X,
} from "lucide-react";
import type { Ingredient, RecipeMatch } from "./kitchen";
import "./kitchen.css";

const everydayIngredients = [
  "rice",
  "eggs",
  "yam",
  "beans",
  "tomatoes",
  "onions",
  "bread",
  "plantain",
  "vegetable-oil",
  "water",
  "pepper",
  "salt",
];
const everydayOrder = new Map(
  everydayIngredients.map((id, index) => [id, index]),
);

export interface KitchenInventoryItem {
  ingredient: Ingredient;
  ingredientId: string;
  available: boolean;
}
export interface KitchenScreenProps {
  ingredients: readonly Ingredient[];
  inventory: readonly KitchenInventoryItem[];
  onAdd: (name: string) => Ingredient | null;
  onAvailability: (id: string, available: boolean) => void;
  onRemove: (id: string) => void;
  migrationNotice?: string;
  onDialogChange?: (open: boolean) => void;
}

/** Shared presentation only: production and the preview supply separate stores. */
export function KitchenSheet({
  title,
  subtitle,
  children,
  onClose,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const id = useId();
  useLayoutEffect(() => {
    const sheet = dialog.current!;
    const viewport = window.visualViewport;
    const update = () => {
      const height = viewport?.height ?? window.innerHeight;
      const offset = viewport?.offsetTop ?? 0;
      sheet.style.setProperty("--kitchen-sheet-height", `${height}px`);
      sheet.style.setProperty(
        "--kitchen-sheet-bottom",
        `${Math.max(0, window.innerHeight - height - offset)}px`,
      );
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  useEffect(() => {
    const sheet = dialog.current!;
    const previous = document.activeElement as HTMLElement | null;
    const scroll = window.scrollY;
    const bodyStyle = document.body.getAttribute("style");
    Object.assign(document.body.style, {
      position: "fixed",
      top: `-${scroll}px`,
      width: "100%",
      overflow: "hidden",
    });
    sheet.showModal();
    sheet
      .querySelector<HTMLElement>("[data-kitchen-heading]")
      ?.focus({ preventScroll: true });
    return () => {
      sheet.close();
      if (bodyStyle === null) document.body.removeAttribute("style");
      else document.body.setAttribute("style", bodyStyle);
      if (scroll) window.scrollTo(0, scroll);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
      else
        document
          .querySelector<HTMLElement>(".preview-main")
          ?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="kitchen-sheet"
      aria-labelledby={`${id}-title`}
      aria-describedby={subtitle ? `${id}-description` : undefined}
      onCancel={(event) => {
        event.preventDefault();
        close.current();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          event.clientY < rect.top ||
          event.clientY > rect.bottom ||
          event.clientX < rect.left ||
          event.clientX > rect.right
        )
          close.current();
      }}
    >
      <div className="kitchen-sheet-handle" aria-hidden="true" />
      <header className="kitchen-sheet-header">
        <div>
          <h2 id={`${id}-title`} tabIndex={-1} data-kitchen-heading>
            {title}
          </h2>
          {subtitle && <p id={`${id}-description`}>{subtitle}</p>}
        </div>
        <button
          type="button"
          className="kitchen-icon-button"
          aria-label="Close sheet"
          onClick={() => close.current()}
        >
          <X size={20} />
        </button>
      </header>
      <div className="kitchen-sheet-body">{children}</div>
    </dialog>
  );
}

export function RecipeStatus({
  match,
  compact = false,
}: {
  match: RecipeMatch;
  compact?: boolean;
}) {
  return (
    <span
      className={`recipe-availability ${match.canPrepare ? "recipe-ready" : "recipe-missing"} ${compact ? "recipe-availability-compact" : ""}`}
    >
      <span className="recipe-availability-label">
        {match.canPrepare ? (
          <CheckCircle2 size={13} />
        ) : (
          <ShoppingBasket size={13} />
        )}
        {match.canPrepare ? "Ready to make" : "A few things missing"}
      </span>
      {!match.canPrepare && (
        <span className="recipe-availability-detail">
          Needs{" "}
          {match.missingIngredients
            .map((ingredient) => ingredient.name.toLocaleLowerCase())
            .join(", ")}
        </span>
      )}
      {!compact && match.canPrepare && match.optionalIngredients.length > 0 && (
        <span className="recipe-availability-detail">
          Optional extras:{" "}
          {match.optionalIngredients
            .map((ingredient) => ingredient.name.toLocaleLowerCase())
            .join(", ")}
        </span>
      )}
    </span>
  );
}

export function KitchenScreen({
  ingredients,
  inventory,
  onAdd,
  onAvailability,
  onRemove,
  migrationNotice,
  onDialogChange,
}: KitchenScreenProps) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [sheet, setSheet] = useState<
    { type: "add" } | { type: "actions"; item: KitchenInventoryItem } | null
  >(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [discard, setDiscard] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const dialogChanged = useRef(onDialogChange);
  dialogChanged.current = onDialogChange;
  const normalised = query.trim().toLocaleLowerCase();
  const matches = (ingredient: Ingredient) =>
    `${ingredient.name} ${(ingredient.aliases ?? []).join(" ")} ${ingredient.group ?? ""}`
      .toLocaleLowerCase()
      .includes(normalised);
  const selectedIds = new Set(inventory.map((item) => item.ingredientId));
  const selected = inventory.filter((item) => matches(item.ingredient));
  const catalogue = ingredients
    .filter(
      (ingredient) => !selectedIds.has(ingredient.id) && matches(ingredient),
    )
    .sort(
      (a, b) =>
        (everydayOrder.get(a.id) ?? everydayIngredients.length) -
        (everydayOrder.get(b.id) ?? everydayIngredients.length),
    );
  const shownCatalogue =
    normalised || showAll ? catalogue : catalogue.slice(0, 12);
  const availableCount = inventory.filter((item) => item.available).length;
  useEffect(() => {
    if (discard) keepEditing.current?.focus({ preventScroll: true });
  }, [discard]);
  useEffect(() => {
    dialogChanged.current?.(!!sheet);
    return () => dialogChanged.current?.(false);
  }, [!!sheet]);
  useEffect(() => {
    if (sheet?.type !== "add" || !name.trim()) return;
    const preventDiscard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", preventDiscard);
    return () => window.removeEventListener("beforeunload", preventDiscard);
  }, [sheet?.type, name]);
  function openAdd() {
    setName(query.trim());
    setError("");
    setDiscard(false);
    setSheet({ type: "add" });
  }
  function close() {
    if (sheet?.type === "add" && name.trim()) {
      setDiscard(true);
      return;
    }
    setSheet(null);
  }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Enter an ingredient name.");
      return;
    }
    if (!onAdd(name.trim())) {
      setError(
        "This ingredient could not be added. Check the saved-data notice and try again.",
      );
      return;
    }
    setSheet(null);
    setQuery("");
    setName("");
  }
  return (
    <div className="kitchen-screen">
      <div className="kitchen-search">
        <Search size={19} aria-hidden="true" />
        <input
          ref={search}
          type="search"
          aria-label="Search ingredients"
          placeholder="Rice, eggs, plantain…"
          value={query}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button
            type="button"
            className="kitchen-icon-button"
            aria-label="Clear ingredient search"
            onClick={() => {
              setQuery("");
              search.current?.focus();
            }}
          >
            <X size={16} />
          </button>
        )}
      </div>
      <div className="kitchen-summary">
        <span className="kitchen-summary-icon">
          <Leaf size={17} />
        </span>
        <p>
          <strong>
            {availableCount}{" "}
            {availableCount === 1 ? "ingredient" : "ingredients"} available
          </strong>
          <span>Only what you have. No quantities to track.</span>
        </p>
      </div>
      {migrationNotice && (
        <p className="kitchen-migration-note">{migrationNotice}</p>
      )}
      <section aria-labelledby="kitchen-inventory-heading">
        <div className="kitchen-section-heading">
          <h2 id="kitchen-inventory-heading">In your kitchen</h2>
          <span>
            {normalised
              ? `${selected.length} found`
              : `${inventory.length} added`}
          </span>
        </div>
        {selected.length ? (
          <div className="kitchen-list">
            {selected.map((item) => (
              <div
                className={`kitchen-row ${!item.available ? "kitchen-row-unavailable" : ""}`}
                key={item.ingredientId}
              >
                <button
                  type="button"
                  className="kitchen-select"
                  aria-label={`${item.ingredient.name}, ${item.available ? "available" : "unavailable"}`}
                  aria-pressed={item.available}
                  onClick={() =>
                    onAvailability(item.ingredientId, !item.available)
                  }
                >
                  <span
                    className={`kitchen-selection ${item.available ? "is-selected" : ""}`}
                    aria-hidden="true"
                  >
                    {item.available && <Check size={14} strokeWidth={3} />}
                  </span>
                  <span className="kitchen-row-copy">
                    <strong>{item.ingredient.name}</strong>
                    <small>
                      {item.available
                        ? "Available at home"
                        : "Not available right now"}
                    </small>
                  </span>
                </button>
                <button
                  type="button"
                  className="kitchen-icon-button kitchen-options"
                  aria-label={`Actions for ${item.ingredient.name}`}
                  onClick={() => setSheet({ type: "actions", item })}
                >
                  <MoreHorizontal size={21} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="kitchen-empty">
            <ShoppingBasket size={28} strokeWidth={1.5} />
            <h3>{normalised ? "Nothing here yet" : "What’s at home?"}</h3>
            <p>
              {normalised
                ? "Try the ingredient catalogue below."
                : "Add a few ingredients below. We’ll find the meals you can make with them."}
            </p>
          </div>
        )}
      </section>
      <section
        className="kitchen-catalogue"
        aria-labelledby="kitchen-catalogue-heading"
      >
        <div className="kitchen-section-heading">
          <h2 id="kitchen-catalogue-heading">
            {normalised ? "Ingredients to add" : "Add ingredients"}
          </h2>
          <span>
            {normalised ? `${catalogue.length} found` : "Everyday essentials"}
          </span>
        </div>
        {shownCatalogue.length ? (
          <div className="kitchen-list">
            {shownCatalogue.map((ingredient) => (
              <button
                key={ingredient.id}
                type="button"
                className="kitchen-catalogue-row"
                aria-label={`Add ${ingredient.name} to My Kitchen`}
                onClick={() => onAdd(ingredient.name)}
              >
                <span className="kitchen-add-circle">
                  <Plus size={17} />
                </span>
                <span>{ingredient.name}</span>
                <small>{ingredient.group}</small>
              </button>
            ))}
          </div>
        ) : (
          <p className="kitchen-no-results">
            {normalised
              ? "Can’t find it? Add your own ingredient."
              : "You’ve added everything in the catalogue."}
          </p>
        )}
        {!normalised && catalogue.length > 12 && (
          <button
            type="button"
            className="kitchen-see-all"
            aria-expanded={showAll}
            onClick={() => setShowAll(!showAll)}
          >
            {showAll
              ? "Show everyday essentials"
              : `See all ${catalogue.length} ingredients`}
            <ChevronRight size={16} className={showAll ? "is-expanded" : ""} />
          </button>
        )}
      </section>
      <button type="button" className="kitchen-add-custom" onClick={openAdd}>
        <Plus size={19} />
        Add a custom ingredient
      </button>
      <p className="kitchen-footnote">
        Tap a tick when something runs out. Your meal plans stay just as you
        saved them.
      </p>
      {sheet?.type === "actions" && (
        <KitchenSheet
          title={sheet.item.ingredient.name}
          subtitle="A little update to your kitchen."
          onClose={close}
        >
          <div className="kitchen-action-list">
            <button
              type="button"
              onClick={() => {
                onAvailability(sheet.item.ingredientId, !sheet.item.available);
                setSheet(null);
              }}
            >
              {sheet.item.available ? (
                <Circle size={20} />
              ) : (
                <CheckCircle2 size={20} />
              )}
              <span>
                {sheet.item.available ? "Mark unavailable" : "Mark available"}
              </span>
            </button>
            <button
              type="button"
              className="kitchen-destructive"
              onClick={() => {
                onRemove(sheet.item.ingredientId);
                setSheet(null);
              }}
            >
              <Trash2 size={20} />
              <span>Remove from My Kitchen</span>
            </button>
          </div>
          <p className="kitchen-sheet-note">
            Removing an ingredient won’t change meals already in your plan.
          </p>
          <button
            type="button"
            className="kitchen-secondary"
            onClick={() => setSheet(null)}
          >
            Cancel
          </button>
        </KitchenSheet>
      )}
      {sheet?.type === "add" && (
        <KitchenSheet
          title="Add an ingredient"
          subtitle="Just the name. We’ll take care of meal categories."
          onClose={close}
        >
          <form onSubmit={save} className="kitchen-add-form">
            <label htmlFor="kitchen-ingredient-name">Ingredient name</label>
            <input
              id="kitchen-ingredient-name"
              name="ingredient"
              value={name}
              maxLength={100}
              placeholder="For example, garden eggs"
              autoComplete="off"
              enterKeyHint="done"
              onChange={(event) => {
                setName(event.target.value);
                setError("");
                setDiscard(false);
              }}
              aria-invalid={!!error}
              aria-describedby={error ? "kitchen-ingredient-error" : undefined}
            />
            {error && (
              <p
                className="kitchen-form-error"
                id="kitchen-ingredient-error"
                role="alert"
              >
                {error}
              </p>
            )}
            {discard ? (
              <div className="kitchen-discard" role="alert">
                <p>Discard this ingredient?</p>
                <button
                  ref={keepEditing}
                  type="button"
                  onClick={() => setDiscard(false)}
                >
                  Keep editing
                </button>
                <button
                  type="button"
                  className="kitchen-destructive"
                  onClick={() => {
                    setName("");
                    setSheet(null);
                  }}
                >
                  Discard
                </button>
              </div>
            ) : (
              <div className="kitchen-form-actions">
                <button
                  type="button"
                  className="kitchen-secondary"
                  onClick={close}
                >
                  Cancel
                </button>
                <button type="submit" className="kitchen-primary">
                  Add to My Kitchen
                </button>
              </div>
            )}
          </form>
        </KitchenSheet>
      )}
    </div>
  );
}
