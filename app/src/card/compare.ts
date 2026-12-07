// Letter-by-letter comparison of a typed answer with the Estonian sentence (Recall mode).

export type Mark = "ok" | "wrong" | "missing" | "extra";

/** One letter (or space) of either line, with how it compares. */
export interface Cell {
  char: string;
  mark: Mark;
}

/** The letters Estonian adds to the English alphabet, which a phone keyboard often lacks. */
export const DIACRITICS = {
  ä: { base: "a", name: "a with two dots" },
  õ: { base: "o", name: "o with a tilde" },
  ö: { base: "o", name: "o with two dots" },
  ü: { base: "u", name: "u with two dots" },
} as const;
export type DiacriticLetter = keyof typeof DIACRITICS;

/** An ä, õ, ö or ü of the answer that the typed text lacks or has changed. */
export interface DiacriticSlip {
  letter: DiacriticLetter;
  name: string;
  /** The letter typed in its place; undefined when nothing stood there. */
  typed: string | undefined;
  /** The word of the answer it belongs to. */
  word: string;
}

export interface Comparison {
  /** exact: the same letters; also: another right wording; diacritics: only dots left out. */
  status: "exact" | "also" | "diacritics" | "different";
  /** The answer, case and punctuation ignored: each letter ok, wrong or missing from the typed. */
  expected: Cell[];
  /** What was typed, the same way: each letter ok, wrong or extra. */
  typed: Cell[];
  slips: DiacriticSlip[];
}

/** Case and punctuation ignored, spaces collapsed: what two answers are compared as. */
export function normalise(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Short and long forms of a pronoun that say the same thing. */
const PRONOUNS = new Map([
  ["ma", "mina"],
  ["sa", "sina"],
  ["ta", "tema"],
  ["me", "meie"],
  ["te", "teie"],
  ["nad", "nemad"],
  ["mu", "minu"],
  ["su", "sinu"],
]);

/** The words in any order, each pronoun in its long form: equal for equal wordings. */
function wording(text: string): string {
  return normalise(text)
    .split(" ")
    .map((word) => PRONOUNS.get(word) ?? word)
    .sort()
    .join(" ");
}

type Edit =
  | { op: "keep"; expected: string }
  | { op: "replace"; expected: string; typed: string }
  | { op: "missing"; expected: string }
  | { op: "extra"; typed: string };

/** The fewest single-letter edits that turn the typed letters into the expected ones. */
function edits(expected: readonly string[], typed: readonly string[]): Edit[] {
  const rows = expected.length + 1;
  const cols = typed.length + 1;
  // cost[i * cols + j]: edits needed for expected[i..] against typed[j..]; walking forward from
  // the start then matches letters as early as it can, so a doubled letter's edit lands on the later one.
  const cost = new Array<number>(rows * cols).fill(0);
  const at = (i: number, j: number): number => cost[i * cols + j] ?? 0;
  for (let i = rows - 1; i >= 0; i--) cost[i * cols + cols - 1] = rows - 1 - i;
  for (let j = cols - 1; j >= 0; j--) cost[(rows - 1) * cols + j] = cols - 1 - j;
  for (let i = rows - 2; i >= 0; i--) {
    for (let j = cols - 2; j >= 0; j--) {
      const same = expected[i] === typed[j] ? 0 : 1;
      cost[i * cols + j] = Math.min(at(i + 1, j + 1) + same, at(i + 1, j) + 1, at(i, j + 1) + 1);
    }
  }
  const out: Edit[] = [];
  let i = 0;
  let j = 0;
  while (i < expected.length || j < typed.length) {
    const e = expected[i];
    const t = typed[j];
    // Prefer matching or replacing, so a wrong letter is one edit and not a gap and an extra.
    if (e !== undefined && t !== undefined) {
      const same = e === t ? 0 : 1;
      if (at(i, j) === at(i + 1, j + 1) + same) {
        out.push(
          same === 0 ? { op: "keep", expected: e } : { op: "replace", expected: e, typed: t },
        );
        i++;
        j++;
        continue;
      }
    }
    if (e !== undefined && at(i, j) === at(i + 1, j) + 1) {
      out.push({ op: "missing", expected: e });
      i++;
    } else if (t !== undefined) {
      out.push({ op: "extra", typed: t });
      j++;
    }
  }
  return out;
}

const isDiacritic = (char: string): char is DiacriticLetter => char in DIACRITICS;

/**
 * Compares the typed text with the answer letter by letter, ignoring case and punctuation. The
 * answer or an `alt` in another word order or with the other pronoun form is also right.
 */
export function compareAnswer(
  answer: string,
  typedText: string,
  alts: readonly string[] = [],
): Comparison {
  const wanted = normalise(answer);
  const given = normalise(typedText);
  const expected: Cell[] = [];
  const typed: Cell[] = [];
  const slips: DiacriticSlip[] = [];
  const words = wanted.split(" ");
  let wordIndex = 0;
  let onlyDotsMissing = true;
  let anyEdit = false;

  for (const edit of edits(Array.from(wanted), Array.from(given))) {
    const word = words[wordIndex] ?? "";
    if (edit.op === "keep") {
      expected.push({ char: edit.expected, mark: "ok" });
      typed.push({ char: edit.expected, mark: "ok" });
    } else if (edit.op === "replace") {
      anyEdit = true;
      expected.push({ char: edit.expected, mark: "wrong" });
      typed.push({ char: edit.typed, mark: "wrong" });
      if (isDiacritic(edit.expected)) {
        const { base, name } = DIACRITICS[edit.expected];
        slips.push({ letter: edit.expected, name, typed: edit.typed, word });
        if (edit.typed !== base) onlyDotsMissing = false;
      } else onlyDotsMissing = false;
    } else if (edit.op === "missing") {
      anyEdit = true;
      expected.push({ char: edit.expected, mark: "missing" });
      if (isDiacritic(edit.expected)) {
        slips.push({
          letter: edit.expected,
          name: DIACRITICS[edit.expected].name,
          typed: undefined,
          word,
        });
      }
      onlyDotsMissing = false;
    } else {
      anyEdit = true;
      typed.push({ char: edit.typed, mark: "extra" });
      onlyDotsMissing = false;
    }
    if ("expected" in edit && edit.expected === " ") wordIndex++;
  }
  const said = wording(given);
  const status = !anyEdit
    ? "exact"
    : [answer, ...alts].some((right) => wording(right) === said)
      ? "also"
      : onlyDotsMissing
        ? "diacritics"
        : "different";
  return { status, expected, typed, slips };
}

/** Plain sentences naming each missing or changed ä, õ, ö, ü. */
export function describeSlips(slips: readonly DiacriticSlip[]): string[] {
  return slips.map(({ letter, name, typed, word }) => {
    const base = DIACRITICS[letter].base;
    return typed === undefined || typed === base
      ? `Missing ${letter} (${name}) in "${word}"`
      : `Expected ${letter} (${name}) in "${word}", you typed ${typed}`;
  });
}
