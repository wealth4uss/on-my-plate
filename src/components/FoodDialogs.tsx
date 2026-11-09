import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Check, Plus } from "lucide-react";
import { Modal } from "./Modal";
import { categoryIcons, categoryLabels } from "./MealEditor";
import { CATEGORIES } from "../lib/meals";
import type { Category } from "../lib/meals";
import type { Food } from "../lib/foods";

export function SwapFood({
  category,
  foods,
  currentName,
  onClose,
  onSave,
}: {
  category: Category;
  foods: Food[];
  currentName?: string;
  onClose: () => void;
  onSave: (food: Food) => void;
}) {
  const choices = foods.filter((food) => food.category === category);
  const [selected, setSelected] = useState(
    () =>
      choices.find((food) => food.name === currentName)?.id ??
      choices[0]?.id ??
      "",
  );
  const id = useId();
  return (
    <Modal
      title={`Swap ${categoryLabels[category].toLowerCase()}`}
      subtitle="What sounds good instead?"
      onClose={onClose}
      className="tomato-food-sheet"
    >
      {choices.length ? (
        <>
          <div
            className="tomato-swap-options"
            role="radiogroup"
            aria-label={`${categoryLabels[category]} choices`}
          >
            {choices.map((food) => {
              const Icon = categoryIcons[category];
              return (
                <label
                  key={food.id}
                  className={`tomato-swap-option ${selected === food.id ? "selected" : ""}`}
                >
                  <input
                    name={`${id}-food`}
                    type="radio"
                    value={food.id}
                    checked={selected === food.id}
                    onChange={() => setSelected(food.id)}
                  />
                  <span className="tomato-swap-thumbnail">
                    {food.image ? (
                      <img src={food.image} alt="" />
                    ) : (
                      <Icon size={24} />
                    )}
                  </span>
                  <span>
                    <strong>{food.name}</strong>
                    <small>{food.detail}</small>
                  </span>
                  <i aria-hidden="true">
                    {selected === food.id && <Check size={14} />}
                  </i>
                </label>
              );
            })}
          </div>
          <button
            className="button primary tomato-wide-action"
            onClick={() => {
              const food = choices.find((item) => item.id === selected);
              if (food) onSave(food);
            }}
          >
            <Check size={19} />
            This sounds good
          </button>
          <button className="tomato-sheet-cancel" onClick={onClose}>
            Keep my current meal
          </button>
        </>
      ) : (
        <p>Choose a favourite in My Foods to see more options here.</p>
      )}
    </Modal>
  );
}

export function CustomFood({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (name: string, category: Category) => boolean;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("breakfast");
  const [error, setError] = useState("");
  const [discard, setDiscard] = useState(false);
  const keep = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  function requestClose() {
    if (name.trim()) setDiscard(true);
    else onClose();
  }
  useEffect(() => {
    if (discard) keep.current?.focus();
  }, [discard]);
  useEffect(() => {
    if (!name.trim()) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [name]);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Give your food a name.");
      input.current?.focus();
      return;
    }
    if (onSave(name.trim(), category)) onClose();
    else
      setError("Your food library needs attention. Your draft is still here.");
  }
  return (
    <Modal
      title="Something you love"
      subtitle="Add a favourite of your own."
      onClose={requestClose}
      className="tomato-food-sheet"
    >
      {discard ? (
        <div className="tomato-discard" role="alert">
          <h3>Keep your new food?</h3>
          <p>It hasn’t been added yet.</p>
          <button
            ref={keep}
            className="button primary tomato-wide-action"
            onClick={() => {
              setDiscard(false);
              requestAnimationFrame(() => input.current?.focus());
            }}
          >
            Keep editing
          </button>
          <button className="tomato-sheet-cancel" onClick={onClose}>
            Discard changes
          </button>
        </div>
      ) : (
        <form className="tomato-custom-form" onSubmit={submit} noValidate>
          <label htmlFor={`${id}-name`}>
            Food name
            <input
              ref={input}
              id={`${id}-name`}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              maxLength={200}
              placeholder="What do you love to eat?"
              autoComplete="off"
              required
              enterKeyHint="done"
            />
          </label>
          <fieldset>
            <legend>Feels right for</legend>
            <div className="tomato-custom-categories">
              {CATEGORIES.map((value) => {
                const Icon = categoryIcons[value];
                return (
                  <label
                    key={value}
                    className={category === value ? "selected" : ""}
                  >
                    <input
                      type="radio"
                      name={`${id}-category`}
                      value={value}
                      checked={category === value}
                      onChange={() => setCategory(value)}
                    />
                    <Icon size={19} />
                    <span>{categoryLabels[value]}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button primary tomato-wide-action" type="submit">
            <Plus size={19} />
            Add to My Foods
          </button>
          <p className="form-footnote">
            Saved on this device, ready for another day.
          </p>
        </form>
      )}
    </Modal>
  );
}
