import { describe, expect, it } from "vitest";
import { addDays, localDate } from "./days";
import { INTERVAL_DAYS, LISTEN_FROM_BOX, MAX_BOX, RECALL_FROM_BOX } from "./rules";
import { grade, isFirstDay, isDue, modeFor, type Schedule } from "./schedule";

// Local-time constructor: the tests hold in any time zone.
const morning = new Date(2027, 2, 1, 9, 0);
const today = localDate(morning);

const inBox = (box: number, lapses = 0): Schedule => ({
  box,
  due: today,
  lastReviewed: new Date(2027, 1, 1, 9, 0).toISOString(),
  lapses,
});

describe("days", () => {
  it("a day is the local calendar date, not the UTC one", () => {
    expect(localDate(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
    expect(localDate(new Date(2027, 0, 6, 0, 1))).toBe("2027-01-06");
  });

  it("adding days follows the calendar across months, years, leap days and clock changes", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-25", 7)).toBe("2027-04-01");
    expect(addDays("2027-10-30", 1)).toBe("2027-10-31");
  });
});

describe("grading", () => {
  it("a sentence's first day is the day it was first answered, however often", () => {
    const first = grade(undefined, "again", morning);
    const later = grade(first, "good", morning);
    expect(isFirstDay(undefined, today)).toBe(true);
    expect(isFirstDay(later, today)).toBe(true);
    expect(isFirstDay(grade(later, "good", morning), addDays(today, 1))).toBe(false);
    expect(isFirstDay(inBox(0), today)).toBe(false);
  });

  it("intervals grow with the box, and box 0 is due the same day", () => {
    expect(INTERVAL_DAYS[0]).toBe(0);
    for (let b = 1; b <= MAX_BOX; b++) {
      expect(INTERVAL_DAYS[b]).toBeGreaterThan(INTERVAL_DAYS[b - 1] ?? Infinity);
    }
  });

  it("a new sentence answered Good goes to box 1, due tomorrow", () => {
    expect(grade(undefined, "good", morning)).toMatchObject({
      box: 1,
      due: addDays(today, 1),
      lapses: 0,
    });
  });

  it("a new sentence answered Easy skips to box 2", () => {
    expect(grade(undefined, "easy", morning)).toMatchObject({ box: 2, due: addDays(today, 3) });
  });

  it("Good moves a sentence up one box and Easy two, due after that box's interval", () => {
    for (let b = 0; b < MAX_BOX - 1; b++) {
      const good = grade(inBox(b), "good", morning);
      const easy = grade(inBox(b), "easy", morning);
      expect(good.box).toBe(b + 1);
      expect(good.due).toBe(addDays(today, INTERVAL_DAYS[b + 1] ?? NaN));
      expect(easy.box).toBe(b + 2);
      expect(easy.due).toBe(addDays(today, INTERVAL_DAYS[b + 2] ?? NaN));
    }
  });

  it("boxes stop at the top box", () => {
    expect(grade(inBox(MAX_BOX), "good", morning).box).toBe(MAX_BOX);
    expect(grade(inBox(MAX_BOX - 1), "easy", morning).box).toBe(MAX_BOX);
  });

  it("Again sends a sentence back to box 0, due the same day", () => {
    expect(grade(inBox(5), "again", morning)).toMatchObject({ box: 0, due: today });
    expect(grade(undefined, "again", morning)).toMatchObject({ box: 0, due: today });
  });

  it("Again on a learned sentence counts a lapse; on a new or box-0 sentence it does not", () => {
    expect(grade(inBox(3, 2), "again", morning).lapses).toBe(3);
    expect(grade(inBox(0, 2), "again", morning).lapses).toBe(2);
    expect(grade(undefined, "again", morning).lapses).toBe(0);
    expect(grade(inBox(3, 2), "good", morning).lapses).toBe(2);
  });

  it("Again on a Recall card puts the sentence in the Listen box, due today, with a lapse", () => {
    expect(grade(inBox(6, 1), "again", morning, "recall")).toMatchObject({
      box: LISTEN_FROM_BOX,
      due: today,
      lapses: 2,
    });
  });

  it("Again on a Read or Listen card sends the sentence to box 0", () => {
    expect(grade(inBox(1), "again", morning, "read").box).toBe(0);
    expect(grade(inBox(6), "again", morning, "listen")).toMatchObject({ box: 0, lapses: 1 });
  });

  it("a review records the instant it happened", () => {
    expect(grade(inBox(1), "good", morning).lastReviewed).toBe(morning.toISOString());
  });

  it("the due date counts from the local day of the review, even just before midnight", () => {
    const late = new Date(2027, 2, 1, 23, 50);
    expect(grade(undefined, "good", late).due).toBe("2027-03-02");
  });
});

describe("mode follows strength", () => {
  it("early boxes are Read, middle boxes Listen, strong boxes Recall", () => {
    for (let b = 0; b <= MAX_BOX; b++) {
      const expected = b >= RECALL_FROM_BOX ? "recall" : b >= LISTEN_FROM_BOX ? "listen" : "read";
      expect(modeFor(b, false)).toBe(expected);
    }
    expect(modeFor(0, false)).toBe("read");
    expect(modeFor(MAX_BOX, false)).toBe("recall");
  });

  it("a recognise-only sentence never reaches Recall; it stays in Read and Listen", () => {
    for (let b = 0; b <= MAX_BOX; b++) expect(modeFor(b, true)).not.toBe("recall");
    expect(modeFor(MAX_BOX, true)).toBe("listen");
    expect(modeFor(0, true)).toBe("read");
  });
});

describe("due", () => {
  it("a sentence is due on its day and after it, not before", () => {
    const s = { ...inBox(2), due: "2027-03-01" };
    expect(isDue(s, "2027-02-28")).toBe(false);
    expect(isDue(s, "2027-03-01")).toBe(true);
    expect(isDue(s, "2027-03-09")).toBe(true);
  });
});
