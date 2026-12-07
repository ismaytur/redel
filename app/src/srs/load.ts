import {
  DEFAULT_SECONDS_PER_CARD,
  ESTIMATE_DAYS,
  SUGGESTED_NEW_PER_DAY,
  SUGGEST_FROM_UNIT,
} from "./rules.ts";
import type { Schedule } from "./schedule.ts";
import type { CurriculumSentence } from "./today.ts";

/** One day studied: cards answered and seconds spent, all devices added up. */
export interface StudyDay {
  day: string;
  cards: number;
  seconds: number;
}

/**
 * The learner's median seconds per card over their ESTIMATE_DAYS most recent days studied,
 * or DEFAULT_SECONDS_PER_CARD before there is any.
 */
export function secondsPerCard(days: readonly StudyDay[]): number {
  const rates = [...days]
    .filter((d) => d.cards > 0 && d.seconds > 0)
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))
    .slice(0, ESTIMATE_DAYS)
    .map((d) => d.seconds / d.cards)
    .sort((a, b) => a - b);
  if (rates.length === 0) return DEFAULT_SECONDS_PER_CARD;
  const mid = Math.floor(rates.length / 2);
  const middle = rates[mid] ?? DEFAULT_SECONDS_PER_CARD;
  return rates.length % 2 === 1 ? middle : ((rates[mid - 1] ?? middle) + middle) / 2;
}

/** Whole minutes a number of cards takes, at least 1 when there are any. */
export function estimateMinutes(cards: number, perCard: number): number {
  return cards === 0 ? 0 : Math.max(1, Math.round((cards * perCard) / 60));
}

/**
 * True when Today should suggest going up to SUGGESTED_NEW_PER_DAY: the learner has met a
 * sentence of SUGGEST_FROM_UNIT or later, has never changed the setting, and is below it.
 */
export function suggestMoreNew(
  newPerDay: { value: number; changed: boolean },
  sentences: readonly CurriculumSentence[],
  schedules: Readonly<Record<string, Schedule>>,
): boolean {
  if (newPerDay.changed || newPerDay.value >= SUGGESTED_NEW_PER_DAY) return false;
  return sentences.some((s) => s.unit >= SUGGEST_FROM_UNIT && schedules[s.id] !== undefined);
}
