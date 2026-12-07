import type { Curriculum } from "../content/load";
import { storyProgress, type StoryProgress } from "../content/outline";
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
  learned: number;
  total: number;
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
  words: number;
  streak: number;
  /** Rolling 7-day windows, the newest (ending today) first. */
  weeks: WeekMinutes[];
  flagged: FlaggedSentence[];
  /** Each unit's story, with how many of its sentences are met. */
  stories: StoryProgress[];
}

/** Weeks of study time shown. */
export const WEEKS_SHOWN = 8;

/** Sentences learned of the total, for each unit with sentences, in unit order. */
export function unitProgress(progress: Progress, curriculum: Curriculum): UnitProgress[] {
  const units = new Map<number, UnitProgress>();
  for (const s of curriculum.order) {
    const entry = units.get(s.unit) ?? { unit: s.unit, learned: 0, total: 0 };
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

/** Distinct word bases (proper names left out) of the strong sentences. */
export function wordsKnown(progress: Progress, curriculum: Curriculum): number {
  const bases = new Set<string>();
  for (const [id, sentence] of curriculum.sentences) {
    if (!isStrong(progress.schedules[id])) continue;
    for (const word of sentence.words) if (word.name !== true) bases.add(word.base.toLowerCase());
  }
  return bases.size;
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
    words: wordsKnown(progress, curriculum),
    streak: streak(progress, today),
    weeks: weeklyMinutes(progress, today),
    flagged: flaggedSentences(progress, curriculum),
    stories: storyProgress(
      curriculum.order,
      curriculum.ladders,
      (id) => progress.schedules[id] !== undefined,
    ),
  };
}
