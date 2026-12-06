import { describe, expect, it } from "vitest";
import { buildCurriculum } from "../content/load";
import { patternsCurriculum } from "./fixture";
import { buildIndex, fold, search } from "./search";

const index = buildIndex(patternsCurriculum);
const ids = (query: string) => search(index, query).sentences.map((s) => s.id);

describe("search", () => {
  it("finds Estonian typed with the ä, õ, ö, ü marks", () => {
    expect(ids("käin")).toEqual(["u01-l02-s01"]);
    expect(ids("õpetaja")).toEqual(["u01-l01-s02"]);
  });

  it("finds Estonian typed without the ä, õ, ö, ü marks", () => {
    expect(ids("kain")).toEqual(["u01-l02-s01"]);
    expect(ids("opetaja")).toEqual(["u01-l01-s02"]);
  });

  it("finds a sentence by its English", () => {
    expect(ids("teacher")).toEqual(["u01-l01-s02"]);
    expect(ids("go to school")).toEqual(["u01-l02-s01"]);
  });

  it("finds patterns by title and by explanation", () => {
    expect(search(index, "in, at").patterns.map((p) => p.id)).toEqual(["case-where"]);
    expect(search(index, "oled").patterns.map((p) => p.id)).toEqual(["olema"]);
  });

  it("ignores case, punctuation and extra spaces", () => {
    expect(ids("  MA   Käin! ")).toEqual(["u01-l02-s01"]);
  });

  it("needs every word of the query to match", () => {
    expect(ids("kodus home")).toEqual(["u01-l01-s01", "u01-l02-s02"]);
    expect(ids("kodus school")).toEqual([]);
  });

  it("finds a word by its base form", () => {
    const c = buildCurriculum(undefined, [
      {
        id: "u01-l01",
        sentences: [
          {
            id: "u01-l01-s01",
            et: "Ma elan",
            en: "I live",
            words: [
              { text: "Ma", base: "mina", parts: [{ text: "Ma", meaning: "I" }] },
              { text: "elan", base: "elama", parts: [{ text: "elan", meaning: "live" }] },
            ],
            patterns: [],
          },
        ],
      },
    ]);
    expect(search(buildIndex(c), "elama").sentences).toHaveLength(1);
  });

  it("puts whole-word matches before matches inside a word, then curriculum order", () => {
    // "on" is a whole word in s02 of ladder 2 and sits inside "kodus"? no: inside "olen"? no; use "ma"
    expect(ids("ma")).toEqual(["u01-l01-s01", "u01-l02-s01"]);
    const sentence = (id: string, et: string) => ({
      id,
      et,
      en: "x",
      words: et.split(" ").map((text) => ({ text, base: text, parts: [{ text, meaning: "x" }] })),
      patterns: [],
    });
    const c = buildCurriculum(undefined, [
      {
        id: "u01-l01",
        sentences: [sentence("u01-l01-s01", "kotta"), sentence("u01-l01-s02", "ta on")],
      },
    ]);
    // "ta" is inside "kotta" (first in the curriculum) but a whole word in "ta on".
    expect(search(buildIndex(c), "ta").sentences.map((s) => s.id)).toEqual([
      "u01-l01-s02",
      "u01-l01-s01",
    ]);
  });

  it("an empty query finds nothing", () => {
    expect(search(index, "  ")).toEqual({ patterns: [], sentences: [], sentenceTotal: 0 });
    expect(search(index, "?!")).toEqual({ patterns: [], sentences: [], sentenceTotal: 0 });
  });

  it("returns at most the limit but counts every match", () => {
    const r = search(index, "ma", 1);
    expect(r.sentences).toHaveLength(1);
    expect(r.sentenceTotal).toBe(2);
  });

  it("folds ä, õ, ö, ü to a, o, o, u", () => {
    expect(fold("Äär, õõs, öö, üü")).toBe("aar oos oo uu");
  });

  it("stays fast over 2,000 sentences", () => {
    const pad = (n: number) => String(n).padStart(2, "0");
    // 20 units x 20 ladders x 5 sentences
    const files = Array.from({ length: 400 }, (_, l) => ({
      id: `u${pad(Math.floor(l / 20) + 1)}-l${pad((l % 20) + 1)}`,
      sentences: Array.from({ length: 5 }, (_, i) => ({
        id: `u${pad(Math.floor(l / 20) + 1)}-l${pad((l % 20) + 1)}-s${pad(i + 1)}`,
        et: `Ma käin koolis number ${String(l * 5 + i)}`,
        en: `I go to school number ${String(l * 5 + i)}`,
        words: [{ text: "Ma", base: "mina", parts: [{ text: "Ma", meaning: "I" }] }],
        patterns: [],
      })),
    }));
    const bigIndex = buildIndex(buildCurriculum(undefined, files));
    expect(bigIndex.sentences).toHaveLength(2000);
    const start = performance.now();
    for (let i = 0; i < 20; i++) search(bigIndex, "go scho 19");
    expect((performance.now() - start) / 20).toBeLessThan(25);
  });
});
