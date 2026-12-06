import type { Progress } from "../progress/schema";
import { todayCards } from "../progress/record";
import { addMonths, localDate, type LocalDate } from "../srs/days";
import type { Card, CurriculumSentence } from "../srs/today";

/** From this many months before the exam date, a session ends with one exam task. */
export const EXAM_LEAD_MONTHS = 5;

/** Why a session has no cards, when it has none. */
export type EmptyReason = "no-content" | "all-introduced" | "limit-reached";

export interface Session {
  /** Due reviews, oldest first, then the day's new sentences. */
  cards: Card[];
  due: number;
  fresh: number;
  /** One exam task is suggested at the end. */
  exam: boolean;
  /** Set when there is nothing to do today. */
  empty?: EmptyReason;
}

/** Whether the exam date is near enough (five months or less, not yet past) for an exam task. */
export function examTaskDue(today: LocalDate, examDate: LocalDate | null): boolean {
  return examDate !== null && today <= examDate && today >= addMonths(examDate, -EXAM_LEAD_MONTHS);
}

/** The day's session from the stored progress and the curriculum; `now` is the clock's reading. */
export function buildSession(
  progress: Progress,
  sentences: readonly CurriculumSentence[],
  now: Date,
): Session {
  const today = localDate(now);
  const cards = todayCards(progress, sentences, now);
  const fresh = cards.filter((c) => c.isNew).length;
  const exam = examTaskDue(today, progress.settings.examDate.value);
  const session: Session = { cards, due: cards.length - fresh, fresh, exam };
  if (cards.length > 0 || exam) return session;
  return { ...session, empty: emptyReason(progress, sentences) };
}

function emptyReason(progress: Progress, sentences: readonly CurriculumSentence[]): EmptyReason {
  if (sentences.length === 0) return "no-content";
  const unmet = sentences.some((s) => progress.schedules[s.id] === undefined);
  if (!unmet) return "all-introduced";
  // New sentences are left but none was offered: the day's limit is used up (or 0).
  return "limit-reached";
}
