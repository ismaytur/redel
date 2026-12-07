import { describe, expect, it } from "vitest";
import { buildCurriculum } from "../content/load";
import { flagSentence, recordAnswer, recordTime } from "../progress/record";
import { emptyProgress, type Progress } from "../progress/schema";
import { grade } from "../srs/schedule";
import { fixtureCurriculum, ladderCurriculum } from "../testing";
import {
  currentLadder,
  finish,
  ladderProgress,
  wordsMet,
  flaggedSentences,
  isLearned,
  isStrong,
  patternsMet,
  progressStats,
  unitProgress,
  weeklyMinutes,
  wordsKnown,
} from "./stats";

const word = (text: string, base: string, name?: true) => ({
  text,
  base,
  parts: [{ text, meaning: base }],
  ...(name ? { name } : {}),
});
const sentence = (id: string, words: ReturnType<typeof word>[], patterns: string[] = []) => ({
  id,
  et: words.map((w) => w.text).join(" "),
  en: `English ${id}`,
  words,
  patterns,
});
const pattern = (id: string) => ({
  id,
  title: id,
  explanation: "x",
  kind: "P",
  ladder: "u01-l01",
});

const curriculum = buildCurriculum({ patterns: [pattern("a"), pattern("b"), pattern("c")] }, [
  {
    id: "u01-l01",
    sentences: [
      sentence("u01-l01-s01", [word("Mina", "mina"), word("Mari", "Mari", true)], ["a"]),
      sentence("u01-l01-s02", [word("Tere", "tere")], ["a", "b"]),
    ],
  },
  { id: "u02-l01", sentences: [sentence("u02-l01-s01", [word("Kool", "kool")], ["c"])] },
]);

const day = (d: number, h = 9) => new Date(2027, 2, d, h);
/** Progress with the sentence at the given box (set directly: the scheduler's own states). */
const atBox = (p: Progress, id: string, box: number): Progress => ({
  ...p,
  schedules: { ...p.schedules, [id]: { ...grade(undefined, "good", day(1)), box } },
});

describe("learned and strong, from the scheduler's boxes", () => {
  it("learned is box 2 and up (shown in Listen or beyond); a new sentence is not", () => {
    const s = (box: number) => ({ ...grade(undefined, "good", day(1)), box });
    expect(isLearned(undefined)).toBe(false);
    expect(isLearned(s(1))).toBe(false);
    expect(isLearned(s(2))).toBe(true);
  });

  it("strong is box 4 and up (shown in Recall)", () => {
    const s = (box: number) => ({ ...grade(undefined, "good", day(1)), box });
    expect(isStrong(s(3))).toBe(false);
    expect(isStrong(s(4))).toBe(true);
  });

  it("a sentence that fell back to box 0 is no longer learned", () => {
    const p = recordAnswer(
      atBox(emptyProgress(), "u01-l01-s01", 3),
      "u01-l01-s01",
      "again",
      day(2),
      "d",
    );
    expect(isLearned(p.schedules["u01-l01-s01"])).toBe(false);
  });
});

describe("sentences learned per unit", () => {
  it("counts learned of total for each unit", () => {
    let p = atBox(emptyProgress(), "u01-l01-s01", 2);
    p = atBox(p, "u01-l01-s02", 1);
    expect(unitProgress(p, curriculum)).toEqual([
      { unit: 1, title: undefined, learned: 1, total: 2 },
      { unit: 2, title: undefined, learned: 0, total: 1 },
    ]);
  });
});

describe("patterns met", () => {
  it("counts the patterns of started sentences, once each, of all patterns", () => {
    const p = recordAnswer(emptyProgress(), "u01-l01-s02", "again", day(1), "d");
    expect(patternsMet(p, curriculum)).toEqual({ met: 2, total: 3 });
    const q = recordAnswer(p, "u01-l01-s01", "again", day(1), "d");
    expect(patternsMet(q, curriculum)).toEqual({ met: 2, total: 3 });
  });

  it("is none with nothing started", () => {
    expect(patternsMet(emptyProgress(), curriculum)).toEqual({ met: 0, total: 3 });
  });
});

describe("words known", () => {
  it("counts distinct bases of strong sentences only, leaving out proper names", () => {
    let p = atBox(emptyProgress(), "u01-l01-s01", 4);
    p = atBox(p, "u01-l01-s02", 3);
    expect(wordsKnown(p, curriculum)).toBe(1);
  });

  it("counts a base once however many strong sentences use it", () => {
    let p = atBox(emptyProgress(), "u01-l01-s01", 5);
    p = atBox(p, "u02-l01-s01", 4);
    expect(wordsKnown(p, curriculum)).toBe(2);
  });
});

describe("words met", () => {
  it("counts distinct bases of every started sentence, leaving out proper names", () => {
    const p = atBox(atBox(emptyProgress(), "u01-l01-s01", 0), "u01-l01-s02", 1);
    expect(wordsMet(p, curriculum)).toBe(2);
    expect(wordsMet(emptyProgress(), curriculum)).toBe(0);
  });
});

