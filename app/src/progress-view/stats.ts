import type { Curriculum } from "../content/load";
import { ladderIdOf, unitTitleOf } from "../content/outline";
import { dayTotals } from "../progress/record";
import type { Progress } from "../progress/schema";
import { streak } from "../progress/streak";
import { addDays, type LocalDate } from "../srs/days";
import { LISTEN_FROM_BOX, RECALL_FROM_BOX } from "../srs/rules";
import type { Schedule } from "../srs/schedule";

/** Learned: past the Read boxes, so the scheduler now shows it in Listen or beyond. */
export const isLearned = (schedule: Schedule | undefined): boolean =>
  schedule !== undefined && schedule.box >= LISTEN_FROM_BOX;

/** Strong: in the boxes the scheduler shows in Recall (sentences that stop at Listen count as well). */
export const isStrong = (schedule: Schedule | undefined): boolean =>
  schedule !== undefined && schedule.box >= RECALL_FROM_BOX;

export interface UnitProgress {
  unit: number;
  title: string | undefined;
  learned: number;
  total: number;
}

export interface LadderProgress {
  id: string;
  /** Its place among the unit's ladders, from 1. */
  number: number;
  title: string | undefined;
  story: boolean;
  met: number;
  learned: number;
  total: number;
}

/** Where the next new sentence is. */
export interface CurrentLadder {
  unit: number;
  ladder: number;
  ladders: number;
}

export interface Finish {
  /** The last unit with sentences. */
  unit: number;
  newPerDay: number;
  /** Sentences not started yet. */
  remaining: number;
  /** The day the last one is started; undefined with none left or none a day. */
  date: LocalDate | undefined;
}

export interface WeekMinutes {
  /** The last day of the 7-day window. */
  end: LocalDate;
  minutes: number;
}

export interface FlaggedSentence {
  sentenceId: string;
  at: string;
  note: string;
  /** The Estonian and English of the sentence; undefined when it has left the content. */
  et: string | undefined;
  en: string | undefined;
}

export interface ProgressStats {
  units: UnitProgress[];
  patterns: { met: number; total: number };
  words: { met: number; known: number };
  current: CurrentLadder | undefined;
  finish: Finish | undefined;
  streak: number;
  /** Rolling 7-day windows, the newest (ending today) first. */
  weeks: WeekMinutes[];
  flagged: FlaggedSentence[];
}

/** Weeks of study time shown. */
export const WEEKS_SHOWN = 8;

/** Sentences learned of the total, for each unit with sentences, in unit order. */
export function unitProgress(progress: Progress, curriculum: Curriculum): UnitProgress[] {
  const units = new Map<number, UnitProgress>();
  for (const s of curriculum.order) {
    const entry = units.get(s.unit) ?? {
      unit: s.unit,
      title: unitTitleOf(curriculum.ladders, s.unit),
      learned: 0,
      total: 0,
    };
    entry.total += 1;
    if (isLearned(progress.schedules[s.id])) entry.learned += 1;
    units.set(s.unit, entry);
  }
  return [...units.values()].sort((a, b) => a.unit - b.unit);
}

/** Patterns used by at least one sentence the learner has started, of all patterns. */
export function patternsMet(progress: Progress, curriculum: Curriculum): ProgressStats["patterns"] {
  const met = new Set<string>();
  for (const [id, sentence] of curriculum.sentences) {
    if (progress.schedules[id] === undefined) continue;
    for (const pattern of sentence.patterns) if (curriculum.patterns.has(pattern)) met.add(pattern);
  }
  return { met: met.size, total: curriculum.patterns.size };
}

/** Distinct word bases (proper names left out) of the sentences whose schedule passes. */
function bases(
  progress: Progress,
  curriculum: Curriculum,
  counts: (schedule: Schedule | undefined) => boolean,
): number {
  const found = new Set<string>();
  for (const [id, sentence] of curriculum.sentences) {
    if (!counts(progress.schedules[id])) continue;
    for (const word of sentence.words) if (word.name !== true) found.add(word.base.toLowerCase());
  }
  return found.size;
}

/** Words of the strong sentences. */
export const wordsKnown = (progress: Progress, curriculum: Curriculum): number =>
  bases(progress, curriculum, isStrong);

