import { describe, expect, it } from "vitest";
import { addDays, daysBetween } from "./days";

describe("calendar dates", () => {
  it("days add and count by the calendar", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(daysBetween("2027-02-28", "2027-03-02")).toBe(2);
  });
});
