import { describe, expect, it } from "vitest";
import { newWords } from "./marks";
import type { Label, Sentence, Word } from "./schema";

const w = (text: string, base: string, extra: Partial<Word> = {}, label?: Label[]): Word => ({
  text,
  base,
  parts: [{ text, meaning: text, ...(label ? { label } : {}) }],
  ...extra,
});

let n = 0;
const s = (words: Word[], patterns: string[] = [], introduces?: string): Sentence => {
  n += 1;
  return {
    id: `u01-l01-s${String(n).padStart(2, "0")}`,
    et: words.map((x) => x.text).join(" "),
    en: "-",
    words,
    patterns,
    ...(introduces ? { notes: [{ pattern: introduces, text: "the rule" }] } : {}),
  };
};

const marked = (sentences: Sentence[]) => {
  const marks = newWords(sentences);
  return sentences.map((x) => (marks.get(x.id) ?? []).map((i) => x.words[i]?.text));
};

describe("the new words of a sentence, from the course order", () => {
  it("marks a word whose base appears for the first time, and only then", () => {
    expect(
      marked([s([w("Ma", "mina"), w("elan", "elama")]), s([w("Ma", "mina"), w("elad", "elama")])]),
    ).toEqual([["Ma", "elan"], []]);
  });

  it("compares bases without case, and leaves names out", () => {
    expect(
      marked([s([w("Tere", "tere"), w("Anna", "Anna", { name: true })]), s([w("tere", "tere")])]),
    ).toEqual([["Tere"], []]);
  });

  it("marks the word carrying a pattern where it comes in: grammar the course has not shown", () => {
    const known = s([w("Ma", "mina"), w("elan", "elama", {}, ["1sg"]), w("linn", "linn")]);
    const brings = s(
      [w("Ma", "mina"), w("elan", "elama", {}, ["1sg"]), w("linnas", "linn", {}, ["in"])],
      ["case-where"],
      "case-where",
    );
    expect(marked([known, brings])[1]).toEqual(["linnas"]);
  });

  it("does not mark new grammar in a sentence that brings in no pattern", () => {
    const known = s([w("linn", "linn")]);
    const plain = s([w("linnas", "linn", {}, ["in"])], ["case-where"]);
    expect(marked([known, plain])[1]).toEqual([]);
  });

  it("does not count grammar met inside a fixed phrase as shown", () => {
    const phrase = s([w("Korrake", "kordama", { phrase: "Palun korrake" }, ["imp", "2pl"])]);
    const brings = s([w("Korrake", "kordama", {}, ["imp", "2pl"])], ["imperative"], "imperative");
    expect(marked([phrase, brings])[1]).toEqual(["Korrake"]);
  });

  it("falls back on the pattern's sign when its grammar is not new: the base that goes with it", () => {
    const before = [s([w("Ma", "mina")]), s([w("sest", "sest")]), s([w("ma", "mina")])];
    const brings = s([w("Ma", "mina"), w("sest", "sest")], ["sest"], "sest");
    const after = [
      s([w("sest", "sest"), w("ma", "mina")], ["sest"]),
      s([w("ma", "mina")]),
      s([w("sest", "sest")], ["sest"]),
    ];
    expect(marked([...before, brings, ...after])[3]).toEqual(["sest"]);
  });

  it("marks nothing for a pattern with no sign: a word as common outside it as in it", () => {
    const sentences = [
      s([w("Ma", "mina")]),
      s([w("ma", "mina")], ["word-order"], "word-order"),
      s([w("ma", "mina")]),
      s([w("ma", "mina")], ["word-order"]),
      s([w("ma", "mina")]),
      s([w("ma", "mina")]),
    ];
    expect(marked(sentences)[1]).toEqual([]);
  });
});
