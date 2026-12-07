import { describe, expect, it } from "vitest";
import { estimateMinutes, secondsPerCard, suggestMoreNew, type StudyDay } from "./load";
import { DEFAULT_SECONDS_PER_CARD, ESTIMATE_DAYS, SUGGESTED_NEW_PER_DAY } from "./rules";
import type { Schedule } from "./schedule";
import type { CurriculumSentence } from "./today";

const day = (n: number, cards: number, seconds: number): StudyDay => ({
  day: `2027-03-${String(n).padStart(2, "0")}`,
  cards,
  seconds,
});

describe("seconds per card for the time estimate", () => {
  it("is the default before there is any history", () => {
    expect(secondsPerCard([])).toBe(DEFAULT_SECONDS_PER_CARD);
  });

  it("is the median of the learner's days, not the mean", () => {
    expect(secondsPerCard([day(1, 10, 100), day(2, 10, 200), day(3, 10, 2000)])).toBe(20);
    expect(secondsPerCard([day(1, 10, 100), day(2, 10, 300)])).toBe(20);
  });

  it("leaves out days with no cards or no time", () => {
    expect(secondsPerCard([day(1, 0, 500), day(2, 5, 0), day(3, 4, 100)])).toBe(25);
  });

  it("uses only the most recent days studied", () => {
    const old = Array.from({ length: 10 }, (_, i) => day(i + 1, 1, 100));
    const recent = Array.from({ length: ESTIMATE_DAYS }, (_, i) => day(i + 11, 1, 20));
    expect(secondsPerCard([...recent, ...old])).toBe(20);
  });
});

describe("the estimate in minutes", () => {
  it("rounds cards times seconds to whole minutes, one at least", () => {
    expect(estimateMinutes(44, 27)).toBe(20);
    expect(estimateMinutes(1, 10)).toBe(1);
    expect(estimateMinutes(0, 30)).toBe(0);
  });
});

describe("the one-time suggestion of more new sentences a day", () => {
  const s = (unit: number): CurriculumSentence => ({
    id: `u${String(unit)}-l1-s1`,
    unit,
    ladder: 1,
    position: 1,
    stopsAtListen: false,
  });
  const met: Schedule = {
    box: 1,
    due: "2027-03-02",
    lastReviewed: "2027-03-01T08:00:00.000Z",
    lapses: 0,
  };
  const sentences = [s(3), s(4)];

  it("is made once a sentence of unit 4 has been met", () => {
    expect(suggestMoreNew({ value: 10, changed: false }, sentences, { [s(4).id]: met })).toBe(true);
  });

  it("is not made before unit 4", () => {
    expect(suggestMoreNew({ value: 10, changed: false }, sentences, { [s(3).id]: met })).toBe(
      false,
    );
  });

  it("is never made to a learner who changed the setting", () => {
    expect(suggestMoreNew({ value: 10, changed: true }, sentences, { [s(4).id]: met })).toBe(false);
  });

  it("is not made when the setting is already at the suggestion or above", () => {
    const at = { value: SUGGESTED_NEW_PER_DAY, changed: false };
    expect(suggestMoreNew(at, sentences, { [s(4).id]: met })).toBe(false);
  });
});
