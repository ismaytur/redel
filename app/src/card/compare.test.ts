import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { compareAnswer, describeSlips, normalise, type Cell } from "./compare";

const line = (cells: Cell[]) => cells.map((c) => `${c.char}:${c.mark}`).join(" ");
const marks = (cells: Cell[]) => cells.map((c) => c.mark);

describe("normalise", () => {
  it("ignores case", () => {
    expect(normalise("MA Elan TALLINNAS")).toBe("ma elan tallinnas");
  });

  it("ignores punctuation, so a missing full stop or comma is not a difference", () => {
    expect(normalise("Ma elan, aga ta ei ela.")).toBe("ma elan aga ta ei ela");
    expect(normalise("Kas sa tuled?!")).toBe("kas sa tuled");
  });

  it("collapses spaces and trims the ends", () => {
    expect(normalise("  ma   elan \n")).toBe("ma elan");
  });

  it("keeps ä, õ, ö and ü as their own letters, in capitals too", () => {
    expect(normalise("ÄÕÖÜ")).toBe("äõöü");
  });

  it("reads a letter typed as a base letter plus a combining mark as the one letter", () => {
    expect(normalise("ä")).toBe("ä");
  });
});

describe("compareAnswer: right answers", () => {
  it("an identical answer is exact, every letter ok", () => {
    const c = compareAnswer("Ma elan Tallinnas.", "Ma elan Tallinnas.");
    expect(c.status).toBe("exact");
    expect(marks(c.expected).every((m) => m === "ok")).toBe(true);
    expect(marks(c.typed).every((m) => m === "ok")).toBe(true);
    expect(c.slips).toEqual([]);
  });

  it("different case is exact", () => {
    expect(compareAnswer("Ma elan Tallinnas.", "ma ELAN tallinnas").status).toBe("exact");
  });

  it("different punctuation is exact", () => {
    expect(compareAnswer("Ma elan Tallinnas.", "ma elan, tallinnas?").status).toBe("exact");
  });

  it("extra spaces are not a difference", () => {
    expect(compareAnswer("Ma elan.", "  ma    elan ").status).toBe("exact");
  });
});

describe("compareAnswer: marked letter by letter", () => {
  it("a wrong letter is wrong in both lines", () => {
    const c = compareAnswer("kool", "kuol");
    expect(line(c.expected)).toBe("k:ok o:wrong o:ok l:ok");
    expect(line(c.typed)).toBe("k:ok u:wrong o:ok l:ok");
    expect(c.status).toBe("different");
  });

  it("a letter left out is missing from the answer line", () => {
    const c = compareAnswer("kooli", "koli");
    expect(line(c.expected)).toBe("k:ok o:ok o:missing l:ok i:ok");
    expect(line(c.typed)).toBe("k:ok o:ok l:ok i:ok");
    expect(c.status).toBe("different");
  });

  it("a letter too many is extra in the typed line", () => {
    const c = compareAnswer("kool", "kooll");
    expect(line(c.expected)).toBe("k:ok o:ok o:ok l:ok");
    expect(line(c.typed)).toBe("k:ok o:ok o:ok l:ok l:extra");
    expect(c.status).toBe("different");
  });

  it("a missing space is marked in the answer, an extra space in the typed text", () => {
    expect(line(compareAnswer("ma elan", "maelan").expected)).toBe(
      "m:ok a:ok  :missing e:ok l:ok a:ok n:ok",
    );
    expect(line(compareAnswer("maelan", "ma elan").typed)).toBe(
      "m:ok a:ok  :extra e:ok l:ok a:ok n:ok",
    );
  });

  it("a whole missing word is every one of its letters missing", () => {
    const c = compareAnswer("ma elan siin", "ma elan");
    expect(marks(c.expected).slice(-5)).toEqual([
      "missing",
      "missing",
      "missing",
      "missing",
      "missing",
    ]);
    expect(marks(c.typed).every((m) => m === "ok")).toBe(true);
  });

  it("nothing typed marks the whole answer missing", () => {
    const c = compareAnswer("ma elan", "");
    expect(c.status).toBe("different");
    expect(marks(c.expected).every((m) => m === "missing")).toBe(true);
    expect(c.typed).toEqual([]);
  });

  it("marks only the differing letters in a longer sentence", () => {
    const c = compareAnswer("Ma elan Tallinnas.", "Ma elan Tallinas.");
    expect(c.expected.filter((x) => x.mark !== "ok")).toEqual([{ char: "n", mark: "missing" }]);
    expect(c.typed.every((x) => x.mark === "ok")).toBe(true);
  });
});

