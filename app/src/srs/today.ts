import type { LocalDate } from "./days.ts";
import { AGAIN_GAP } from "./rules.ts";
import { isDue, modeFor, type Grade, type Mode, type Schedule } from "./schedule.ts";

export type PatternKind = "P" | "R";

/** What the scheduler needs to know about a sentence of the curriculum. */
export interface CurriculumSentence {
  id: string;
  /** Unit, ladder within the unit, and position within the ladder: the curriculum order. */
  unit: number;
  ladder: number;
  position: number;
  /** True when the sentence uses any recognise-only (R) pattern. */
  recognitionOnly: boolean;
}

/** A sentence uses a recognise-only pattern when any of its patterns is R. */
export function isRecognitionOnly(kinds: readonly PatternKind[]): boolean {
  return kinds.includes("R");
}

/** One card of a session: which sentence, how it is shown, and whether it is new today. */
export interface Card {
  sentenceId: string;
  mode: Mode;
  isNew: boolean;
  recognitionOnly: boolean;
}

/** Sorts sentences by unit, then ladder, then position. */
export function inCurriculumOrder(sentences: readonly CurriculumSentence[]): CurriculumSentence[] {
  return [...sentences].sort(
    (a, b) => a.unit - b.unit || a.ladder - b.ladder || a.position - b.position,
  );
}

export interface TodayInput {
  sentences: readonly CurriculumSentence[];
  schedules: Readonly<Record<string, Schedule>>;
  today: LocalDate;
  newPerDay: number;
  /** New sentences already started today, on every device. */
  newStartedToday: number;
}

/** Today's cards: due reviews first (most overdue first), then new sentences up to the limit. */
export function planToday(input: TodayInput): Card[] {
  const ordered = inCurriculumOrder(input.sentences);
  const due = ordered
    .flatMap((s) => {
      const schedule = input.schedules[s.id];
      return schedule && isDue(schedule, input.today) ? [{ s, schedule }] : [];
    })
    // Stable sort: equally overdue sentences keep the curriculum order.
    .sort((a, b) =>
      a.schedule.due < b.schedule.due ? -1 : a.schedule.due > b.schedule.due ? 1 : 0,
    )
    .map(({ s, schedule }) => card(s, modeFor(schedule.box, s.recognitionOnly), false));
  const room = Math.max(0, input.newPerDay - input.newStartedToday);
  const fresh = ordered
    .filter((s) => input.schedules[s.id] === undefined)
    .slice(0, room)
    .map((s) => card(s, "read", true));
  return [...due, ...fresh];
}

function card(s: CurriculumSentence, mode: Card["mode"], isNew: boolean): Card {
  return { sentenceId: s.id, mode, isNew, recognitionOnly: s.recognitionOnly };
}

/**
 * The queue after answering its first card. Again puts the sentence back AGAIN_GAP cards later
 * (or at the end of a shorter queue), shown in Read, so it comes back within the session.
 */
export function afterAnswer(queue: readonly Card[], answer: Grade): Card[] {
  const [head, ...rest] = queue;
  if (!head || answer !== "again") return rest;
  const again: Card = { ...head, isNew: false, mode: modeFor(0, head.recognitionOnly) };
  return [...rest.slice(0, AGAIN_GAP), again, ...rest.slice(AGAIN_GAP)];
}
