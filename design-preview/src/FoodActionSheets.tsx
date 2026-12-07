import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Check,
  Coffee,
  Cookie,
  Edit3,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
} from "lucide-react";
import type { Food, FoodCategory } from "./model";
import { categoryLabels } from "./model";
import { PreviewSheet } from "./PreviewSheet";
import "./food-actions.css";

const categories = [
  { id: "breakfast", Icon: Coffee },
  { id: "lunch", Icon: Sun },
  { id: "dinner", Icon: Moon },
  { id: "snacks", Icon: Cookie },
] as const;

function FoodThumbnail({ food }: { food: Food }) {
  const Icon = categories.find(
    (category) => category.id === food.category,
  )!.Icon;
  return (
    <span className="food-action-thumbnail" aria-hidden="true">
      <Icon size={23} strokeWidth={1.7} />
      {food.image && (
        <img
          src={food.image}
          alt=""
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      )}
    </span>
  );
}

export function FoodActions({
  food,
  isBuiltin,
  onEdit,
  onRemove,
  onClose,
}: {
  food: Food;
  isBuiltin: boolean;
  onEdit: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  return (
    <PreviewSheet
      title={food.name}
      subtitle={categoryLabels[food.category]}
      onClose={onClose}
    >
      <div className="food-action-summary">
        <FoodThumbnail food={food} />
        <div>
          <span>
            {isBuiltin
              ? "A built-in option, made yours"
              : "One of your own favourites"}
          </span>
          <p>{food.detail}</p>
        </div>
      </div>
      <div
        className="food-action-group"
        role="group"
        aria-label={`Actions for ${food.name}`}
      >
        <button className="food-action-row" type="button" onClick={onEdit}>
          <span className="food-action-icon">
            <Edit3 size={20} />
          </span>
          <span>
            <strong>Edit food</strong>
            <small>Change its name or category</small>
          </span>
        </button>
        <button
          className="food-action-row food-action-destructive"
          type="button"
          onClick={onRemove}
        >
          <span className="food-action-icon">
            <Trash2 size={20} />
          </span>
          <span>
            <strong>
              {isBuiltin ? "Remove from My Foods" : "Delete food"}
            </strong>
            <small>
              {isBuiltin
                ? "Leave it out of future suggestions"
                : "Remove this custom food from your library"}
            </small>
          </span>
        </button>
      </div>
      <p className="food-action-footnote">
        Meals already on your plan stay exactly as they are.
      </p>
      <button className="food-action-cancel" type="button" onClick={onClose}>
        Cancel
      </button>
    </PreviewSheet>
  );
}

export function EditFoodSheet({
  food,
  onSave,
  onClose,
}: {
  food: Food;
  onSave: (name: string, category: FoodCategory) => string | void;
  onClose: () => void;
}) {
  const [name, setName] = useState(food.name);
  const [category, setCategory] = useState<FoodCategory>(food.category);
  const [error, setError] = useState("");
  const [discard, setDiscard] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const lastField = useRef<HTMLElement | null>(null);
  const id = useId();
  const dirty = name !== food.name || category !== food.category;

  useEffect(() => {
    if (discard) keepEditing.current?.focus();
  }, [discard]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function requestClose() {
    if (dirty) setDiscard(true);
    else onClose();
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Give your food a name before saving.");
      nameInput.current?.focus();
      return;
    }
    const failure = onSave(name.trim(), category);
    if (failure) setError(failure);
    else onClose();
  }

  return (
    <PreviewSheet
      title={discard ? "Keep your changes?" : "Edit food"}
      subtitle={
        discard
          ? "Your food hasn’t been updated yet."
          : "A little more your taste."
      }
      onClose={requestClose}
    >
      {discard ? (
        <div
          className="food-edit-discard"
          role="alert"
          aria-label="Unsaved food changes"
        >
          <button
            ref={keepEditing}
            className="preview-primary"
            type="button"
            onClick={() => {
              setDiscard(false);
              requestAnimationFrame(() =>
                (lastField.current?.isConnected
                  ? lastField.current
                  : nameInput.current
                )?.focus({ preventScroll: true }),
              );
            }}
          >
            Keep editing
          </button>
          <button
            className="food-action-cancel food-action-destructive"
            type="button"
            onClick={onClose}
          >
            Discard changes
          </button>
        </div>
      ) : (
        <form
          className="food-edit-form"
          onSubmit={submit}
          noValidate
          onFocus={(event) => {
            if (event.target instanceof HTMLInputElement)
              lastField.current = event.target;
          }}
        >
          <label className="food-edit-name" htmlFor={`${id}-name`}>
            Food name
            <input
              ref={nameInput}
              id={`${id}-name`}
              type="text"
              name="food-name"
              autoComplete="off"
              maxLength={200}
              required
              value={name}
              placeholder="Something you love to eat"
              enterKeyHint="done"
              aria-invalid={!!error && !name.trim()}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
            />
          </label>
          <fieldset className="food-edit-category">
            <legend>Category</legend>
            <div>
              {categories.map(({ id: value, Icon }) => (
                <label
                  key={value}
                  className={category === value ? "selected" : ""}
                >
                  <input
                    type="radio"
                    name={`${id}-category`}
                    value={value}
                    checked={category === value}
                    onChange={() => {
                      setCategory(value);
                      setError("");
                    }}
                  />
                  <Icon size={21} strokeWidth={1.7} />
                  <span>{categoryLabels[value]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {error && (
            <p className="food-edit-error" id={`${id}-error`} role="alert">
              {error}
            </p>
          )}
          <p className="food-action-footnote">
            This updates My Foods and future suggestions. Meals already on your
            plan stay unchanged.
          </p>
          <button className="preview-primary" type="submit">
            <Check size={19} />
            Save changes
          </button>
          <button
            className="food-action-cancel"
            type="button"
            onClick={requestClose}
          >
            Cancel
          </button>
        </form>
      )}
    </PreviewSheet>
  );
}

export function RemovedFoodsSheet({
  foods,
  onRestore,
  onClose,
}: {
  foods: Food[];
  onRestore: (id: string) => void;
  onClose: () => void;
}) {
  const firstRestore = useRef<HTMLButtonElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  const restoring = useRef(false);
  useEffect(() => {
    if (!restoring.current) return;
    restoring.current = false;
    (firstRestore.current ?? done.current)?.focus({ preventScroll: true });
  }, [foods.length]);
  return (
    <PreviewSheet
      title="Removed foods"
      subtitle="Bring an option back whenever you like."
      onClose={onClose}
    >
      {foods.length ? (
        <div className="food-restore-group">
          {foods.map((food, index) => (
            <div className="food-restore-row" key={food.id}>
              <FoodThumbnail food={food} />
              <div>
                <strong>{food.name}</strong>
                <span>{categoryLabels[food.category]}</span>
              </div>
              <button
                ref={index === 0 ? firstRestore : undefined}
                className="food-restore-button"
                type="button"
                aria-label={`Restore ${food.name}`}
                onClick={() => {
                  restoring.current = true;
                  onRestore(food.id);
                }}
              >
                <RotateCcw size={16} />
                <span>Restore</span>
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="food-restore-empty" role="status">
          <span>
            <Check size={24} />
          </span>
          <h3>Everything’s back.</h3>
          <p>Your built-in foods are ready to choose from again.</p>
        </div>
      )}
      <p className="food-action-footnote">
        Restored foods return to My Foods. Your scheduled meals are unchanged.
      </p>
      <button
        ref={done}
        className="food-action-cancel"
        type="button"
        onClick={onClose}
      >
        Done
      </button>
    </PreviewSheet>
  );
}
