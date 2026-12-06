import { describe, expect, it } from "vitest";
import { changeSetting, recordAnswer } from "../progress/record";
import { emptyProgress, type Progress } from "../progress/schema";
import type { CurriculumSentence } from "../srs/today";
import { buildSession, examTaskDue } from "./session";

const ids = (n: number) =>
  Array.from({ length: n }, (_, i): CurriculumSentence => ({
    id: `u01-l01-s${String(i + 1).padStart(2, "0")}`,
    unit: 1,
    ladder: 1,
    position: i + 1,
    recognitionOnly: false,
  }));
const at = (y: number, m: number, d: number, h = 9) => new Date(y, m - 1, d, h, 0);

/** Progress where each listed sentence was answered Good on the given day. */
function learned(by: Record<string, Date>, base: Progress = emptyProgress()): Progress {
  return Object.entries(by).reduce(
    (p, [id, when]) => recordAnswer(p, id, "good", when, "phone"),
    base,
  );
}

describe("building the day's session", () => {
  it("a fresh learner gets the day's limit of new sentences, in curriculum order", () => {
    const s = buildSession(emptyProgress(), ids(40), at(2027, 3, 1));
    expect(s.cards.map((c) => c.sentenceId)).toEqual(ids(15).map((x) => x.id));
    expect(s).toMatchObject({ due: 0, fresh: 15, exam: false });
  });

  it("due reviews come first, oldest first, then new sentences up to the limit", () => {
    const p = changeSetting(
      learned({
        "u01-l01-s03": at(2027, 2, 20),
        "u01-l01-s01": at(2027, 2, 24),
        "u01-l01-s02": at(2027, 2, 22),
      }),
      "newPerDay",
      2,
      at(2027, 2, 24),
    );
    const s = buildSession(p, ids(10), at(2027, 3, 10));
    expect(s.cards.map((c) => [c.sentenceId, c.isNew])).toEqual([
      ["u01-l01-s03", false],
      ["u01-l01-s02", false],
      ["u01-l01-s01", false],
      ["u01-l01-s04", true],
      ["u01-l01-s05", true],
    ]);
    expect(s).toMatchObject({ due: 3, fresh: 2 });
  });

  it("sentences started earlier today count against the day's limit", () => {
    const p = learned(
      { "u01-l01-s01": at(2027, 3, 1, 8) },
      changeSetting(emptyProgress(), "newPerDay", 3, at(2027, 3, 1)),
    );
    const s = buildSession(p, ids(10), at(2027, 3, 1, 20));
    expect(s.fresh).toBe(2);
  });

  it("the clock decides the day: the same progress has reviews due on a later day only", () => {
    const p = learned(
      { "u01-l01-s01": at(2027, 3, 1) },
      changeSetting(emptyProgress(), "newPerDay", 0, at(2027, 3, 1)),
    );
    expect(buildSession(p, ids(5), at(2027, 3, 1, 23)).cards).toEqual([]);
    expect(buildSession(p, ids(5), at(2027, 3, 2, 0)).cards).toHaveLength(1);
  });
});

describe("the exam task", () => {
  const date = "2027-08-10";
  it("is not suggested more than five months before the exam date", () => {
    expect(examTaskDue("2027-03-09", date)).toBe(false);
  });
  it("is suggested from five months before, to the exam day", () => {
    expect(examTaskDue("2027-03-10", date)).toBe(true);
    expect(examTaskDue("2027-08-10", date)).toBe(true);
  });
  it("is not suggested once the exam date has passed, or with no date", () => {
    expect(examTaskDue("2027-08-11", date)).toBe(false);
    expect(examTaskDue("2027-08-01", null)).toBe(false);
  });

  it("joins the session after the cards, once", () => {
    const p = changeSetting(emptyProgress(), "examDate", date, at(2027, 3, 1));
    expect(buildSession(p, ids(3), at(2027, 4, 1)).exam).toBe(true);
    expect(buildSession(p, ids(3), at(2027, 2, 1)).exam).toBe(false);
  });

  it("makes a session of its own when there are no cards", () => {
    const p = changeSetting(emptyProgress(), "examDate", date, at(2027, 3, 1));
    const s = buildSession(p, [], at(2027, 4, 1));
    expect(s.exam).toBe(true);
    expect(s.empty).toBeUndefined();
  });
});

describe("empty states", () => {
  it("no content at all", () => {
    expect(buildSession(emptyProgress(), [], at(2027, 3, 1)).empty).toBe("no-content");
  });

  it("every sentence introduced and none due", () => {
    const sentences = ids(2);
    const p = learned({ "u01-l01-s01": at(2027, 3, 1), "u01-l01-s02": at(2027, 3, 1) });
    expect(buildSession(p, sentences, at(2027, 3, 1, 20)).empty).toBe("all-introduced");
  });

  it("nothing due and the day's new sentences already done", () => {
    const p = learned(
      { "u01-l01-s01": at(2027, 3, 1) },
      changeSetting(emptyProgress(), "newPerDay", 1, at(2027, 3, 1)),
    );
    expect(buildSession(p, ids(5), at(2027, 3, 1, 20)).empty).toBe("limit-reached");
  });

  it("a limit of 0 with nothing due is the same, not an error", () => {
    const p = changeSetting(emptyProgress(), "newPerDay", 0, at(2027, 3, 1));
    expect(buildSession(p, ids(5), at(2027, 3, 1)).empty).toBe("limit-reached");
  });

  it("a session with cards is not empty", () => {
    expect(buildSession(emptyProgress(), ids(5), at(2027, 3, 1)).empty).toBeUndefined();
  });
});
