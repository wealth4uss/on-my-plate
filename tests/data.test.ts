import { describe, expect, it, vi } from "vitest";
import {
  addDays,
  addMonths,
  dateKey,
  isDateKey,
  monthDays,
  parseDate,
  startOfWeek,
  todayKey,
  weekDates,
} from "../src/lib/dates";
import {
  createBackup,
  loadMeals,
  parseBackup,
  saveMeals,
  STORAGE_KEY,
  validateMeals,
  type Meal,
} from "../src/lib/meals";

const meal: Meal = {
  id: "meal-1",
  name: "Jollof rice",
  date: "2026-12-31",
  category: "dinner",
  note: "With plantain",
};

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, String(value));
    },
  };
}

describe("local calendar dates", () => {
  it("reads the current device date, including after midnight", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2027, 0, 1, 0, 1));
      expect(todayKey()).toBe("2027-01-01");
      vi.setSystemTime(new Date(2027, 0, 2, 0, 1));
      expect(todayKey()).toBe("2027-01-02");
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects impossible dates and timestamps", () => {
    for (const value of [
      "2026-02-29",
      "2024-02-30",
      "2026-13-01",
      "2026-00-01",
      "2026-01-00",
      "0000-01-01",
      "2026-1-2",
      "2026-01-01T00:00:00Z",
      null,
    ]) {
      expect(isDateKey(value)).toBe(false);
    }
    expect(isDateKey("2024-02-29")).toBe(true);
    expect(isDateKey("0099-01-01")).toBe(true);
    expect(dateKey(parseDate("0099-01-01"))).toBe("0099-01-01");
    expect(() => parseDate("2026-02-29")).toThrow();
  });

  it("crosses month, leap day, and year boundaries without UTC conversion", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2024-02-29", 1)).toBe("2024-03-01");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    // DST weekends in many regions must remain adjacent calendar days.
    expect(addDays("2026-03-08", 1)).toBe("2026-03-09");
    expect(addDays("2026-11-01", 1)).toBe("2026-11-02");
  });

  it("clamps month navigation to a real day", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2026-12-31", 1)).toBe("2027-01-31");
    expect(addMonths("2027-01-31", -1)).toBe("2026-12-31");
  });

  it("builds Monday–Sunday weeks across years and repeats exactly seven days later", () => {
    expect(startOfWeek("2027-01-03")).toBe("2026-12-28");
    expect(startOfWeek("2027-01-04")).toBe("2027-01-04");
    expect(weekDates("2027-01-01")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
    expect({ ...meal, id: "repeat-1", date: addDays(meal.date, 7) }).toEqual({
      ...meal,
      id: "repeat-1",
      date: "2027-01-07",
    });
  });

  it("builds stable six-row, Monday-first calendars", () => {
    const cells = monthDays("2026-11-08");
    expect(cells).toHaveLength(42);
    expect(cells[0]).toBe("2026-10-26");
    expect(cells[41]).toBe("2026-12-06");
    expect(new Set(cells).size).toBe(42);
    expect(monthDays("2027-01-01")[0]).toBe("2026-12-28");
  });

  it("renders the entire supported calendar range without overflowing at its edges", () => {
    expect(weekDates("0001-01-01")).toEqual([
      "0001-01-01",
      "0001-01-02",
      "0001-01-03",
      "0001-01-04",
      "0001-01-05",
      "0001-01-06",
      "0001-01-07",
    ]);
    expect(monthDays("0001-01-01")).toHaveLength(42);
    expect(monthDays("0001-01-01")[0]).toBe("0001-01-01");
    expect(weekDates("9999-12-31")).toEqual([
      "9999-12-27",
      "9999-12-28",
      "9999-12-29",
      "9999-12-30",
      "9999-12-31",
    ]);
    const lastMonth = monthDays("9999-12-31");
    expect(lastMonth).toHaveLength(42);
    expect(lastMonth.slice(0, 33)).toEqual(
      Array.from({ length: 33 }, (_, index) => addDays("9999-11-29", index)),
    );
    expect(lastMonth.slice(33)).toEqual(Array(9).fill(null));
    expect(() => addDays("9999-12-31", 1)).toThrow();
    expect(() => addDays("0001-01-01", -1)).toThrow();
    expect(() => addMonths("9999-12-31", 1)).toThrow();
    expect(() => addMonths("0001-01-01", -1)).toThrow();
  });
});

