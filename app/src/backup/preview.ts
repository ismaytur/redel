// What a backup file holds, read before anything is merged.
import {
  ForeignProgressError,
  NewerProgressError,
  ProgressError,
  parseProgressText,
} from "../progress/migrate";
import { dayTotals } from "../progress/record";
import type { Progress } from "../progress/schema";
import type { LocalDate } from "../srs/days";

export interface Holds {
  sentences: number;
  /** The first and last day with a card answered; undefined when there is none. */
  firstDay: LocalDate | undefined;
  lastDay: LocalDate | undefined;
}

/** Why a file cannot be imported: not a backup, from a newer build, or one that does not validate. */
export type Problem = "foreign" | "newer" | "damaged";

export type Preview = { ok: true; holds: Holds } | { ok: false; problem: Problem };

export function holdsOf(progress: Progress): Holds {
  const days = Object.keys(progress.log)
    .filter((day) => {
      const totals = dayTotals(progress, day);
      return totals.reviews + totals.new > 0;
    })
    .sort();
  return {
    sentences: Object.keys(progress.schedules).length,
    firstDay: days[0],
    lastDay: days.at(-1),
  };
}

export function previewBackup(text: string): Preview {
  try {
    return { ok: true, holds: holdsOf(parseProgressText(text)) };
  } catch (error) {
    if (!(error instanceof ProgressError)) throw error;
    if (error instanceof NewerProgressError) return { ok: false, problem: "newer" };
    return { ok: false, problem: error instanceof ForeignProgressError ? "foreign" : "damaged" };
  }
}
