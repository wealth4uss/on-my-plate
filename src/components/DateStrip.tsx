import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, formatDate, isDateKey, weekDates } from "../lib/dates";
import type { Meal } from "../lib/meals";

interface Props {
  date: string;
  today: string;
  meals: Meal[];
  onDate: (date: string) => void;
  onError: (message: string) => void;
}
export function DateStrip({ date, today, meals, onDate, onError }: Props) {
  const days = weekDates(date);
  function shift(amount: number) {
    try {
      onDate(addDays(date, amount));
    } catch {
      onError("You have reached the edge of the calendar.");
    }
  }
  return (
    <section className="date-strip" aria-label="Choose a day">
      <div className="date-strip-toolbar">
        <span>{formatDate(date, { month: "long", year: "numeric" })}</span>
        <div>
          {date !== today && (
            <button className="date-reset" onClick={() => onDate(today)}>
              Today
            </button>
          )}
          <label className="date-picker-button" title="Choose a date">
            <CalendarDays size={19} />
            <input
              type="date"
              aria-label="Choose a date"
              value={date}
              min="0001-01-01"
              max="9999-12-31"
              onChange={(event) => {
                if (isDateKey(event.target.value)) onDate(event.target.value);
              }}
            />
          </label>
          <button
            className="icon-button"
            aria-label="Previous week"
            onClick={() => shift(-7)}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            className="icon-button"
            aria-label="Next week"
            onClick={() => shift(7)}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      <div className="date-strip-days">
        {days.map((day) => (
          <button
            key={day}
            className={`date-strip-day ${day === date ? "selected" : ""} ${day === today ? "is-today" : ""}`}
            aria-label={formatDate(day, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
            aria-pressed={day === date}
            onClick={() => onDate(day)}
          >
            <span>{formatDate(day, { weekday: "short" })}</span>
            <strong>{Number(day.slice(-2))}</strong>
            <i
              className={
                meals.some((meal) => meal.date === day) ? "planned" : ""
              }
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </section>
  );
}