describe("backups and validation", () => {
  it("round-trips notes, Unicode, and all meal fields", () => {
    const meals = [
      {
        ...meal,
        name: "Àmàlà & ẹ̀fọ́",
        note: "Tomorrow’s favourite 🍲\nWith family",
      },
    ];
    expect(parseBackup(createBackup(meals))).toEqual(meals);
    expect(JSON.parse(createBackup(meals))).toMatchObject({
      version: 1,
      meals,
    });
    expect(parseBackup(createBackup([]))).toEqual([]);
  });

  it("accepts optional notes and portable raw lists", () => {
    const { note: _note, ...withoutNote } = meal;
    expect(parseBackup(JSON.stringify([withoutNote]))).toEqual([
      { ...meal, note: "" },
    ]);
  });

  it("rejects malformed or unsupported backups before accepting any records", () => {
    for (const input of [
      "not json",
      "null",
      "{}",
      '{"version":2,"meals":[]}',
      '{"version":1,"meals":{}}',
    ]) {
      expect(() => parseBackup(input)).toThrow();
    }
    for (const patch of [
      { id: "" },
      { name: " " },
      { date: "2026-02-29" },
      { category: "brunch" },
      { note: 1 },
    ]) {
      expect(() =>
        validateMeals([meal, { ...meal, id: "meal-2", ...patch }]),
      ).toThrow();
    }
    expect(() => validateMeals([meal, meal])).toThrow(/duplicate/i);
    expect(() => validateMeals([null])).toThrow();
  });
});

describe("browser persistence and recovery", () => {
  it("persists add, edit, delete, and undo across fresh loads", () => {
    const storage = memoryStorage();
    expect(loadMeals(storage)).toEqual({ meals: [], error: null });
    expect(saveMeals([meal], storage).error).toBeNull();
    expect(loadMeals(storage).meals).toEqual([meal]);
    const edited = {
      ...meal,
      name: "Rice and beans",
      category: "lunch" as const,
    };
    expect(saveMeals([edited], storage).error).toBeNull();
    expect(loadMeals(storage).meals).toEqual([edited]);
    expect(saveMeals([], storage).error).toBeNull();
    expect(loadMeals(storage).meals).toEqual([]);
    saveMeals([edited], storage);
    expect(loadMeals(storage).meals).toEqual([edited]);
  });

  it("restores a validated backup and persists the restored data", () => {
    const storage = memoryStorage();
    const copied = { ...meal, id: "copy-1", date: "2027-01-02" };
    const restored = parseBackup(createBackup([meal, copied]));
    expect(saveMeals(restored, storage).error).toBeNull();
    expect(loadMeals(storage).meals).toEqual([meal, copied]);
  });

  it("keeps corrupted stored data untouched for recovery", () => {
    const storage = memoryStorage();
    for (const raw of [
      "{broken",
      JSON.stringify({ version: 1, meals: [{ ...meal, date: "invalid" }] }),
    ]) {
      storage.setItem(STORAGE_KEY, raw);
      const result = loadMeals(storage);
      expect(result.error).toBeTruthy();
      expect(result.meals).toEqual([]);
      expect(result.rawCorrupt).toBe(raw);
      expect(storage.getItem(STORAGE_KEY)).toBe(raw);
    }
  });

  it("reports blocked and full storage without throwing or losing existing data", () => {
    const storage = memoryStorage();
    saveMeals([meal], storage);
    const before = storage.getItem(STORAGE_KEY);
    const full = {
      ...storage,
      setItem: () => {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      },
    };
    expect(saveMeals([], full).error).toBeTruthy();
    expect(storage.getItem(STORAGE_KEY)).toBe(before);
    const blocked = {
      ...storage,
      getItem: () => {
        throw new DOMException("Blocked", "SecurityError");
      },
    };
    expect(loadMeals(blocked)).toMatchObject({
      meals: [],
      error: expect.any(String),
    });
    expect(() => saveMeals([meal], full)).not.toThrow();
  });
});
