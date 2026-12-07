import { z } from "zod";
import { DEFAULT_NEW_PER_DAY, MAX_BOX, MAX_NEW_PER_DAY } from "../srs/rules";
import type { Schedule } from "../srs/schedule";

/** The version this build writes; older stored copies are migrated up to it on load. */
export const PROGRESS_VERSION = 1;
export const PROGRESS_FORMAT = "redel-progress";

const localDate = z.iso.date();
// Exactly toISOString()'s form (milliseconds, Z), so comparing as strings is comparing in time.
const instant = z.iso.datetime({ precision: 3 });
const count = z.int().min(0);

export const scheduleSchema = z.object({
  box: z.int().min(0).max(MAX_BOX),
  due: localDate,
  lastReviewed: instant,
  lapses: count,
  introduced: localDate.optional(),
}) satisfies z.ZodType<Schedule>;

/** One device's counts for one day. Counters only grow, so a merge can keep the larger. */
export const dayCountsSchema = z.object({ reviews: count, new: count, seconds: count });

/** A setting with the instant it was last changed, so each setting merges on its own. */
const setting = <T extends z.ZodType>(value: T) => z.object({ value, at: instant });

export const settingsSchema = z.object({
  newPerDay: setting(z.int().min(0).max(MAX_NEW_PER_DAY)),
  examDate: setting(localDate.nullable()),
  audioSpeed: setting(z.union([z.literal(1), z.literal(0.75)])),
});

export const flagSchema = z.object({
  sentenceId: z.string().min(1),
  at: instant,
  note: z.string().max(500),
});

const partScore = z.int().min(0).max(25);
export const mockResultSchema = z.object({
  id: z.string().min(1),
  at: instant,
  paper: z.string().min(1),
  scores: z.object({
    reading: partScore.optional(),
    listening: partScore.optional(),
    writing: partScore.optional(),
    speaking: partScore.optional(),
  }),
});

export const progressSchema = z.object({
  format: z.literal(PROGRESS_FORMAT),
  version: z.literal(PROGRESS_VERSION),
  /** Per sentence id. */
  schedules: z.record(z.string().min(1), scheduleSchema),
  /** Per local date, then per device id. */
  log: z.record(localDate, z.record(z.string().min(1), dayCountsSchema)),
  settings: settingsSchema,
  flags: z.array(flagSchema),
  mocks: z.array(mockResultSchema),
});

export type Progress = z.infer<typeof progressSchema>;
export type DayCounts = z.infer<typeof dayCountsSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type Flag = z.infer<typeof flagSchema>;
export type MockResult = z.infer<typeof mockResultSchema>;

/** Settings nobody has changed carry the epoch, so any real change wins a merge. */
const NEVER = new Date(0).toISOString();

/** True once the learner has changed a setting on any device: defaults carry the epoch. */
export const isChanged = (setting: { at: string }): boolean => setting.at !== NEVER;

export function emptyProgress(): Progress {
  return {
    format: PROGRESS_FORMAT,
    version: PROGRESS_VERSION,
    schedules: {},
    log: {},
    settings: {
      newPerDay: { value: DEFAULT_NEW_PER_DAY, at: NEVER },
      examDate: { value: null, at: NEVER },
      audioSpeed: { value: 1, at: NEVER },
    },
    flags: [],
    mocks: [],
  };
}
