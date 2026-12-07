import { localDate, type LocalDate } from "../srs/days";
import { grade, type Grade, type Mode } from "../srs/schedule";
import type { StudyDay } from "../srs/load";
import { planDay, type CurriculumSentence, type DayPlan } from "../srs/today";
import {
  emptyProgress,
  type DayCounts,
  type MockResult,
  type Progress,
  type Settings,
} from "./schema";

const ZERO: DayCounts = { reviews: 0, new: 0, seconds: 0 };

/** Raises one device's counters for the day of `now`. */
function bump(progress: Progress, device: string, now: Date, by: Partial<DayCounts>): Progress {
  const day = localDate(now);
  const devices = progress.log[day] ?? {};
  const was = devices[device] ?? ZERO;
  const counts: DayCounts = {
    reviews: was.reviews + (by.reviews ?? 0),
    new: was.new + (by.new ?? 0),
    seconds: was.seconds + (by.seconds ?? 0),
  };
  return { ...progress, log: { ...progress.log, [day]: { ...devices, [device]: counts } } };
}

/** Progress after answering a sentence: its new schedule, and a review or a new one logged. */
export function recordAnswer(
  progress: Progress,
  sentenceId: string,
  answer: Grade,
  now: Date,
  device: string,
  shown?: Mode,
): Progress {
  const previous = progress.schedules[sentenceId];
  const schedules = { ...progress.schedules, [sentenceId]: grade(previous, answer, now, shown) };
  return bump({ ...progress, schedules }, device, now, previous ? { reviews: 1 } : { new: 1 });
}

/** Progress after `seconds` of study on this device, logged on the day of `now`. */
export function recordTime(
  progress: Progress,
  device: string,
  now: Date,
  seconds: number,
): Progress {
  return bump(progress, device, now, { seconds: Math.max(0, Math.round(seconds)) });
}

/** A day's counts added up over every device. */
export function dayTotals(progress: Progress, day: LocalDate): DayCounts {
  return Object.values(progress.log[day] ?? {}).reduce(
    (sum, c) => ({
      reviews: sum.reviews + c.reviews,
      new: sum.new + c.new,
      seconds: sum.seconds + c.seconds,
    }),
    ZERO,
  );
}

/** Today's plan from the stored progress and the curriculum. */
export function todayPlan(
  progress: Progress,
  sentences: readonly CurriculumSentence[],
  now: Date,
): DayPlan {
  const today = localDate(now);
  return planDay({
    sentences,
    schedules: progress.schedules,
    today,
    newPerDay: progress.settings.newPerDay.value,
    newStartedToday: dayTotals(progress, today).new,
  });
}

/** Every day in the log with its cards and seconds, all devices added up. */
export function studyDays(progress: Progress): StudyDay[] {
  return Object.keys(progress.log).map((day) => {
    const t = dayTotals(progress, day);
    return { day, cards: t.reviews + t.new, seconds: t.seconds };
  });
}

/** Progress with one setting changed now. */
export function changeSetting<K extends keyof Settings>(
  progress: Progress,
  key: K,
  value: Settings[K]["value"],
  now: Date,
): Progress {
  return {
    ...progress,
    settings: { ...progress.settings, [key]: { value, at: now.toISOString() } },
  };
}

/** Progress with a sentence flagged as looking wrong. */
export function flagSentence(
  progress: Progress,
  sentenceId: string,
  note: string,
  now: Date,
): Progress {
  const flag = { sentenceId, at: now.toISOString(), note: note.trim().slice(0, 500) };
  return { ...progress, flags: [...progress.flags, flag] };
}

/** Progress with a mock exam result added. */
export function recordMock(progress: Progress, result: MockResult): Progress {
  return { ...progress, mocks: [...progress.mocks, result] };
}

/** Progress with everything learned wiped, the settings kept: schedules, history, flags, mocks. */
export function resetProgress(progress: Progress): Progress {
  return { ...emptyProgress(), settings: progress.settings };
}
