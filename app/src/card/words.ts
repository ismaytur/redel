import type { Sentence } from "../content/schema.ts";

/** A piece of the sentence as written: a word (by its index in `words`) or what lies between. */
export type Piece = { kind: "gap"; text: string } | { kind: "word"; index: number };

/** Cuts the sentence into its words and the spaces and punctuation between them, in order. */
export function splitSentence(et: string, words: Sentence["words"]): Piece[] {
  const pieces: Piece[] = [];
  let from = 0;
  for (const [index, word] of words.entries()) {
    const found = et.indexOf(word.text, from);
    if (found < 0) {
      // Not in the sentence (the content check refuses this): show the rest plainly.
      return [
        ...pieces,
        ...words
          .slice(index)
          .flatMap((w, k): Piece[] => [
            ...(k > 0 ? [{ kind: "gap", text: " " } as const] : []),
            { kind: "word", index: index + k },
          ]),
      ];
    }
    if (found > from) pieces.push({ kind: "gap", text: et.slice(from, found) });
    pieces.push({ kind: "word", index });
    from = found + word.text.length;
  }
  if (from < et.length) pieces.push({ kind: "gap", text: et.slice(from) });
  return pieces;
}

/** A word with the punctuation right after it (`kohvi` + `.`), or the space between. */
export type Token = { kind: "gap"; text: string } | { kind: "word"; index: number; after: string };

/** Joins each word to the punctuation that follows it, so a line never starts with a comma. */
export function wordsWithPunctuation(pieces: readonly Piece[]): Token[] {
  const tokens: Token[] = [];
  for (const piece of pieces) {
    const last = tokens.at(-1);
    if (piece.kind === "word") {
      tokens.push({ kind: "word", index: piece.index, after: "" });
      continue;
    }
    const stuck = /^\S*/.exec(piece.text)?.[0] ?? "";
    if (last?.kind === "word" && stuck !== "") last.after = stuck;
    const rest = last?.kind === "word" ? piece.text.slice(stuck.length) : piece.text;
    if (rest !== "") tokens.push({ kind: "gap", text: rest });
  }
  return tokens;
}
