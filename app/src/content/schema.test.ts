import { describe, expect, it } from "vitest";
import { contentJsonSchemas } from "./json-schema";
import { FormsFile, LadderFile, PatternsFile, SoundsFile, UnitFile } from "./schema";

const glob = (files: Record<string, unknown>) => Object.entries(files);

const generated = glob(
  import.meta.glob("../../../tools/content_check/content.schema.json", {
    eager: true,
    import: "default",
  }),
);
const fixture = import.meta.glob("../../../tools/tests/fixtures/content/**/*.json", {
  eager: true,
  import: "default",
});
const content = import.meta.glob("../../../content/**/*.json", { eager: true, import: "default" });

function schemaFor(path: string) {
  if (path.endsWith("/patterns.json")) return PatternsFile;
  if (path.endsWith("/unit.json")) return UnitFile;
  if (path.endsWith("/sounds.json")) return SoundsFile;
  if (path.endsWith("/forms.json")) return FormsFile;
  return LadderFile;
}

const fixtureLadder = (): unknown =>
  structuredClone(fixture["../../../tools/tests/fixtures/content/units/u01/u01-l01.json"]);

describe("content format", () => {
  it("the Python check's JSON Schema is generated from this format (./redel content:schema)", () => {
    expect(generated).toHaveLength(1);
    expect(generated[0]?.[1]).toEqual(contentJsonSchemas());
  });

  it("accepts every file of the passing fixture", () => {
    expect(Object.keys(fixture).length).toBeGreaterThanOrEqual(4);
    for (const [path, data] of Object.entries(fixture)) {
      expect(schemaFor(path).safeParse(data).success, path).toBe(true);
    }
  });

  it("a sentence may give alt wordings, but not an empty list of them", () => {
    const withAlt = (alt: string[]) => {
      const ladder = LadderFile.parse(fixtureLadder());
      return LadderFile.safeParse({
        ...ladder,
        sentences: ladder.sentences.map((sentence) => ({ ...sentence, alt })),
      }).success;
    };
    expect(withAlt(["Mina olen Anna."])).toBe(true);
    expect(withAlt([])).toBe(false);
  });

  it("accepts every file in content/", () => {
    expect(Object.keys(content).length).toBeGreaterThanOrEqual(13);
    for (const [path, data] of Object.entries(content)) {
      expect(schemaFor(path).safeParse(data).error?.issues ?? [], path).toEqual([]);
    }
  });

  it("refuses a label outside the vocabulary", () => {
    const ladder = fixtureLadder() as {
      sentences: { words: { parts: { label?: string[] }[] }[] }[];
    };
    const part = ladder.sentences[0]?.words[3]?.parts[1];
    if (part) part.label = ["first-person"];
    expect(LadderFile.safeParse(ladder).success).toBe(false);
  });

  it("refuses a field the format does not have", () => {
    const ladder = fixtureLadder() as { sentences: Record<string, unknown>[] };
    const sentence = ladder.sentences[0];
    if (sentence) sentence.translation = "x";
    expect(LadderFile.safeParse(ladder).success).toBe(false);
  });

  it("refuses text that is empty or starts or ends with a space", () => {
    const ladder = fixtureLadder() as { sentences: { en: string }[] };
    for (const en of ["", " Hello", "Hello "]) {
      const sentence = ladder.sentences[0];
      if (sentence) sentence.en = en;
      expect(LadderFile.safeParse(ladder).success, JSON.stringify(en)).toBe(false);
    }
  });

  it("refuses a sentence id that is not <ladder>-sNN", () => {
    const ladder = fixtureLadder() as { sentences: { id: string }[] };
    const sentence = ladder.sentences[0];
    if (sentence) sentence.id = "u01-l01-1";
    expect(LadderFile.safeParse(ladder).success).toBe(false);
  });
});
