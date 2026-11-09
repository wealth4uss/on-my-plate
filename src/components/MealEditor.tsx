import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Coffee, Moon, Sun, Cookie } from "lucide-react";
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
  const [discardOpen, setDiscardOpen] = useState(false);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const lastFieldRef = useRef<HTMLElement | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const formId = `${id}-form`;
  const errorId = `${id}-error`;
  const nameId = `${id}-name`;
  const dateId = `${id}-date`;
  const noteId = `${id}-note`;
  const editing = !!editor.meal && !editor.copy;
  const dirty =
    name !== (editor.meal?.name ?? "") ||
    date !== editor.date ||
    category !== editor.category ||
    note !== (editor.meal?.note ?? "");
  const title = editor.move
    ? "Move meal"
    : editor.copy
      ? "Copy meal"
      : editing
        ? "Edit meal"
        : "Add meal";
  const autofocus =
    typeof window.matchMedia !== "function" ||
    !window.matchMedia("(max-width: 700px)").matches;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (discardOpen) keepEditingRef.current?.focus();
  }, [discardOpen]);

  function requestClose() {
    if (dirty) setDiscardOpen(true);
    else onClose();
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Give your meal a name to save it.");
      nameRef.current?.focus();
      return;
    }
    if (!isDateKey(date)) {
      setError("Choose a valid date between years 0001 and 9999.");
      dateRef.current?.focus();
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
      title={title}
      onClose={requestClose}
      className="editor-sheet"
      header={
        <div className="sheet-toolbar">
          <button
            type="button"
            className="sheet-cancel"
            onClick={requestClose}
            disabled={discardOpen}
          >
            Cancel
          </button>
          <span className="sheet-toolbar-title" aria-hidden="true">
            {title}
          </span>
          <button
            type="submit"
            className="sheet-save"
            form={formId}
            aria-label="Save meal"
            disabled={discardOpen}
          >
            Save
          </button>
        </div>
      }
    >
      {discardOpen && (
        <section
          className="sheet-discard"
          role="alert"
          aria-label="Unsaved meal changes"
        >
          <h3>Keep your changes?</h3>
          <p>Your meal hasn’t been saved yet.</p>
          <div className="sheet-discard-actions">
            <button
              ref={keepEditingRef}
              type="button"
              className="button primary"
              onClick={() => {
                setDiscardOpen(false);
                requestAnimationFrame(() =>
                  (lastFieldRef.current ?? nameRef.current)?.focus({
                    preventScroll: true,
                  }),
                );
              }}
            >
              Keep editing
            </button>
            <button
              type="button"
              className="button secondary discard-button"
              onClick={onClose}
            >
              Discard changes
            </button>
          </div>
        </section>
      )}
      <form
        id={formId}
        onSubmit={submit}
        noValidate
        className="meal-form sheet-body"
        inert={discardOpen || undefined}
        onFocus={(event) => {
          if (
            event.target instanceof HTMLInputElement ||
            event.target instanceof HTMLTextAreaElement
          )
            lastFieldRef.current = event.target;
        }}
      >
        <p className="sheet-intro">
          {editor.move
            ? "Choose a new day. The rest stays just as you planned."
            : editor.copy
              ? "A favourite, ready for another day."
              : "Something you love. Something to look forward to."}
        </p>
        <div className="sheet-field-group">
          <div className="sheet-field meal-name-field">
            <label className="sheet-label" htmlFor={nameId}>
              Meal name <span className="sr-only">(required)</span>
            </label>
            <input
              ref={nameRef}
              id={nameId}
              data-autofocus={(autofocus && !editor.move) || undefined}
              aria-invalid={!!error && !name.trim()}
              aria-describedby={error ? errorId : undefined}
              required
              maxLength={200}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
              placeholder="What sounds good?"
              autoComplete="off"
              enterKeyHint="next"
            />
          </div>
        </div>
        <fieldset className="sheet-field-group category-field">
          <legend className="sheet-label">Category</legend>
          <div className="category-options">
            {CATEGORIES.map((value) => {
              const Icon = categoryIcons[value];
              return (
                <label
                  key={value}
                  className={`category-option ${category === value ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name={`${id}-category`}
                    value={value}
                    checked={category === value}
                    onChange={() => setCategory(value)}
                  />
                  <Icon size={21} strokeWidth={1.7} />
                  <span>{categoryLabels[value]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="sheet-field-group">
          <div className="sheet-field date-field">
            <label className="sheet-label" htmlFor={dateId}>
              Date
            </label>
            <input
              ref={dateRef}
              id={dateId}
              data-autofocus={(autofocus && editor.move) || undefined}
              type="date"
              min="0001-01-01"
              max="9999-12-31"
              required
              aria-invalid={!!error && !isDateKey(date)}
              aria-describedby={error ? errorId : undefined}
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setError("");
              }}
            />
          </div>
        </div>
        <div className="sheet-field-group">
          <div className="sheet-field note-field">
            <label className="sheet-label" htmlFor={noteId}>
              A note to yourself <span className="optional">optional</span>
            </label>
            <textarea
              id={noteId}
              value={note}
              maxLength={5000}
              onChange={(event) => setNote(event.target.value)}
              placeholder="A little reminder, if you need one."
              rows={3}
            />
          </div>
        </div>
        {error && (
          <p id={errorId} className="form-error" role="alert">
            {error}
          </p>
        )}
        <p className="form-footnote">
          <span aria-hidden="true">✓ </span>Saved only on this device.
        </p>
      </form>
    </Modal>
  );
}
