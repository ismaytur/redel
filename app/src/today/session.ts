import { addDays, localDate } from "../srs/days";
import type { Progress } from "../progress/schema";
import { isChanged } from "../progress/schema";
import { studyDays, todayPlan } from "../progress/record";
import { estimateMinutes, secondsPerCard, suggestMoreNew } from "../srs/load";
import { LEARN_MORE } from "../srs/rules";
import { moreNew, planToday, type Card, type CurriculumSentence } from "../srs/today";

/** Why a session has no cards, when it has none. */
export type EmptyReason = "no-content" | "all-introduced" | "limit-reached";

export interface Session {
  /** Due reviews, oldest first and at most REVIEW_CAP, then the day's new sentences. */
  cards: Card[];
  due: number;
  fresh: number;
  /** Every review due today, also those past the cap. */
  dueTotal: number;
  /** More reviews are due than the cap: new sentences wait. */
  newHeld: boolean;
  /** About how long the session takes, from the learner's own pace. */
  minutes: number;
  /** Set when there is nothing to do today. */
  empty?: EmptyReason;
}

/** The day's session from the stored progress and the curriculum; `now` is the clock's reading. */
export function buildSession(
  progress: Progress,
  sentences: readonly CurriculumSentence[],
  now: Date,
): Session {
  const plan = todayPlan(progress, sentences, now);
  return sessionOf(progress, sentences, plan.cards, plan.dueTotal, plan.newHeld);
}

/** "Learn 5 more": the next new sentences past the day's limit; the setting is unchanged. */
export function learnMoreSession(
  progress: Progress,
  sentences: readonly CurriculumSentence[],
): Session {
  return sessionOf(
    progress,
    sentences,
    moreNew(sentences, progress.schedules, LEARN_MORE),
    0,
    false,
  );
}

function sessionOf(
  progress: Progress,
  sentences: readonly CurriculumSentence[],
  cards: Card[],
  dueTotal: number,
  newHeld: boolean,
): Session {
  const fresh = cards.filter((c) => c.isNew).length;
  const minutes = estimateMinutes(cards.length, secondsPerCard(studyDays(progress)));
  const session: Session = { cards, due: cards.length - fresh, fresh, dueTotal, newHeld, minutes };
  if (cards.length > 0) return session;
  return { ...session, empty: emptyReason(progress, sentences) };
}

/** True when Today should ask once about going up to more new sentences a day. */
export function offerMoreNew(
  progress: Progress,
  sentences: readonly CurriculumSentence[],
): boolean {
  const { newPerDay } = progress.settings;
  return suggestMoreNew(
    { value: newPerDay.value, changed: isChanged(newPerDay) },
    sentences,
    progress.schedules,
  );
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
