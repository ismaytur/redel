import { describe, expect, it } from "vitest";
import { recordAnswer, recordTime } from "../progress/record";
import { emptyProgress } from "../progress/schema";
import { exportProgress } from "../progress/sync";
import { previewBackup } from "./preview";

const march = (day: number) => new Date(2027, 2, day, 9, 0);

describe("what a backup file holds", () => {
  it("is its sentences and the first and last day a card was answered", () => {
    let p = recordAnswer(emptyProgress(), "u01-l01-s01", "good", march(3), "phone");
    p = recordAnswer(p, "u01-l01-s02", "good", march(9), "desk");
    p = recordAnswer(p, "u01-l01-s01", "good", march(5), "phone");
    expect(previewBackup(exportProgress(p))).toEqual({
      ok: true,
      holds: { sentences: 2, firstDay: "2027-03-03", lastDay: "2027-03-09" },
    });
  });

  it("does not count a day with time but no card answered", () => {
    const p = recordTime(emptyProgress(), "phone", march(3), 60);
    expect(previewBackup(exportProgress(p))).toEqual({
      ok: true,
      holds: { sentences: 0, firstDay: undefined, lastDay: undefined },
    });
  });

  it.each([
    ["foreign", "not json"],
    ["foreign", '{"name": "something else"}'],
    ["newer", JSON.stringify({ ...emptyProgress(), version: 2 })],
    ["damaged", JSON.stringify({ ...emptyProgress(), schedules: 3 })],
    ["damaged", '{"format": "redel-progress"}'],
  ])("is refused as %s: %s", (problem, text) => {
    expect(previewBackup(text)).toEqual({ ok: false, problem });
  });
});
