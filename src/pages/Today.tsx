import { Check, ChevronRight } from "lucide-react";
import type { Category, Meal } from "../lib/meals";
import type { MealActions } from "../lib/ui";
import { formatDate } from "../lib/dates";
import { DayMeals } from "../components/DayMeals";
import { DateStrip } from "../components/DateStrip";

interface Props {
  meals: Meal[];
  today: string;
  date: string;
  onDate: (date: string) => void;
  onAdd: (category?: Category, date?: string) => void;
  actions: MealActions;
  onError: (message: string) => void;
  onPlanner: () => void;
  storageError: string | null;
}
export function Today({
  meals,
  today,
  date,
  onDate,
  onAdd,
  actions,
  onError,
  onPlanner,
  storageError,
}: Props) {
  const planned = meals.filter((meal) => meal.date === date);
  return (
    <div className="today-screen">
      <DateStrip
        date={date}
        today={today}
        meals={meals}
        onDate={onDate}
        onError={onError}
      />
      <div className="daily-heading">
        <h2>
          {date === today
            ? "On your plate"
            : formatDate(date, {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
        </h2>
        <span>
          {planned.length
            ? `${planned.length} ${planned.length === 1 ? "meal" : "meals"} planned`
            : "Make it a good day"}
        </span>
      </div>
      <DayMeals
        meals={planned}
        onAdd={(category) => onAdd(category, date)}
        actions={actions}
      />
      <div className="today-bottom-note">
        <span>
          <Check size={14} />
          {storageError ? "Kept in this tab" : "Saved on this device"}
        </span>
        <button onClick={onPlanner}>
          See your planner
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
