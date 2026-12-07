import type { Sentence, Word } from "./schema.ts";

/** Labels that carry no grammar worth marking: the plain singular, nominative and present. */
const UNMARKED = new Set(["sg", "nom", "pres"]);

/** A label stands for a pattern when it is in at least this share of the pattern's own ladder… */
export const LABEL_SUPPORT = 0.6;
/** …and a sentence with it is at least this many times likelier than any to be tagged with it. */
export const LABEL_LIFT = 2.5;
/** A base stands for a pattern when it is in this share of the pattern's sentences, and they of its. */
export const BASE_SHARE = 0.5;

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
 * appears for the first time (names aside; a base twice in the sentence is marked once), or, in
 * the sentence that brings in a pattern (its note), when it carries that pattern: its grammar is
 * a combination the course has not shown yet, or failing that, it has the pattern's sign
 * (`patternSigns`).
 */
export function newWords(sentences: readonly Sentence[]): Map<string, number[]> {
  const marks = new Map<string, number[]>();
  const bases = new Set<string>();
  const grammar = new Set<string>();
  let signs: Set<string>[] | undefined; // each sentence's signs, worked out when first needed
  for (const [at, sentence] of sentences.entries()) {
    const introduces = (sentence.notes ?? []).flatMap((n) => n.pattern ?? []);
    const fresh = new Set<number>();
    const metHere = new Set<string>();
    for (const [index, word] of sentence.words.entries()) {
      const base = baseOf(word);
      if (!word.name && !bases.has(base) && !metHere.has(base)) fresh.add(index);
      metHere.add(base);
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
              const wanted = patternSigns(sentences, signs, at, pattern);
              return sentence.words.flatMap((word, index) =>
                signsOf(word).some((sign) => wanted.includes(sign)) ? [index] : [],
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

/** How often each of `wanted` turns up from sentence `at` on, and in which sentences. */
function tally(
  sentences: readonly Sentence[],
  signs: readonly ReadonlySet<string>[],
  at: number,
  pattern: string,
  wanted: readonly string[],
) {
  const ladder = sentences[at]?.id.slice(0, 7) ?? "";
  const counts = new Map(wanted.map((sign) => [sign, { all: 0, tagged: 0, ladder: 0 }]));
  let all = 0;
  let tagged = 0;
  let ladderTagged = 0;
  for (let k = at; k < sentences.length; k++) {
    const isTagged = sentences[k]?.patterns.includes(pattern) ?? false;
    const inLadder = sentences[k]?.id.startsWith(ladder) ?? false;
    all += 1;
    if (isTagged) tagged += 1;
    if (isTagged && inLadder) ladderTagged += 1;
    for (const [sign, count] of counts) {
      if (!signs[k]?.has(sign)) continue;
      count.all += 1;
      if (isTagged) count.tagged += 1;
      if (isTagged && inLadder) count.ladder += 1;
    }
  }
  return { counts, all, tagged, ladderTagged };
}

/**
 * What stands for `pattern` in sentence `at`, where it comes in. First the labels of that
 * sentence found in at least LABEL_SUPPORT of the pattern's sentences in its own ladder, whose
 * sentences are at least LABEL_LIFT times likelier than any to be tagged with it, from there on
 * (`gen` for the genitive, though it is common later). Failing a label, the base that fits best
 * of those found, from there on, in at least BASE_SHARE of the pattern's sentences, at least
 * BASE_SHARE of whose sentences are tagged with it (`sest`). None when nothing fits.
 */
export function patternSigns(
  sentences: readonly Sentence[],
  signs: readonly ReadonlySet<string>[],
  at: number,
  pattern: string,
): string[] {
  const candidates = [...(signs[at] ?? [])];
  const labels = candidates.filter((sign) => sign.startsWith("label:"));
  const bases = candidates.filter((sign) => sign.startsWith("base:"));
  const { counts, all, tagged, ladderTagged } = tally(sentences, signs, at, pattern, candidates);
  if (tagged === 0) return [];
  const count = (sign: string) => counts.get(sign) ?? { all: 0, tagged: 0, ladder: 0 };

  const byLabel = labels.filter((sign) => {
    const { all: having, tagged: both, ladder } = count(sign);
    const support = ladderTagged === 0 ? 0 : ladder / ladderTagged;
    const lift = having === 0 ? 0 : both / having / (tagged / all);
    return support >= LABEL_SUPPORT && lift >= LABEL_LIFT;
  });
  if (byLabel.length > 0) return byLabel;

  let best: { sign: string; fit: number } | undefined;
  for (const sign of bases) {
    const { all: having, tagged: both } = count(sign);
    const precision = having === 0 ? 0 : both / having;
    const recall = both / tagged;
    if (precision < BASE_SHARE || recall < BASE_SHARE) continue;
    const fit = (2 * precision * recall) / (precision + recall);
    if (!best || fit > best.fit) best = { sign, fit };
  }
  return best ? [best.sign] : [];
}
