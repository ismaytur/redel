import { describe, expect, it } from "vitest";
import { emptyProgress, type Progress } from "./schema";
import { streak } from "./streak";

const withDays = (days: Record<string, number>): Progress => ({
  ...emptyProgress(),
  log: Object.fromEntries(
    Object.entries(days).map(([day, reviews]) => [day, { phone: { reviews, new: 0, seconds: 0 } }]),
  ),
});

describe("streak", () => {
  it("is zero with no study", () => {
    expect(streak(emptyProgress(), "2027-03-10")).toBe(0);
  });

  it("counts the days in a row up to today", () => {
    const p = withDays({ "2027-03-08": 4, "2027-03-09": 1, "2027-03-10": 2 });
    expect(streak(p, "2027-03-10")).toBe(3);
  });

  it("a day not yet studied does not break it: it counts from yesterday", () => {
    const p = withDays({ "2027-03-08": 4, "2027-03-09": 1 });
    expect(streak(p, "2027-03-10")).toBe(2);
  });

  it("a missed day ends it", () => {
    const p = withDays({ "2027-03-07": 4, "2027-03-09": 1, "2027-03-10": 1 });
    expect(streak(p, "2027-03-10")).toBe(2);
  });

  it("a gap of a whole day before yesterday gives zero", () => {
    expect(streak(withDays({ "2027-03-08": 4 }), "2027-03-10")).toBe(0);
  });

  it("time spent without a card answered does not count as a day", () => {
    const p = {
      ...emptyProgress(),
      log: { "2027-03-10": { phone: { reviews: 0, new: 0, seconds: 90 } } },
    };
    expect(streak(p, "2027-03-10")).toBe(0);
  });

  it("counts a day studied only on another device", () => {
    const p: Progress = {
      ...emptyProgress(),
      log: {
        "2027-03-09": { desk: { reviews: 0, new: 3, seconds: 60 } },
        "2027-03-10": { phone: { reviews: 2, new: 0, seconds: 60 } },
      },
    };
    expect(streak(p, "2027-03-10")).toBe(2);
  });
});
