// What a backup file holds, read before anything is merged.
import {
  ForeignProgressError,
  NewerProgressError,
  ProgressError,
  parseProgressText,
} from "../progress/migrate";
import { dayTotals } from "../progress/record";
import type { Progress } from "../progress/schema";
import { madeOnDay } from "../progress/sync";
import type { LocalDate } from "../srs/days";
import { dayInName } from "./backup";

export interface Holds {
  sentences: number;
  /** The last day with a card answered; undefined when there is none. */
  lastDay: LocalDate | undefined;
}

/** Why a file cannot be imported: not a backup, from a newer build, or one that does not validate. */
export type Problem = "foreign" | "newer" | "damaged";

export type Preview =
  { ok: true; holds: Holds; madeOn: LocalDate | undefined } | { ok: false; problem: Problem };

export function holdsOf(progress: Progress): Holds {
  const days = Object.keys(progress.log)
    .filter((day) => {
      const totals = dayTotals(progress, day);
      return totals.reviews + totals.new > 0;
    })
    .sort();
  return {
    sentences: Object.keys(progress.schedules).length,
    lastDay: days.at(-1),
  };
}

/** What the file holds and the day it was made: from the file, or else from its name. */
export function previewBackup(text: string, name: string): Preview {
  try {
    const holds = holdsOf(parseProgressText(text));
    return { ok: true, holds, madeOn: madeOnDay(text) ?? dayInName(name) };
  } catch (error) {
    if (!(error instanceof ProgressError)) throw error;
    if (error instanceof NewerProgressError) return { ok: false, problem: "newer" };
    return { ok: false, problem: error instanceof ForeignProgressError ? "foreign" : "damaged" };
  }
}