describe("compareAnswer: missing ä, õ, ö, ü", () => {
  it.each([
    ["ä", "käsi", "kasi", "a with two dots"],
    ["õ", "kõik", "kok", "o with a tilde"],
    ["ö", "töö", "too", "o with two dots"],
    ["ü", "süüa", "suua", "u with two dots"],
  ])("%s typed without its dots is named", (letter, answer, typed, name) => {
    const c = compareAnswer(answer, typed);
    expect(c.slips.length).toBeGreaterThan(0);
    expect(c.slips[0]).toMatchObject({ letter, name, word: answer });
    expect(describeSlips(c.slips)[0]).toBe(`Missing ${letter} (${name}) in "${answer}"`);
  });

  it("ä typed as a is the diacritics status, not different", () => {
    expect(compareAnswer("Ma käin koolis.", "ma kain koolis").status).toBe("diacritics");
  });

  it("every missing dotted letter in the sentence is named, with its word", () => {
    const c = compareAnswer("Ma söön õuna.", "ma soon ouna");
    expect(c.status).toBe("diacritics");
    expect(describeSlips(c.slips)).toEqual([
      'Missing ö (o with two dots) in "söön"',
      'Missing ö (o with two dots) in "söön"',
      'Missing õ (o with a tilde) in "õuna"',
    ]);
  });

  it("a dotted letter left out altogether is named as missing", () => {
    const c = compareAnswer("kõik", "kik");
    expect(c.status).toBe("different");
    expect(describeSlips(c.slips)).toEqual(['Missing õ (o with a tilde) in "kõik"']);
  });

  it("a wrong dotted letter is named for what it should be", () => {
    const c = compareAnswer("kõik", "köik");
    expect(c.status).toBe("different");
    expect(describeSlips(c.slips)).toEqual(['Expected õ (o with a tilde) in "kõik", you typed ö']);
  });

  it("a dotted letter that was typed correctly is not a slip", () => {
    expect(compareAnswer("käsi", "käsi").slips).toEqual([]);
  });

  it("dots typed where the answer has none are an ordinary wrong letter, not a slip", () => {
    const c = compareAnswer("kasi", "käsi");
    expect(c.slips).toEqual([]);
    expect(c.status).toBe("different");
  });

  it("missing dots together with another mistake stay different but are still named", () => {
    const c = compareAnswer("käsi", "kasu");
    expect(c.status).toBe("different");
    expect(c.slips).toHaveLength(1);
  });
});

describe("compareAnswer: properties", () => {
  const sentence = fc.stringMatching(/^[a-zäõöüšž ,.!?]{0,40}$/);

  it("a sentence always matches itself, however it is written", () => {
    fc.assert(
      fc.property(sentence, (s) => {
        expect(compareAnswer(s, s.toUpperCase()).status).toBe("exact");
      }),
    );
  });

  it("the ok letters of both lines spell the same text", () => {
    fc.assert(
      fc.property(sentence, sentence, (a, b) => {
        const c = compareAnswer(a, b);
        const oks = (cells: Cell[]) =>
          cells
            .filter((x) => x.mark === "ok")
            .map((x) => x.char)
            .join("");
        expect(oks(c.expected)).toBe(oks(c.typed));
      }),
    );
  });

  it("the answer line spells the normalised answer and the typed line the normalised typing", () => {
    fc.assert(
      fc.property(sentence, sentence, (a, b) => {
        const c = compareAnswer(a, b);
        expect(c.expected.map((x) => x.char).join("")).toBe(normalise(a));
        expect(c.typed.map((x) => x.char).join("")).toBe(normalise(b));
      }),
    );
  });
});

