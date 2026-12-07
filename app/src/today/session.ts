import { addDays, localDate } from "../srs/days";
import type { Progress } from "../progress/schema";
import { todayCards } from "../progress/record";
import { planToday, type Card, type CurriculumSentence } from "../srs/today";

/** Why a session has no cards, when it has none. */
export type EmptyReason = "no-content" | "all-introduced" | "limit-reached";

export interface Session {
  /** Due reviews, oldest first, then the day's new sentences. */
  cards: Card[];
  due: number;
  fresh: number;
  /** Set when there is nothing to do today. */
  empty?: EmptyReason;
}

/** The day's session from the stored progress and the curriculum; `now` is the clock's reading. */
export function buildSession(
  progress: Progress,
  sentences: readonly CurriculumSentence[],
  now: Date,
): Session {
  const cards = todayCards(progress, sentences, now);
  const fresh = cards.filter((c) => c.isNew).length;
  const session: Session = { cards, due: cards.length - fresh, fresh };
  if (cards.length > 0) return session;
  return { ...session, empty: emptyReason(progress, sentences) };
}

/** How many cards tomorrow's session would hold if nothing more were answered today. */
export function tomorrowCards(
  progress: Progress,
  sentences: readonly CurriculumSentence[],
  now: Date,
): number {
  return planToday({
    sentences,
    schedules: progress.schedules,
    today: addDays(localDate(now), 1),
    newPerDay: progress.settings.newPerDay.value,
    newStartedToday: 0,
  }).length;
}

function emptyReason(progress: Progress, sentences: readonly CurriculumSentence[]): EmptyReason {
  if (sentences.length === 0) return "no-content";
  const unmet = sentences.some((s) => progress.schedules[s.id] === undefined);
  if (!unmet) return "all-introduced";
  // New sentences are left but none was offered: the day's limit is used up (or 0).
  return "limit-reached";
}
