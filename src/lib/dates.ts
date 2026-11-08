/** Calendar dates are local, rather than UTC, so a meal never shifts overnight. */
const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

function localDate(year: number, month: number, day: number): Date {
  const date = new Date(0);
  // setFullYear also handles years 1–99 correctly. Noon avoids DST transitions.
  date.setFullYear(year, month, day);
  date.setHours(12, 0, 0, 0);
  return date;
}

export function isDateKey(input: unknown): input is string {
  if (typeof input !== "string") return false;
  const match = DATE_KEY.exec(input);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = localDate(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function dateKey(date: Date): string {
  if (Number.isNaN(date.getTime()))
    throw new Error("Please choose a valid date.");
  const year = date.getFullYear();
  if (year < 1 || year > 9999)
    throw new Error("Please choose a date between years 1 and 9999.");
  return `${String(year).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function todayKey(): string {
  return dateKey(new Date());
}

export function parseDate(key: string): Date {
  if (!isDateKey(key)) throw new Error("Please choose a valid date.");
  const [year, month, day] = key.split("-").map(Number);
  return localDate(year, month - 1, day);
}

export function addDays(key: string, amount: number): string {
  if (!Number.isInteger(amount))
    throw new Error("The number of days must be a whole number.");
  const date = parseDate(key);
  date.setDate(date.getDate() + amount);
  return dateKey(date);
}

/** Moving from January 31 to February keeps the last valid day of that month. */
export function addMonths(key: string, amount: number): string {
  if (!Number.isInteger(amount))
    throw new Error("The number of months must be a whole number.");
  const date = parseDate(key);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + amount);
  const lastDay = localDate(
    date.getFullYear(),
    date.getMonth() + 1,
    0,
  ).getDate();
  date.setDate(Math.min(day, lastDay));
  return dateKey(date);
}

export function startOfWeek(key: string): string {
  const weekday = parseDate(key).getDay();
  return addDays(key, -((weekday + 6) % 7));
}

function calendarDates(start: string, length: number): (string | null)[] {
  const date = parseDate(start);
  return Array.from({ length }, (_, index) => {
    const day = new Date(date);
    day.setDate(day.getDate() + index);
    // Calendar padding may extend beyond the supported input range. Preserve
    // its position with a blank cell rather than overflowing or repeating dates.
    return day.getFullYear() >= 1 && day.getFullYear() <= 9999
      ? dateKey(day)
      : null;
  });
}

export function weekDates(key: string): string[] {
  const monday = startOfWeek(key);
  return calendarDates(monday, 7).filter((day): day is string => day !== null);
}

/** A stable, Monday-first six-row calendar. Null cells are outside years 1–9999. */
export function monthDays(key: string): (string | null)[] {
  const first = parseDate(key);
  first.setDate(1);
  const start = startOfWeek(dateKey(first));
  return calendarDates(start, 42);
}

export function formatDate(
  key: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(undefined, options).format(parseDate(key));
}
