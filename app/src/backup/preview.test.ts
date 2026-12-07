import { describe, expect, it } from "vitest";
import { recordAnswer, recordTime } from "../progress/record";
import { emptyProgress } from "../progress/schema";
import { exportProgress } from "../progress/sync";
import { previewBackup } from "./preview";

const march = (day: number) => new Date(2027, 2, day, 9, 0);

const NAME = "redel-progress-2027-03-12.json";
const answeredOnce = recordAnswer(emptyProgress(), "u01-l01-s01", "good", march(3), "phone");
const noDay = JSON.stringify(answeredOnce);

describe("what a backup file holds", () => {
  it("is its sentences, the last day a card was answered and the day it was made", () => {
    let p = recordAnswer(answeredOnce, "u01-l01-s02", "good", march(9), "desk");
    p = recordAnswer(p, "u01-l01-s01", "good", march(5), "phone");
    expect(previewBackup(exportProgress(p, "2027-03-11"), NAME)).toEqual({
      ok: true,
      holds: { sentences: 2, lastDay: "2027-03-09" },
      madeOn: "2027-03-11",
    });
  });

  it("does not count a day with time but no card answered", () => {
    const p = recordTime(emptyProgress(), "phone", march(3), 60);
    expect(previewBackup(exportProgress(p, "2027-03-11"), NAME)).toMatchObject({
      holds: { sentences: 0, lastDay: undefined },
    });
  });

  it("takes the day from an export's name when the file records none", () => {
    expect(previewBackup(noDay, NAME)).toMatchObject({ ok: true, madeOn: "2027-03-12" });
  });

  it.each(["progress.json", "redel-progress-2027-03-12 2.json", "redel-progress-2027-13-40.json"])(
    "has no day made when the file records none and is named %s",
    (name) => {
      expect(previewBackup(noDay, name)).toMatchObject({ ok: true, madeOn: undefined });
    },
  );

  it("is still read when the recorded day is not a date", () => {
    const text = JSON.stringify({ ...answeredOnce, madeOn: 3 });
    expect(previewBackup(text, NAME)).toMatchObject({ ok: true, madeOn: "2027-03-12" });
  });

  it.each([
    ["foreign", "not json"],
    ["foreign", '{"name": "something else"}'],
    ["newer", JSON.stringify({ ...emptyProgress(), version: 2 })],
    ["damaged", JSON.stringify({ ...emptyProgress(), schedules: 3 })],
    ["damaged", '{"format": "redel-progress"}'],
  ])("is refused as %s: %s", (problem, text) => {
    expect(previewBackup(text, NAME)).toEqual({ ok: false, problem });
  });
});