describe("current ladder", () => {
  const started = (...ids: string[]) => ids.reduce((p, id) => atBox(p, id, 1), emptyProgress());

  it("is the ladder of the first sentence not started, counted within its unit", () => {
    const course = ladderCurriculum();
    expect(currentLadder(emptyProgress(), course)).toEqual({ unit: 1, ladder: 1, ladders: 2 });
    const two = started("u01-l01-s01", "u01-l01-s02");
    expect(currentLadder(two, course)).toEqual({ unit: 1, ladder: 1, ladders: 2 });
    expect(currentLadder(atBox(two, "u01-l01-s03", 1), course)).toEqual({
      unit: 1,
      ladder: 2,
      ladders: 2,
    });
  });

  it("moves to the next unit, and is none once every sentence is started", () => {
    const first = started("u01-l01-s01", "u01-l01-s02");
    expect(currentLadder(first, curriculum)).toEqual({ unit: 2, ladder: 1, ladders: 1 });
    expect(currentLadder(atBox(first, "u02-l01-s01", 1), curriculum)).toBeUndefined();
  });
});

describe("ladders of a unit", () => {
  it("gives each ladder its title, kind, and how many are met and learned", () => {
    const p = atBox(atBox(emptyProgress(), "u01-l02-s01", 2), "u01-l02-s02", 0);
    expect(ladderProgress(p, ladderCurriculum(), 1)).toMatchObject([
      { number: 1, title: "Tervitused", story: false, met: 0, learned: 0, total: 3 },
      { number: 2, title: "Hommik", story: true, met: 2, learned: 1, total: 3 },
    ]);
  });
});

describe("finish date", () => {
  const course = fixtureCurriculum(7);
  const perDay = (value: number): Progress => ({
    ...emptyProgress(),
    settings: {
      ...emptyProgress().settings,
      newPerDay: { value, at: "2027-03-01T00:00:00.000Z" },
    },
  });

  it("is the day the last sentence is started at the learner's limit, counting today", () => {
    expect(finish(perDay(3), course, "2027-03-10")).toEqual({
      unit: 1,
      newPerDay: 3,
      remaining: 7,
      date: "2027-03-12",
    });
    expect(finish(perDay(7), course, "2027-03-10")?.date).toBe("2027-03-10");
  });

  it("counts only what is left, and what today's limit has left", () => {
    let p = perDay(3);
    for (const id of ["u01-l01-s01", "u01-l01-s02", "u01-l01-s03"])
      p = recordAnswer(p, id, "good", day(10), "d");
    // Today's three are used up: four left take tomorrow and the day after.
    expect(finish(p, course, "2027-03-10")).toMatchObject({ remaining: 4, date: "2027-03-12" });
    // The next day three of them fit at once.
    expect(finish(p, course, "2027-03-11")?.date).toBe("2027-03-12");
  });

  it("has no date at 0 a day or with nothing left", () => {
    expect(finish(perDay(0), course, "2027-03-10")).toMatchObject({ date: undefined });
    const done = atBox(emptyProgress(), "u01-l01-s01", 1);
    expect(finish(done, fixtureCurriculum(1), "2027-03-10")).toMatchObject({
      remaining: 0,
      date: undefined,
    });
  });
});

describe("minutes per week", () => {
  it("adds 7-day windows ending today, newest first, in whole minutes, over all devices", () => {
    let p = recordTime(emptyProgress(), "phone", day(10), 600);
    p = recordTime(p, "desk", day(10), 90);
    p = recordTime(p, "phone", day(3), 300);
    const weeks = weeklyMinutes(p, "2027-03-10", 3);
    expect(weeks.map((w) => w.end)).toEqual(["2027-03-10", "2027-03-03", "2027-02-24"]);
    expect(weeks.map((w) => w.minutes)).toEqual([12, 5, 0]);
  });

  it("a day belongs to one window only (the 7-day edge)", () => {
    const first = recordTime(emptyProgress(), "phone", day(4), 600);
    expect(weeklyMinutes(first, "2027-03-10", 2).map((w) => w.minutes)).toEqual([10, 0]);
    const last = recordTime(emptyProgress(), "phone", day(3), 600);
    expect(weeklyMinutes(last, "2027-03-10", 2).map((w) => w.minutes)).toEqual([0, 10]);
  });
});

describe("flagged sentences", () => {
  it("lists them with their text, newest first, one per sentence", () => {
    let p = flagSentence(emptyProgress(), "u01-l01-s01", "odd", day(1));
    p = flagSentence(p, "u02-l01-s01", "wrong case", day(2));
    p = flagSentence(p, "u01-l01-s01", "still odd", day(3));
    expect(flaggedSentences(p, curriculum).map((f) => [f.sentenceId, f.note, f.et, f.en])).toEqual([
      ["u01-l01-s01", "still odd", "Mina Mari", "English u01-l01-s01"],
      ["u02-l01-s01", "wrong case", "Kool", "English u02-l01-s01"],
    ]);
  });

  it("keeps a flag whose sentence has left the content, without text", () => {
    const p = flagSentence(emptyProgress(), "u09-l09-s09", "gone", day(1));
    expect(flaggedSentences(p, curriculum)[0]).toMatchObject({ et: undefined, en: undefined });
  });
});

describe("progressStats", () => {
  it("is empty for a new learner, and the streak counts from the injected day", () => {
    const stats = progressStats(emptyProgress(), curriculum, "2027-03-10");
    expect(stats).toMatchObject({ words: { met: 0, known: 0 }, streak: 0, flagged: [] });
    expect(stats.weeks).toHaveLength(8);
    const p = recordAnswer(emptyProgress(), "u01-l01-s01", "good", day(10), "d");
    expect(progressStats(p, curriculum, "2027-03-10").streak).toBe(1);
    expect(progressStats(p, curriculum, "2027-03-20").streak).toBe(0);
  });
});
