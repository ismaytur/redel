import { addDays, localDate, type LocalDate } from "./days.ts";
import { INTERVAL_DAYS, LISTEN_FROM_BOX, MAX_BOX, RECALL_FROM_BOX, STEP } from "./rules.ts";

export type Grade = "again" | "good" | "easy";
export type Mode = "read" | "listen" | "recall";

/** One sentence's place in the review cycle. */
export interface Schedule {
  /** 0 (relearn) to MAX_BOX; higher is stronger. */
  box: number;
  /** The local date it is next due. */
  due: LocalDate;
  /** When it was last answered, as an ISO instant (UTC); decides which copy wins a merge. */
  lastReviewed: string;
  /** How many times it was answered Again after being learned. */
  lapses: number;
  /** The local date it was first answered; absent in progress saved before it was kept. */
  introduced?: LocalDate | undefined;
}

/** The box Again puts a sentence in: a missed Recall goes back to Listen, the rest start over. */
export function boxAfterAgain(shown: Mode): number {
  return shown === "recall" ? LISTEN_FROM_BOX : 0;
}

/**
 * The schedule after answering a sentence; `previous` is undefined for a new sentence, `shown` is
 * the mode of the card answered. Again is due the same day, whatever box it leaves.
 */
export function grade(
  previous: Schedule | undefined,
  answer: Grade,
  now: Date,
  shown: Mode = "read",
): Schedule {
  const from = previous?.box ?? 0;
  const lapses = previous?.lapses ?? 0;
  const introduced = previous ? previous.introduced : localDate(now);
  const box = answer === "again" ? boxAfterAgain(shown) : Math.min(from + STEP[answer], MAX_BOX);
  return {
    box,
    due: addDays(localDate(now), answer === "again" ? 0 : (INTERVAL_DAYS[box] ?? 0)),
    lastReviewed: now.toISOString(),
    lapses: answer === "again" && from > 0 ? lapses + 1 : lapses,
    ...(introduced !== undefined && { introduced }),
  };
}

/** How a sentence is shown at a given box; some sentences stop at Listen. */
export function modeFor(box: number, stopsAtListen: boolean): Mode {
  if (box >= RECALL_FROM_BOX && !stopsAtListen) return "recall";
  if (box >= LISTEN_FROM_BOX) return "listen";
  return "read";
}

/** Whether today is the sentence's first day: not yet answered, or first answered today. */
export function isFirstDay(schedule: Schedule | undefined, today: LocalDate): boolean {
  return schedule === undefined || schedule.introduced === today;
}

/** Whether a schedule is due on a local date (overdue counts). */
export function isDue(schedule: Schedule, today: LocalDate): boolean {
  return schedule.due <= today;
}
