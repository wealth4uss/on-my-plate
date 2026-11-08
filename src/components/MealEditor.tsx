import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowUpRight, Check, Coffee, Moon, Sun, Cookie } from "lucide-react";
import type { Category, Meal } from "../lib/meals";
import { CATEGORIES } from "../lib/meals";
import { isDateKey } from "../lib/dates";
import { Modal } from "./Modal";

export const categoryLabels: Record<Category, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};
export const categoryIcons = {
  breakfast: Coffee,
  lunch: Sun,
  dinner: Moon,
  snack: Cookie,
};

export interface EditorState {
  meal?: Meal;
  date: string;
  category: Category;
  copy?: boolean;
  move?: boolean;
}

export function MealEditor({
  editor,
  onClose,
  onSave,
}: {
  editor: EditorState;
  onClose: () => void;
  onSave: (meal: Meal, isNew: boolean) => string | void;
}) {
  const [name, setName] = useState(editor.meal?.name ?? "");
  const [date, setDate] = useState(editor.date);
  const [category, setCategory] = useState(editor.category);
  const [note, setNote] = useState(editor.meal?.note ?? "");
  const [error, setError] = useState("");
  const editing = !!editor.meal && !editor.copy;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Give your meal a name to save it.");
      return;
    }
    if (!isDateKey(date)) {
      setError("Choose a valid date between years 0001 and 9999.");
      return;
    }
    const failure = onSave(
      {
        id: editing ? editor.meal!.id : crypto.randomUUID(),
        name: name.trim(),
        date,
        category,
        note: note.trim(),
      },
      !editing,
    );
    if (failure) setError(failure);
  }
  return (
    <Modal
      title={
        editor.move
          ? "Move your meal."
          : editor.copy
            ? "A good meal, again."
            : editing
              ? "A little change of plan."
              : "What sounds good?"
      }
      subtitle={
        editor.move
          ? "Move your meal."
          : editor.copy
            ? "Keep the original and make a little room for it on another day."
            : "Something you love. Something easy. Make it yours."
      }
      onClose={onClose}
    >
      <form onSubmit={submit} className="meal-form">
        <label htmlFor="meal-name">
          Meal name{" "}
          <span className="required-dot" aria-hidden="true">
            *
          </span>
        </label>
        <input
          id="meal-name"
          autoFocus={!editor.move}
          data-autofocus={!editor.move || undefined}
          aria-invalid={!!error && !name.trim()}
          aria-describedby={error ? "meal-error" : undefined}
          maxLength={200}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="What are you in the mood for?"
          autoComplete="off"
        />
        <label htmlFor="meal-date">
          Date{" "}
          <span className="required-dot" aria-hidden="true">
            *
          </span>
        </label>
        <input
          id="meal-date"
          data-autofocus={editor.move || undefined}
          type="date"
          min="0001-01-01"
          max="9999-12-31"
          required
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
        <fieldset>
          <legend>
            Category{" "}
            <span className="required-dot" aria-hidden="true">
              *
            </span>
          </legend>
          <div className="category-options">
            {CATEGORIES.map((value) => {
              const Icon = categoryIcons[value];
              return (
                <label
                  key={value}
                  className={
                    category === value
                      ? "category-option selected"
                      : "category-option"
                  }
                >
                  <input
                    type="radio"
                    name="category"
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
        <label htmlFor="meal-note">
          A note to yourself <span className="optional">optional</span>
        </label>
        <textarea
          id="meal-note"
          value={note}
          maxLength={5000}
          onChange={(event) => setNote(event.target.value)}
          placeholder="A little reminder, a favourite pairing…"
          rows={3}
        />
        {error && (
          <p id="meal-error" className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="text-button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button primary">
            {editing ? <Check size={18} /> : <ArrowUpRight size={18} />}
            {editing
              ? "Save changes"
              : editor.copy
                ? "Copy meal"
                : "Add to my plate"}
          </button>
        </div>
        <p className="form-footnote">
          A small plan. One less thing on your mind.
        </p>
      </form>
    </Modal>
  );
}
