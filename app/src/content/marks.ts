import type { Sentence, Word } from "./schema.ts";

/** Labels that carry no grammar worth marking: the plain singular, nominative and present. */
const UNMARKED = new Set(["sg", "nom", "pres"]);

/** A pattern's sign must be in at least this share of its sentences, and they of the sign's. */
export const SIGN_SHARE = 0.5;

/** The grammar a word shows, as one key (`el+pl`); none for a plain form or a fixed phrase. */
function grammarOf(word: Word): string | undefined {
  if (word.phrase !== undefined) return undefined;
  const labels = new Set(
    word.parts.flatMap((p) => p.label ?? []).filter((label) => !UNMARKED.has(label)),
  );
  return labels.size === 0 ? undefined : [...labels].sort().join("+");
}

const baseOf = (word: Word) => word.base.toLowerCase();

/** What could stand for a pattern in a word: each label, and the base (a name's base is not a word). */
function signsOf(word: Word): string[] {
  if (word.phrase !== undefined) return [];
  const labels = word.parts.flatMap((p) => p.label ?? []).filter((l) => !UNMARKED.has(l));
  return [...labels.map((l) => `label:${l}`), ...(word.name ? [] : [`base:${baseOf(word)}`])];
}

/**
 * The words to mark as new in each sentence, by index into its `words`; sentences with none are
 * left out. `sentences` is the whole course in curriculum order. A word is new when its base
 * appears for the first time (names aside), or, in the sentence that brings in a pattern (its
 * note), when it carries that pattern: its grammar is a combination the course has not shown
 * yet, or failing that, it has the pattern's sign (`patternSign`).
 */
export function newWords(sentences: readonly Sentence[]): Map<string, number[]> {
  const marks = new Map<string, number[]>();
  const bases = new Set<string>();
  const grammar = new Set<string>();
  let signs: Set<string>[] | undefined; // each sentence's signs, worked out when first needed
  for (const [at, sentence] of sentences.entries()) {
    const introduces = (sentence.notes ?? []).flatMap((n) => n.pattern ?? []);
    const fresh = new Set<number>();
    for (const [index, word] of sentence.words.entries()) {
      if (!word.name && !bases.has(baseOf(word))) fresh.add(index);
    }
    if (introduces.length > 0) {
      const carriers = sentence.words.flatMap((word, index) => {
        const key = grammarOf(word);
        return key !== undefined && !grammar.has(key) ? [index] : [];
      });
      const found =
        carriers.length > 0
          ? carriers
          : introduces.flatMap((pattern) => {
              signs ??= sentences.map((s) => new Set(s.words.flatMap(signsOf)));
              const sign = patternSign(sentences, signs, at, pattern);
              return sentence.words.flatMap((word, index) =>
                sign !== undefined && signsOf(word).includes(sign) ? [index] : [],
              );
            });
      for (const index of found) fresh.add(index);
    }
    for (const word of sentence.words) {
      if (!word.name) bases.add(baseOf(word));
      const key = grammarOf(word);
      if (key !== undefined) grammar.add(key);
    }
    if (fresh.size > 0)
      marks.set(
        sentence.id,
        [...fresh].sort((a, b) => a - b),
      );
  }
  return marks;
}

/**
 * The label or base of sentence `at` (where `pattern` comes in) that goes with the pattern from
 * there on: found in at least SIGN_SHARE of the sentences tagged with it, and at least SIGN_SHARE
 * of the sentences that have it are tagged with it. The best fit wins; none when nothing fits.
 */
export function patternSign(
  sentences: readonly Sentence[],
  signs: readonly ReadonlySet<string>[],
  at: number,
  pattern: string,
): string | undefined {
  const candidates = signs[at];
  if (!candidates) return undefined;
  const having = new Map<string, number>();
  const tagged = new Map<string, number>();
  let taggedSentences = 0;
  for (let k = at; k < sentences.length; k++) {
    const isTagged = sentences[k]?.patterns.includes(pattern) ?? false;
    if (isTagged) taggedSentences += 1;
    for (const sign of candidates) {
      if (!signs[k]?.has(sign)) continue;
      having.set(sign, (having.get(sign) ?? 0) + 1);
      if (isTagged) tagged.set(sign, (tagged.get(sign) ?? 0) + 1);
    }
  }
  let best: { sign: string; fit: number } | undefined;
  for (const sign of candidates) {
    const both = tagged.get(sign) ?? 0;
    const precision = both / (having.get(sign) ?? 1);
    const recall = taggedSentences === 0 ? 0 : both / taggedSentences;
    if (precision < SIGN_SHARE || recall < SIGN_SHARE) continue;
    const fit = (2 * precision * recall) / (precision + recall);
    if (!best || fit > best.fit) best = { sign, fit };
  }
  return best?.sign;
}
