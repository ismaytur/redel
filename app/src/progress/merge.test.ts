import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MAX_BOX } from "../srs/rules";
import { mergeProgress } from "./merge";
import { recordAnswer } from "./record";
import { emptyProgress, progressSchema, type Progress } from "./schema";

// Small pools of made-up ids, dates and instants, so two copies often overlap and collide.
const sentenceId = fc.constantFrom("u01-l01-s01", "u01-l01-s02", "u01-l02-s01", "u02-l01-s01");
const device = fc.constantFrom("phone", "desk", "tablet");
const day = fc.constantFrom("2027-03-01", "2027-03-02", "2027-03-03");
const instant = fc
  .integer({ min: 0, max: 6 })
  .map((h) => new Date(Date.UTC(2027, 2, 1, 8 + h)).toISOString());
const small = fc.integer({ min: 0, max: 5 });

const schedule = fc.record({
  box: fc.integer({ min: 0, max: MAX_BOX }),
  due: day,
  lastReviewed: instant,
  lapses: small,
  introduced: fc.option(fc.constantFrom("2027-03-01", "2027-03-02"), { nil: undefined }),
});
const counts = fc.record({ reviews: small, new: small, seconds: small });
const setting = <T>(value: fc.Arbitrary<T>) => fc.record({ value, at: instant });
const flag = fc.record({ sentenceId, at: instant, note: fc.constantFrom("", "odd word order") });
const score = fc.option(fc.integer({ min: 0, max: 25 }), { nil: undefined });
const mock = fc.record({
  id: fc.constantFrom("m1", "m2", "m3"),
  at: instant,
  paper: fc.constantFrom("mock-1", "harno-sample"),
  scores: fc.record(
    { reading: score, listening: score, writing: score, speaking: score },
    { requiredKeys: [] },
  ),
});

const progress: fc.Arbitrary<Progress> = fc.record({
  format: fc.constant("redel-progress" as const),
  version: fc.constant(1 as const),
  schedules: fc.dictionary(sentenceId, schedule),
  log: fc.dictionary(day, fc.dictionary(device, counts)),
  settings: fc.record({
    newPerDay: setting(fc.integer({ min: 0, max: 50 })),
    examDate: setting(fc.option(day, { nil: null })),
    audioSpeed: setting(fc.constantFrom(1 as const, 0.75 as const)),
  }),
  flags: fc.array(flag, { maxLength: 4 }),
  mocks: fc.array(mock, { maxLength: 3 }),
});

describe("merging two copies", () => {
  it("is commutative: either copy first gives the same result", () => {
    fc.assert(
      fc.property(progress, progress, (a, b) => {
        expect(JSON.stringify(mergeProgress(a, b))).toBe(JSON.stringify(mergeProgress(b, a)));
      }),
    );
  });

  it("is idempotent: merging a copy, or a merge, again changes nothing", () => {
    fc.assert(
      fc.property(progress, progress, (a, b) => {
        const once = mergeProgress(a, b);
        expect(mergeProgress(once, once)).toEqual(once);
        expect(mergeProgress(once, b)).toEqual(once);
        expect(mergeProgress(a, once)).toEqual(once);
      }),
    );
  });

  it("is associative: three copies merge to one result in any grouping", () => {
    fc.assert(
      fc.property(progress, progress, progress, (a, b, c) => {
        expect(mergeProgress(mergeProgress(a, b), c)).toEqual(
          mergeProgress(a, mergeProgress(b, c)),
        );
      }),
    );
  });

  it("gives valid progress", () => {
    fc.assert(
      fc.property(progress, progress, (a, b) => {
        expect(progressSchema.safeParse(mergeProgress(a, b)).success).toBe(true);
      }),
    );
  });

  it("per sentence, the later review wins", () => {
    fc.assert(
      fc.property(progress, progress, (a, b) => {
        const merged = mergeProgress(a, b);
        for (const [id, s] of Object.entries(merged.schedules)) {
          const sides = [a.schedules[id], b.schedules[id]].filter((x) => x !== undefined);
          expect(sides).toContainEqual(s);
          for (const side of sides) expect(s.lastReviewed >= side.lastReviewed).toBe(true);
        }
        const all = new Set([...Object.keys(a.schedules), ...Object.keys(b.schedules)]);
        expect(Object.keys(merged.schedules).sort()).toEqual([...all].sort());
      }),
    );
  });

  it("joins the logs: each device's counts kept, the larger copy of each counter", () => {
    fc.assert(
      fc.property(progress, progress, (a, b) => {
        const merged = mergeProgress(a, b);
        for (const side of [a, b]) {
          for (const [d, devices] of Object.entries(side.log)) {
            for (const [dev, c] of Object.entries(devices)) {
              const m = merged.log[d]?.[dev];
              expect(m?.reviews).toBeGreaterThanOrEqual(c.reviews);
              expect(m?.new).toBeGreaterThanOrEqual(c.new);
              expect(m?.seconds).toBeGreaterThanOrEqual(c.seconds);
            }
          }
        }
      }),
    );
  });

  it("joins the flags, each once", () => {
    fc.assert(
      fc.property(progress, progress, (a, b) => {
        const key = (f: Progress["flags"][number]) => JSON.stringify([f.at, f.sentenceId, f.note]);
        const merged = mergeProgress(a, b).flags.map(key);
        expect(new Set(merged).size).toBe(merged.length);
        expect(new Set(merged)).toEqual(new Set([...a.flags, ...b.flags].map(key)));
      }),
    );
  });

  it("joins the mock results, one per id", () => {
    fc.assert(
      fc.property(progress, progress, (a, b) => {
        const merged = mergeProgress(a, b).mocks.map((m) => m.id);
        expect(new Set(merged).size).toBe(merged.length);
        expect(new Set(merged)).toEqual(new Set([...a.mocks, ...b.mocks].map((m) => m.id)));
      }),
    );
  });

  it("each setting takes its later change", () => {
    fc.assert(
      fc.property(progress, progress, (a, b) => {
        const merged = mergeProgress(a, b).settings;
        for (const k of ["newPerDay", "examDate", "audioSpeed"] as const) {
          expect(merged[k].at).toBe(
            a.settings[k].at > b.settings[k].at ? a.settings[k].at : b.settings[k].at,
          );
        }
      }),
    );
  });

  it("phone and desk studying apart end with both days' work and the later review of each", () => {
    const base = emptyProgress();
    const nine = new Date(2027, 2, 1, 9, 0);
    const ten = new Date(2027, 2, 1, 10, 0);
    const phone = recordAnswer(
      recordAnswer(base, "s1", "good", nine, "phone"),
      "s2",
      "good",
      nine,
      "phone",
    );
    const desk = recordAnswer(
      recordAnswer(base, "s1", "again", ten, "desk"),
      "s3",
      "easy",
      ten,
      "desk",
    );
    const merged = mergeProgress(phone, desk);
    expect(merged.schedules.s1).toEqual(desk.schedules.s1);
    expect(Object.keys(merged.schedules)).toEqual(["s1", "s2", "s3"]);
    expect(merged.log["2027-03-01"]).toEqual({
      desk: { reviews: 0, new: 2, seconds: 0 },
      phone: { reviews: 0, new: 2, seconds: 0 },
    });
  });
});
