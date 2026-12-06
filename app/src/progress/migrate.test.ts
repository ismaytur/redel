import { describe, expect, it } from "vitest";
import { MAX_BOX } from "../srs/rules";
import { MIGRATIONS, ProgressError, migrate, parseProgress, parseProgressText } from "./migrate";
import { recordAnswer } from "./record";
import { PROGRESS_VERSION, emptyProgress } from "./schema";

const withSchedule = () =>
  recordAnswer(emptyProgress(), "u01-l01-s01", "good", new Date(2027, 2, 1, 9), "phone");

describe("stored progress format", () => {
  it("empty progress is valid current progress", () => {
    expect(parseProgress(emptyProgress())).toEqual(emptyProgress());
  });

  it("progress survives a round trip through JSON unchanged", () => {
    const p = withSchedule();
    expect(parseProgressText(JSON.stringify(p))).toEqual(p);
  });

  it("anything without the Redel format marker is refused", () => {
    expect(() => parseProgress({ version: 1 })).toThrow(ProgressError);
    expect(() => parseProgress(null)).toThrow(ProgressError);
    expect(() => parseProgressText("not json")).toThrow(ProgressError);
  });

  it("damaged progress is refused with its reason", () => {
    const p = withSchedule();
    const broken = { ...p, schedules: { x: { ...p.schedules["u01-l01-s01"], box: MAX_BOX + 1 } } };
    expect(() => parseProgress(broken)).toThrow(/damaged/);
    expect(() => parseProgress({ ...p, log: { "1 March": {} } })).toThrow(/damaged/);
  });

  it("an instant must have milliseconds and Z, so string order is time order", () => {
    const p = withSchedule();
    const s = p.schedules["u01-l01-s01"];
    for (const lastReviewed of [
      "2027-03-01T08:00:00Z",
      "2027-03-01T08:00:00.5Z",
      "2027-03-01T08:00:00.000+02:00",
    ]) {
      expect(() => parseProgress({ ...p, schedules: { x: { ...s, lastReviewed } } })).toThrow(
        /damaged/,
      );
    }
    expect(
      parseProgress({ ...p, schedules: { x: { ...s, lastReviewed: "2027-03-01T08:00:00.500Z" } } })
        .schedules.x?.lastReviewed,
    ).toBe("2027-03-01T08:00:00.500Z");
  });

  it("progress from a newer version is refused, not silently dropped", () => {
    expect(() => parseProgress({ ...emptyProgress(), version: PROGRESS_VERSION + 1 })).toThrow(
      /newer version/,
    );
  });
});

describe("migrations", () => {
  it("every version below the current one has a migration to the next", () => {
    for (let v = 1; v < PROGRESS_VERSION; v++) expect(MIGRATIONS[v]).toBeTypeOf("function");
  });

  it("an older document is upgraded one version at a time up to the target", () => {
    const steps = {
      1: (d: Record<string, unknown>) => ({ ...d, seen: ["v1"] }),
      2: (d: Record<string, unknown>) => ({ ...d, seen: [...(d.seen as string[]), "v2"] }),
    };
    expect(migrate({ format: "redel-progress", version: 1 }, 3, steps)).toEqual({
      format: "redel-progress",
      version: 3,
      seen: ["v1", "v2"],
    });
  });

  it("a missing migration step is an error, never a skipped step", () => {
    expect(() => migrate({ format: "redel-progress", version: 1 }, 3, { 2: (d) => d })).toThrow(
      /no migration from version 1/,
    );
  });
});
