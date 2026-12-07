import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { recordAnswer, recordTime } from "../progress/record";
import { emptyProgress, type Progress } from "../progress/schema";
import { streak } from "../progress/streak";
import { localDate } from "../srs/days";
import type { Grade, Mode } from "../srs/schedule";
import { snapshotBefore, undoGrade } from "./undo";

const day1 = new Date(2027, 2, 1, 9, 0);
const day2 = new Date(2027, 2, 2, 9, 0);

/** One grade as the session saves it: the answer, then the seconds it took. */
const gradeNow = (p: Progress, id: string, answer: Grade, now: Date, device: string, mode: Mode) =>
  recordTime(recordAnswer(p, id, answer, now, device, mode), device, now, 12);

/** Grades, then undoes that grade from the snapshot taken just before it. */
function gradeAndUndo(p: Progress, id: string, answer: Grade, now: Date, device = "phone") {
  const snapshot = snapshotBefore(p, id, device, now);
  return undoGrade(gradeNow(p, id, answer, now, device, "read"), snapshot);
}

describe("undoing the last grade", () => {
  it("puts back progress exactly when the grade was the day's first, on a new sentence", () => {
    const before = emptyProgress();
    expect(gradeAndUndo(before, "u01-l01-s01", "good", day1)).toEqual(before);
  });

  it("puts back a review's schedule, box and lapse count after an Again", () => {
    let before = gradeNow(emptyProgress(), "u01-l01-s01", "easy", day1, "phone", "read");
    before = gradeNow(before, "u01-l01-s01", "good", day2, "phone", "read");
    const after = gradeAndUndo(before, "u01-l01-s01", "again", day2);
    expect(after).toEqual(before);
    expect(after.schedules["u01-l01-s01"]?.lapses).toBe(0);
  });

  it("puts back the day's counts and the streak, leaving other devices' counts alone", () => {
    let before = gradeNow(emptyProgress(), "u01-l01-s01", "good", day1, "desk", "read");
    before = gradeNow(before, "u01-l01-s02", "good", day2, "desk", "read");
    const after = gradeAndUndo(before, "u01-l01-s03", "good", day2, "phone");
    expect(after.log).toEqual(before.log);
    expect(streak(after, localDate(day2))).toBe(streak(before, localDate(day2)));
  });

  it("takes away the day the grade added to the streak", () => {
    const before = gradeNow(emptyProgress(), "u01-l01-s01", "good", day1, "phone", "read");
    const after = gradeAndUndo(before, "u01-l01-s02", "good", day2);
    expect(streak(after, localDate(day2))).toBe(1);
    expect(after.log[localDate(day2)]).toBeUndefined();
  });

  it("puts back progress exactly after any history of grades", () => {
    const ids = ["u01-l01-s01", "u01-l01-s02", "u01-l01-s03"];
    const step = fc.record({
      id: fc.constantFrom(...ids),
      answer: fc.constantFrom<Grade>("again", "good", "easy"),
      day: fc.integer({ min: 0, max: 20 }),
      device: fc.constantFrom("phone", "desk"),
    });
    fc.assert(
      fc.property(fc.array(step, { maxLength: 15 }), step, (history, last) => {
        const at = (n: number) => new Date(2027, 2, 1 + n, 9, 0);
        const before = [...history]
          .sort((a, b) => a.day - b.day)
          .reduce(
            (p, s) => gradeNow(p, s.id, s.answer, at(s.day), s.device, "read"),
            emptyProgress(),
          );
        const now = at(Math.max(last.day, ...history.map((s) => s.day)));
        expect(gradeAndUndo(before, last.id, last.answer, now, last.device)).toEqual(before);
      }),
    );
  });
});
