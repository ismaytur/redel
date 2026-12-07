import { addDays, localDate, type LocalDate } from "./days.ts";
import { INTERVAL_DAYS, LISTEN_FROM_BOX, MAX_BOX, RECALL_FROM_BOX, STEP } from "./rules.ts";

export type Grade = "again" | "good" | "easy";
export type Mode = "read" | "listen" | "recall";

/** One sentence's place in the review cycle. */
export interface Schedule {
  /** 0 (again, relearn today) to MAX_BOX; higher is stronger. */
  box: number;
  /** The local date it is next due. */
  due: LocalDate;
  /** When it was last answered, as an ISO instant (UTC); decides which copy wins a merge. */
  lastReviewed: string;
  /** How many times it fell from a learned box back to box 0. */
  lapses: number;
  /** The local date it was first answered; absent in progress saved before it was kept. */
  introduced?: LocalDate | undefined;
}

/** The schedule after answering a sentence; `previous` is undefined for a new sentence. */
export function grade(previous: Schedule | undefined, answer: Grade, now: Date): Schedule {
  const from = previous?.box ?? 0;
  const lapses = previous?.lapses ?? 0;
  const introduced = previous ? previous.introduced : localDate(now);
  const box = answer === "again" ? 0 : Math.min(from + STEP[answer], MAX_BOX);
  return {
    box,
    due: addDays(localDate(now), INTERVAL_DAYS[box] ?? 0),
    lastReviewed: now.toISOString(),
    lapses: answer === "again" && from > 0 ? lapses + 1 : lapses,
    ...(introduced !== undefined && { introduced }),
  };
}

/** How a sentence is shown at a given box; recognise-only sentences never reach Recall. */
export function modeFor(box: number, recognitionOnly: boolean): Mode {
  if (box >= RECALL_FROM_BOX && !recognitionOnly) return "recall";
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
