import { RECALL_MAX_WORDS } from "../srs/rules.ts";
import type { Pattern, Sentence } from "./schema.ts";

/** Recall is for short sentences with no recognise-only (R) pattern; the rest stop at Listen. */
export function isRecallEligible(
  sentence: Pick<Sentence, "patterns"> & { words: readonly unknown[] },
  patterns: ReadonlyMap<string, Pick<Pattern, "kind">>,
): boolean {
  return (
    sentence.words.length <= RECALL_MAX_WORDS &&
    sentence.patterns.every((id) => patterns.get(id)?.kind !== "R")
  );
}
