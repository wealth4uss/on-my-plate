import { expect, it } from "vitest";
import { undoGeneratedPlan } from "../shared/planUndo";

it("undoes generated slots while retaining later edits and other dates", () => {
  const before = { "2026-12-07": { breakfast: "original" } };
  const generated = {
    "2026-12-07": { breakfast: "new", lunch: "rice" },
    "2026-12-08": { dinner: "yam" },
  };
  const current = {
    "2026-12-07": { breakfast: "later-choice", lunch: "rice" },
    "2026-12-08": { dinner: "yam" },
    "2026-12-09": { lunch: "later-day" },
  };
  expect(undoGeneratedPlan(current, before, generated)).toEqual({
    "2026-12-07": { breakfast: "later-choice" },
    "2026-12-09": { lunch: "later-day" },
  });
  expect(current["2026-12-08"]).toEqual({ dinner: "yam" });
  expect(undoGeneratedPlan(generated, before, generated)).toEqual(before);
});
