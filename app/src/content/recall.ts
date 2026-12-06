import type { Pattern, Sentence } from "./schema.ts";

/** A sentence that uses any recognise-only (R) pattern is never asked in Recall. */
export function isRecallEligible(
  sentence: Pick<Sentence, "patterns">,
  patterns: ReadonlyMap<string, Pick<Pattern, "kind">>,
): boolean {
  return sentence.patterns.every((id) => patterns.get(id)?.kind !== "R");
}
