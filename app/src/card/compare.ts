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

/** A word with each pronoun in its long form. */
const long = (word: string): string => PRONOUNS.get(word) ?? word;

/** The words of each clause: split at . ! ? , but not inside a number or after an ordinal. */
function clauses(text: string): string[][] {
  return text
    .replace(/(\d)\.(?=\s+\p{Ll})/gu, "$1")
    .split(/[.!?,](?!\d)/)
    .map((clause) => normalise(clause))
    .filter((clause) => clause !== "")
    .map((clause) => clause.split(" "));
}

/** Whether `typed` is `word` with some or all of its ä, õ, ö, ü typed as the plain letter. */
function lacksOnlyMarks(typed: string, word: string): boolean {
  const letters = Array.from(typed);
  const wanted = Array.from(word);
  return (
    letters.length === wanted.length &&
    wanted.every(
      (w, i) => letters[i] === w || (isDiacritic(w) && letters[i] === DIACRITICS[w].base),
    )
  );
}

/**
 * The typed words with any left-out marks put back, if they are the words of `right` in any order
 * within each clause, with either form of a pronoun; undefined otherwise.
 */
function reworded(right: string, typed: string): string | undefined {
  const words = typed.split(" ");
  const parts = clauses(right);
  if (parts.reduce((sum, clause) => sum + clause.length, 0) !== words.length) return undefined;
  const out: string[] = [];
  let start = 0;
  for (const clause of parts) {
    const left = [...clause];
    const chunk = words.slice(start, start + clause.length);
    start += clause.length;
    const restored: (string | undefined)[] = chunk.map((word) => {
      const at = left.findIndex((w) => long(w) === long(word));
      if (at < 0) return undefined;
      left.splice(at, 1);
      return word;
    });
    for (const [i, word] of chunk.entries()) {
      if (restored[i] !== undefined) continue;
      const at = left.findIndex((w) => lacksOnlyMarks(word, w));
      if (at < 0) return undefined;
      restored[i] = left.splice(at, 1)[0];
    }
    out.push(...restored.map((word) => word ?? ""));
  }
  return out.join(" ");
}

/** Aligns two normalised texts letter by letter. */
function letterByLetter(wanted: string, given: string): Comparison {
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
  const status = !anyEdit ? "exact" : onlyDotsMissing ? "diacritics" : "different";
  return { status, expected, typed, slips };
}

/**
 * Compares the typed text with the answer letter by letter, ignoring case and punctuation. The
 * answer or an `alt` reordered within its clauses or with the other pronoun form is also right; so
 * is the answer reworded that way with marks left out, which are then named.
 */
export function compareAnswer(
  answer: string,
  typedText: string,
  alts: readonly string[] = [],
): Comparison {
  const given = normalise(typedText);
  const own = letterByLetter(normalise(answer), given);
  if (own.status === "exact") return own;
  if ([answer, ...alts].some((right) => reworded(right, given) === given)) {
    return { ...own, status: "also" };
  }
  if (own.status === "diacritics") return own;
  const restored = reworded(answer, given);
  return restored === undefined ? own : letterByLetter(restored, given);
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