/** Words of the started sentences. */
export const wordsMet = (progress: Progress, curriculum: Curriculum): number =>
  bases(progress, curriculum, (schedule) => schedule !== undefined);

/** A unit's ladders that have sentences, in order. */
export function ladderProgress(
  progress: Progress,
  curriculum: Curriculum,
  unit: number,
): LadderProgress[] {
  const ladders = new Map<string, LadderProgress>();
  for (const s of curriculum.order) {
    if (s.unit !== unit) continue;
    const id = ladderIdOf(s.id);
    const info = curriculum.ladders.get(id);
    const entry = ladders.get(id) ?? {
      id,
      number: ladders.size + 1,
      title: info?.title,
      story: info?.kind === "story",
      met: 0,
      learned: 0,
      total: 0,
    };
    entry.total += 1;
    if (progress.schedules[s.id] !== undefined) entry.met += 1;
    if (isLearned(progress.schedules[s.id])) entry.learned += 1;
    ladders.set(id, entry);
  }
  return [...ladders.values()];
}

/** The ladder of the first sentence not started; undefined once all are. */
export function currentLadder(
  progress: Progress,
  curriculum: Curriculum,
): CurrentLadder | undefined {
  const next = curriculum.order.find((s) => progress.schedules[s.id] === undefined);
  if (!next) return undefined;
  const ladders = ladderProgress(progress, curriculum, next.unit);
  const ladder = ladders.find((l) => l.id === ladderIdOf(next.id));
  return ladder && { unit: next.unit, ladder: ladder.number, ladders: ladders.length };
}

/** When the last new sentence is started, studying every day at the learner's limit. */
export function finish(
  progress: Progress,
  curriculum: Curriculum,
  today: LocalDate,
): Finish | undefined {
  const last = curriculum.order.at(-1);
  if (!last) return undefined;
  const newPerDay = progress.settings.newPerDay.value;
  const remaining = curriculum.order.filter((s) => progress.schedules[s.id] === undefined).length;
  const base = { unit: last.unit, newPerDay, remaining };
  if (remaining === 0 || newPerDay === 0) return { ...base, date: undefined };
  const room = Math.max(0, newPerDay - dayTotals(progress, today).new);
  const daysAfterToday = Math.ceil(Math.max(0, remaining - room) / newPerDay);
  return { ...base, date: addDays(today, daysAfterToday) };
}

/** Whole minutes of study in each of the last `count` 7-day windows, ending today, newest first. */
export function weeklyMinutes(
  progress: Progress,
  today: LocalDate,
  count = WEEKS_SHOWN,
): WeekMinutes[] {
  return Array.from({ length: count }, (_, week) => {
    const end = addDays(today, -7 * week);
    let seconds = 0;
    for (let d = 0; d < 7; d++) seconds += dayTotals(progress, addDays(end, -d)).seconds;
    return { end, minutes: Math.round(seconds / 60) };
  });
}

/** Flagged sentences with their text, the newest flag first; one entry per sentence. */
export function flaggedSentences(progress: Progress, curriculum: Curriculum): FlaggedSentence[] {
  const latest = new Map<string, Progress["flags"][number]>();
  for (const flag of progress.flags) {
    const seen = latest.get(flag.sentenceId);
    if (seen === undefined || flag.at > seen.at) latest.set(flag.sentenceId, flag);
  }
  return [...latest.values()]
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .map((flag) => {
      const sentence = curriculum.sentences.get(flag.sentenceId);
      return { ...flag, et: sentence?.et, en: sentence?.en };
    });
}

/** Every figure of the Progress screen, a pure function of progress, content and the day. */
export function progressStats(
  progress: Progress,
  curriculum: Curriculum,
  today: LocalDate,
): ProgressStats {
  return {
    units: unitProgress(progress, curriculum),
    patterns: patternsMet(progress, curriculum),
    words: { met: wordsMet(progress, curriculum), known: wordsKnown(progress, curriculum) },
    current: currentLadder(progress, curriculum),
    finish: finish(progress, curriculum, today),
    streak: streak(progress, today),
    weeks: weeklyMinutes(progress, today),
    flagged: flaggedSentences(progress, curriculum),
  };
}
