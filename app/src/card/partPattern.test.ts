import { describe, expect, it } from "vitest";
import { PatternsFile } from "../content/schema.ts";
import { PART_PATTERNS, partPattern } from "./partPattern.ts";

const patternsFile = import.meta.glob("../../../content/patterns.json", {
  eager: true,
  import: "default",
});

describe("the pattern a part links to", () => {
  it("is always a pattern the course has", () => {
    const [file] = Object.values(patternsFile);
    const ids = new Set(PatternsFile.parse(file).patterns.map((p) => p.id));
    expect(PART_PATTERNS.filter((id) => !ids.has(id))).toEqual([]);
  });

  it("is none for a part with no label", () => {
    expect(partPattern(undefined, ["case-where"])).toBeUndefined();
  });

  it("is the case's most general page, unless the sentence uses a more fitting one", () => {
    expect(partPattern(["part"], [])).toBe("part-object");
    expect(partPattern(["part"], ["numbers", "part-number"])).toBe("part-number");
    expect(partPattern(["ad"], ["time-l"])).toBe("time-l");
  });

  it("goes by the case before the plural, and the plural's own page for a plural case", () => {
    expect(partPattern(["pl"], [])).toBe("plural");
    expect(partPattern(["pl", "part"], [])).toBe("part-plural");
    expect(partPattern(["in", "pl"], [])).toBe("plural-cases");
  });

  it("goes by the tense or mood before the person", () => {
    expect(partPattern(["1sg"], [])).toBe("present");
    expect(partPattern(["past", "1sg"], [])).toBe("past");
    expect(partPattern(["cond", "1sg"], ["cond-if"])).toBe("cond-if");
  });
});
