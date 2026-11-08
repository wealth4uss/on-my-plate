import { useState } from "react";
import type { FormEvent } from "react";
import { ChevronLeft, ChevronRight, Repeat2, X } from "lucide-react";
import { addDays, addMonths, formatDate, monthDays } from "../lib/dates";
import type { Meal } from "../lib/meals";
import { Modal } from "./Modal";

interface Props {
  meal: Meal;
  onClose: () => void;
  onSave: (dates: string[]) => string | void;
}

function nextWeek(date: string): string | null {
  try {
    return addDays(date, 7);
  } catch {
    return null;
  }
}

function adjacentMonth(date: string, amount: number): string | null {
  try {
    return addMonths(date, amount);
  } catch {
    return null;
  }
}

export function RepeatMeal({ meal, onClose, onSave }: Props) {
  const [followingWeek] = useState(() => nextWeek(meal.date));
  const [month, setMonth] = useState(followingWeek ?? meal.date);
  const [selected, setSelected] = useState<string[]>(
    followingWeek ? [followingWeek] : [],
  );
  const [error, setError] = useState("");
  const previous = adjacentMonth(month, -1);
  const next = adjacentMonth(month, 1);

  function toggle(day: string) {
    setSelected((dates) =>
      dates.includes(day)
        ? dates.filter((date) => date !== day)
        : [...dates, day].sort(),
    );
    setError("");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!selected.length) {
      setError("Choose at least one date for this meal.");
      return;
    }
    const failure = onSave(selected);
    if (failure) setError(failure);
  }

  return (
    <Modal
      title="A good meal, again."
      subtitle={`Choose the days you’d like to have ${meal.name}. The original stays in your plan.`}
      onClose={onClose}
    >
      <form className="repeat-form" onSubmit={submit}>
        <div className="repeat-toolbar">
          <p>Choose your dates</p>
          <button
            type="button"
            className="text-button"
            disabled={!followingWeek}
            onClick={() => {
              if (followingWeek) {
                setSelected([followingWeek]);
                setMonth(followingWeek);
                setError("");
              }
            }}
          >
            Next week
          </button>
        </div>
        <div className="repeat-calendar">
          <div className="repeat-month-heading">
            <button
              type="button"
              className="icon-button"
              aria-label="Previous repeat month"
              disabled={!previous}
              onClick={() => previous && setMonth(previous)}
            >
              <ChevronLeft size={18} />
            </button>
            <h3 aria-live="polite">
              {formatDate(month, { month: "long", year: "numeric" })}
            </h3>
            <button
              type="button"
              className="icon-button"
              aria-label="Next repeat month"
              disabled={!next}
              onClick={() => next && setMonth(next)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="repeat-weekdays" aria-hidden="true">
            {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
              <span key={index}>{day}</span>
            ))}
          </div>
          <div className="repeat-days">
            {monthDays(month).map((day, index) =>
              day ? (
                <button
                  type="button"
                  key={day}
                  aria-label={`Repeat on ${formatDate(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}`}
                  aria-pressed={selected.includes(day)}
                  disabled={day === meal.date}
                  className={`repeat-day ${selected.includes(day) ? "selected" : ""} ${day.slice(0, 7) !== month.slice(0, 7) ? "outside-month" : ""} ${day === meal.date ? "source-date" : ""}`}
                  title={
                    day === meal.date
                      ? "Already planned on this date"
                      : undefined
                  }
                  onClick={() => toggle(day)}
                >
                  {Number(day.slice(-2))}
                </button>
              ) : (
                <span key={`blank-${index}`} />
              ),
            )}
          </div>
        </div>
        <div className="repeat-selection" aria-label="Selected repeat dates">
          {selected.length ? (
            selected.map((day) => (
              <button
                key={day}
                type="button"
                className="repeat-date-chip"
                aria-label={`Remove ${formatDate(day, { month: "long", day: "numeric", year: "numeric" })}`}
                onClick={() => toggle(day)}
              >
                {formatDate(day, { month: "short", day: "numeric" })}
                <X size={12} />
              </button>
            ))
          ) : (
            <p>No dates selected yet.</p>
          )}
        </div>
        <p className="repeat-hint">
          {selected.length
            ? `${selected.length} ${selected.length === 1 ? "day" : "days"} selected`
            : "Select a day in the calendar."}{" "}
          · Original:{" "}
          {formatDate(meal.date, { month: "short", day: "numeric" })}
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="text-button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button primary">
            <Repeat2 size={17} />
            Repeat meal
          </button>
        </div>
      </form>
    </Modal>
  );
}