describe("equal answers", () => {
  const status = (answer: string, typed: string, alts?: string[]) =>
    compareAnswer(answer, typed, alts).status;

  it("accepts the same words in another order", () => {
    expect(status("Täna ma käin koolis.", "ma käin täna koolis")).toBe("also");
  });

  it.each([
    ["ma", "mina"],
    ["sa", "sina"],
    ["ta", "tema"],
    ["me", "meie"],
    ["te", "teie"],
    ["nad", "nemad"],
    ["mu", "minu"],
    ["su", "sinu"],
  ])("accepts %s and %s for each other", (short, long) => {
    expect(status(`Kas ${short} tead?`, `kas ${long} tead`)).toBe("also");
    expect(status(`Kas ${long} tead?`, `kas ${short} tead`)).toBe("also");
  });

  it("accepts another order and the other pronoun form together", () => {
    expect(status("Mina olen Mari.", "Mari olen ma")).toBe("also");
  });

  it("accepts an alt, also in another order or with the other pronoun form", () => {
    const alts = ["Minu nimi on Mari."];
    expect(status("Ma olen Mari.", "minu nimi on Mari", alts)).toBe("also");
    expect(status("Ma olen Mari.", "mu nimi on Mari", alts)).toBe("also");
    expect(status("Ma olen Mari.", "Mari on mu nimi", alts)).toBe("also");
  });

  it("prefers an alt typed right over a missing mark in the answer", () => {
    expect(status("Näen.", "naen", ["Naen."])).toBe("also");
  });

  it.each([
    ["a word missing", "olen Mari"],
    ["a word too many", "ma olen ka Mari"],
    ["a word twice", "ma ma olen Mari"],
    ["another pronoun", "sa olen Mari"],
    ["another case of the pronoun", "mul olen Mari"],
    ["a misspelt word in another order", "Mari ma olem"],
    ["a missing mark in an alt", "mina naen Marit"],
  ])("is still Not quite with %s", (_, typed) => {
    expect(status("Mina olen Mari.", typed, ["Mina näen Marit."])).toBe("different");
  });
});

describe("reordering", () => {
  const status = (answer: string, typed: string) => compareAnswer(answer, typed).status;

  it("a word cannot move across a comma", () => {
    expect(status("Ta elab soos, mitte metsas.", "ta elab metsas mitte soos")).toBe("different");
  });

  it("words cannot move between the sentences of one card", () => {
    expect(status("Mari on siin. Jaan on seal!", "Mari on seal Jaan on siin")).toBe("different");
    expect(status("Kas Mari tuleb? Jaan läheb.", "kas Jaan tuleb Mari läheb")).toBe("different");
  });

  it("words still move within each clause, however the typed text is punctuated", () => {
    expect(status("Täna ma töötan, homme ma puhkan.", "ma töötan täna ma puhkan homme")).toBe(
      "also",
    );
  });

  it("an ordinal's full stop and a decimal comma do not end a clause", () => {
    expect(status("Ma sündisin 21. detsembril.", "21 detsembril ma sündisin")).toBe("also");
    expect(status("Siin elab 1,4 miljonit.", "1,4 miljonit elab siin")).toBe("also");
  });

  it("forgives missing marks in a reordered answer and names them", () => {
    const c = compareAnswer("Täna ma käin tööl.", "mina kain täna tool");
    expect(c.status).toBe("diacritics");
    expect(describeSlips(c.slips)).toEqual([
      'Missing ä (a with two dots) in "käin"',
      'Missing ö (o with two dots) in "tööl"',
      'Missing ö (o with two dots) in "tööl"',
    ]);
  });

  it("does not forgive missing marks across a comma", () => {
    expect(status("Ta on tööl, mitte siin.", "ta on siin mitte tool")).toBe("different");
  });

  it("does not forgive the wrong mark in a reordered answer", () => {
    expect(status("Täna ma käin.", "ma kõin täna")).toBe("different");
  });
});
