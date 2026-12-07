import { describe, expect, it } from "vitest";
import { isRecallEligible } from "./recall";

const patterns = new Map([
  ["present", { kind: "P" as const }],
  ["imp-present", { kind: "R" as const }],
]);
const words = (count: number) => Array.from({ length: count }, () => "sõna");

describe("Recall eligibility", () => {
  it("a sentence with only P patterns can be asked in Recall", () => {
    expect(isRecallEligible({ patterns: ["present"], words: words(3) }, patterns)).toBe(true);
    expect(isRecallEligible({ patterns: [], words: words(3) }, patterns)).toBe(true);
  });

  it("a sentence that uses any R pattern is never asked in Recall", () => {
    const sentence = { patterns: ["present", "imp-present"], words: words(3) };
    expect(isRecallEligible(sentence, patterns)).toBe(false);
  });

  it("a sentence of up to 7 words can be asked in Recall, a longer one never", () => {
    expect(isRecallEligible({ patterns: [], words: words(7) }, patterns)).toBe(true);
    expect(isRecallEligible({ patterns: [], words: words(8) }, patterns)).toBe(false);
  });
});
