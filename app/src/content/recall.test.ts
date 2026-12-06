import { describe, expect, it } from "vitest";
import { isRecallEligible } from "./recall";

const patterns = new Map([
  ["present", { kind: "P" as const }],
  ["imp-present", { kind: "R" as const }],
]);

describe("Recall eligibility", () => {
  it("a sentence with only P patterns can be asked in Recall", () => {
    expect(isRecallEligible({ patterns: ["present"] }, patterns)).toBe(true);
    expect(isRecallEligible({ patterns: [] }, patterns)).toBe(true);
  });

  it("a sentence that uses any R pattern is never asked in Recall", () => {
    expect(isRecallEligible({ patterns: ["present", "imp-present"] }, patterns)).toBe(false);
  });
});
