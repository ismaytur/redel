import { describe, expect, it } from "vitest";
import type { CurriculumSentence } from "../srs/today";
import {
  changeSetting,
  dayTotals,
  flagSentence,
  recordAnswer,
  recordMock,
  recordTime,
  resetProgress,
  todayPlan,
} from "./record";
import { emptyProgress } from "./schema";

const nine = new Date(2027, 2, 1, 9, 0);
const DAY = "2027-03-01";

const sentences: CurriculumSentence[] = Array.from({ length: 12 }, (_, i) => ({
  id: `u01-l01-s${String(i + 1).padStart(2, "0")}`,
  unit: 1,
  ladder: 1,
  position: i + 1,
  stopsAtListen: false,
}));

describe("recording study", () => {
  it("answering a new sentence logs it as new; answering a known one logs a review", () => {
    let p = recordAnswer(emptyProgress(), "s1", "again", nine, "phone");
    expect(p.log[DAY]?.phone).toEqual({ reviews: 0, new: 1, seconds: 0 });
    p = recordAnswer(p, "s1", "good", nine, "phone");
    expect(p.log[DAY]?.phone).toEqual({ reviews: 1, new: 1, seconds: 0 });
    expect(p.schedules.s1?.box).toBe(1);
  });

  it("each device keeps its own counts, and a day's total adds them up", () => {
    let p = recordAnswer(emptyProgress(), "s1", "good", nine, "phone");
    p = recordAnswer(p, "s2", "good", nine, "desk");
    p = recordTime(p, "desk", nine, 90.4);
    expect(p.log[DAY]?.phone).toEqual({ reviews: 0, new: 1, seconds: 0 });
    expect(p.log[DAY]?.desk).toEqual({ reviews: 0, new: 1, seconds: 90 });
    expect(dayTotals(p, DAY)).toEqual({ reviews: 0, new: 2, seconds: 90 });
    expect(dayTotals(p, "2027-03-02")).toEqual({ reviews: 0, new: 0, seconds: 0 });
  });

  it("study is logged on the local day it happened", () => {
    const late = new Date(2027, 2, 1, 23, 59);
    const early = new Date(2027, 2, 2, 0, 1);
    let p = recordTime(emptyProgress(), "phone", late, 60);
    p = recordTime(p, "phone", early, 30);
    expect(dayTotals(p, "2027-03-01").seconds).toBe(60);
    expect(dayTotals(p, "2027-03-02").seconds).toBe(30);
  });

  it("negative time is never logged", () => {
    expect(dayTotals(recordTime(emptyProgress(), "phone", nine, -5), DAY).seconds).toBe(0);
  });

  it("new sentences started on any device count against today's limit", () => {
    let p = changeSetting(emptyProgress(), "newPerDay", 5, nine);
    p = recordAnswer(p, sentences[0]?.id ?? "", "good", nine, "phone");
    p = recordAnswer(p, sentences[1]?.id ?? "", "good", nine, "desk");
    expect(todayPlan(p, sentences, nine).cards.map((c) => c.sentenceId)).toEqual(
      sentences.slice(2, 5).map((s) => s.id),
    );
  });

  it("a sentence answered today comes back on the day it is due", () => {
    const p = recordAnswer(emptyProgress(), sentences[0]?.id ?? "", "good", nine, "phone");
    const tomorrow = new Date(2027, 2, 2, 9, 0);
    expect(todayPlan(p, sentences, tomorrow).cards[0]).toMatchObject({
      sentenceId: sentences[0]?.id,
      isNew: false,
    });
  });
});

describe("settings, flags and mocks", () => {
  it("changing a setting stamps it with the instant of the change", () => {
    const p = changeSetting(emptyProgress(), "examDate", "2027-06-12", nine);
    expect(p.settings.examDate).toEqual({ value: "2027-06-12", at: nine.toISOString() });
    expect(p.settings.audioSpeed).toEqual(emptyProgress().settings.audioSpeed);
  });

  it("a flag keeps the sentence, the instant and the note, trimmed", () => {
    const p = flagSentence(emptyProgress(), "s1", "  odd word order \n", nine);
    expect(p.flags).toEqual([{ sentenceId: "s1", at: nine.toISOString(), note: "odd word order" }]);
  });

  it("a mock result is kept as given", () => {
    const result = { id: "m1", at: nine.toISOString(), paper: "mock-1", scores: { reading: 20 } };
    expect(recordMock(emptyProgress(), result).mocks).toEqual([result]);
  });
});

describe("resetting progress", () => {
  it("wipes schedules, history, flags and mocks but keeps the settings", () => {
    let p = recordAnswer(emptyProgress(), "s1", "good", nine, "phone");
    p = flagSentence(p, "s1", "odd", nine);
    p = changeSetting(p, "newPerDay", 7, nine);
    const reset = resetProgress(p);
    expect(reset.schedules).toEqual({});
    expect(reset.log).toEqual({});
    expect(reset.flags).toEqual([]);
    expect(reset.settings.newPerDay.value).toBe(7);
  });
});

describe("defaults", () => {
  it("a new learner gets 10 new sentences a day", () => {
    expect(emptyProgress().settings.newPerDay.value).toBe(10);
  });
});
