import { describe, expect, it } from "vitest";
import { daysBetween } from "../srs/days.ts";
import { INTERVAL_DAYS } from "../srs/rules.ts";
import type { Schedule } from "../srs/schedule.ts";
import { intervalLabel, nextIntervals } from "./interval.ts";

const at = (box: number): Schedule => ({
  box,
  due: "2027-03-01",
  lastReviewed: "2027-02-01T08:00:00.000Z",
  lapses: 0,
});

describe("intervalLabel", () => {
  it.each([
    [0, "today"],
    [1, "1 day"],
    [3, "3 days"],
    [7, "7 days"],
    [16, "2 weeks"],
    [35, "5 weeks"],
    [75, "2 months"],
    [150, "5 months"],
  ])("%i days reads %s", (days, label) => {
    expect(intervalLabel(days)).toBe(label);
  });

  it("has a label for every interval the scheduler uses", () => {
    for (const days of INTERVAL_DAYS) expect(intervalLabel(days)).not.toBe("");
  });
});

describe("nextIntervals", () => {
  it("a new sentence: Again today, Good 1 day, Easy 3 days", () => {
    expect(nextIntervals(undefined)).toEqual({ again: "today", good: "1 day", easy: "3 days" });
  });

  it("follows the scheduler's box: Good one box up, Easy two, Again back to today", () => {
    expect(nextIntervals(at(3))).toEqual({ again: "today", good: "2 weeks", easy: "5 weeks" });
  });

  it("stops at the top box", () => {
    expect(nextIntervals(at(7))).toEqual({ again: "today", good: "5 months", easy: "5 months" });
  });
});

describe("daysBetween", () => {
  it("counts calendar days across months, years and clock changes", () => {
    expect(daysBetween("2027-03-01", "2027-03-01")).toBe(0);
    expect(daysBetween("2027-01-31", "2027-03-01")).toBe(29);
    expect(daysBetween("2027-03-13", "2027-03-15")).toBe(2);
    expect(daysBetween("2027-12-31", "2028-03-01")).toBe(61);
  });
});
