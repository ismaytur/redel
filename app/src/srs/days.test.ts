import { describe, expect, it } from "vitest";
import { addDays, addMonths, daysBetween } from "./days";

describe("calendar dates", () => {
  it("adding months keeps the day of the month", () => {
    expect(addMonths("2027-06-15", -5)).toBe("2027-01-15");
    expect(addMonths("2027-01-15", 13)).toBe("2028-02-15");
  });

  it("adding months crosses a year in both directions", () => {
    expect(addMonths("2027-03-10", -5)).toBe("2026-10-10");
    expect(addMonths("2026-11-10", 3)).toBe("2027-02-10");
  });

  it("a day the target month lacks becomes that month's last day", () => {
    expect(addMonths("2027-07-31", -5)).toBe("2027-02-28");
    expect(addMonths("2028-07-31", -5)).toBe("2028-02-29");
  });

  it("days add and count by the calendar", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(daysBetween("2027-02-28", "2027-03-02")).toBe(2);
  });
});
