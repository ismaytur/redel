import { describe, expect, it } from "vitest";
import { parseNewPerDay } from "./validate";

describe("settings input", () => {
  it("new sentences per day is a whole number from 0 to 50", () => {
    expect(parseNewPerDay("0")).toBe(0);
    expect(parseNewPerDay("15")).toBe(15);
    expect(parseNewPerDay("50")).toBe(50);
    for (const bad of ["51", "-1", "7.5", "", "abc", "1e1"])
      expect(parseNewPerDay(bad)).toBeUndefined();
  });
});
