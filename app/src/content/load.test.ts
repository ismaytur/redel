import { describe, expect, it } from "vitest";
import { buildCurriculum } from "./load";

const word = { text: "Tere", base: "tere", parts: [{ text: "Tere", meaning: "hello" }] };
const sentence = (id: string, patterns: string[] = []) => ({
  id,
  et: "Tere",
  en: "Hello",
  words: [word],
  patterns,
});
const patternsFile = {
  patterns: [
    { id: "greet", title: "Greeting", explanation: "Say it.", kind: "P", ladder: "u01-l01" },
    { id: "quote", title: "Quoted", explanation: "Heard.", kind: "R", ladder: "u01-l02" },
  ],
};

describe("building the curriculum from content files", () => {
  it("puts sentences in curriculum order whatever order the files come in", () => {
    const c = buildCurriculum(patternsFile, [
      { id: "u02-l01", sentences: [sentence("u02-l01-s01")] },
      { id: "u01-l02", sentences: [sentence("u01-l02-s01")] },
      { id: "u01-l01", sentences: [sentence("u01-l01-s02"), sentence("u01-l01-s01")] },
    ]);
    expect(c.order.map((s) => s.id)).toEqual([
      "u01-l01-s01",
      "u01-l01-s02",
      "u01-l02-s01",
      "u02-l01-s01",
    ]);
    // The scheduler sorts by unit, ladder and position, which the ids carry.
    expect(c.order.find((s) => s.id === "u01-l01-s01")).toMatchObject({
      unit: 1,
      ladder: 1,
      position: 1,
    });
  });

  it("a sentence that uses a recognise-only pattern is marked so", () => {
    const c = buildCurriculum(patternsFile, [
      {
        id: "u01-l01",
        sentences: [
          sentence("u01-l01-s01", ["greet"]),
          sentence("u01-l01-s02", ["greet", "quote"]),
        ],
      },
    ]);
    expect(c.order.map((s) => s.stopsAtListen)).toEqual([false, true]);
  });

  it("has no sentences when there are no ladder files yet", () => {
    const c = buildCurriculum(undefined, []);
    expect(c.order).toEqual([]);
    expect(c.sentences.size).toBe(0);
  });

  it("has each base's key forms from the forms file", () => {
    const forms = { overrides: {}, forms: { tere: ["tere", "tere", "teret"] } };
    const c = buildCurriculum(patternsFile, [], [], forms);
    expect(c.forms.get("tere")).toEqual(["tere", "tere", "teret"]);
    expect(buildCurriculum(patternsFile, []).forms.size).toBe(0);
    expect(() => buildCurriculum(patternsFile, [], [], { forms: { tere: ["tere"] } })).toThrow();
  });

  it("refuses a ladder file that is not in the content format", () => {
    expect(() =>
      buildCurriculum(patternsFile, [{ id: "u01-l01", sentences: [{ id: "x" }] }]),
    ).toThrow();
  });
});
