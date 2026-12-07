import type { DayCounts, Progress } from "../progress/schema";
import { localDate, type LocalDate } from "../srs/days";
import type { Schedule } from "../srs/schedule";

/** What one grade changes in progress, as it was before: enough to put it back exactly. */
export interface GradeSnapshot {
  sentenceId: string;
  /** The sentence's schedule before the grade; undefined when it was new. */
  schedule: Schedule | undefined;
  day: LocalDate;
  device: string;
  /** This device's counts for the day before the grade; undefined when there were none. */
  counts: DayCounts | undefined;
}

/** Takes the snapshot just before grading `sentenceId` on `device` at `now`. */
export function snapshotBefore(
  progress: Progress,
  sentenceId: string,
  device: string,
  now: Date,
): GradeSnapshot {
  const day = localDate(now);
  return {
    sentenceId,
    schedule: progress.schedules[sentenceId],
    day,
    device,
    counts: progress.log[day]?.[device],
  };
}

/** Progress with the graded sentence's schedule and the day's counts put back as the snapshot has them. */
export function undoGrade(progress: Progress, snapshot: GradeSnapshot): Progress {
  const { sentenceId, schedule, day, device, counts } = snapshot;
  const schedules = putBack(progress.schedules, sentenceId, schedule);
  const devices = putBack(progress.log[day] ?? {}, device, counts);
  const log = putBack(progress.log, day, Object.keys(devices).length === 0 ? undefined : devices);
  return { ...progress, schedules, log };
}

/** A copy of `record` with `key` set to `value`, or without it when the value is undefined. */
function putBack<T>(
  record: Readonly<Record<string, T>>,
  key: string,
  value: T | undefined,
): Record<string, T> {
  const others = Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));
  return value === undefined ? others : { ...others, [key]: value };
}
