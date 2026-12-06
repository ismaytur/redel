import { describe, expect, it } from "vitest";
import { splitSentence } from "./words.ts";

const word = (text: string) => ({ text, base: text, parts: [{ text, meaning: "x" }] });

describe("splitSentence", () => {
  it("keeps the spaces and punctuation between and after the words", () => {
    expect(
      splitSentence("Ma elan, aga ta ei ela.", ["Ma", "elan", "aga", "ta", "ei", "ela"].map(word)),
    ).toEqual([
      { kind: "word", index: 0 },
      { kind: "gap", text: " " },
      { kind: "word", index: 1 },
      { kind: "gap", text: ", " },
      { kind: "word", index: 2 },
      { kind: "gap", text: " " },
      { kind: "word", index: 3 },
      { kind: "gap", text: " " },
      { kind: "word", index: 4 },
      { kind: "gap", text: " " },
      { kind: "word", index: 5 },
      { kind: "gap", text: "." },
    ]);
  });

  it("finds a word that repeats at its own place, in order", () => {
    const pieces = splitSentence("Ja ja.", [word("Ja"), word("ja")]);
    expect(pieces.filter((p) => p.kind === "word")).toEqual([
      { kind: "word", index: 0 },
      { kind: "word", index: 1 },
    ]);
  });

  it("starts with the punctuation before the first word", () => {
    expect(splitSentence("„Tere!“", [word("Tere")])[0]).toEqual({ kind: "gap", text: "„" });
  });

  it("a word that is not in the sentence still shows, spaced, and nothing is lost", () => {
    const pieces = splitSentence("Ma elan.", [word("Ma"), word("xx"), word("yy")]);
    expect(pieces.filter((p) => p.kind === "word")).toHaveLength(3);
  });
});
