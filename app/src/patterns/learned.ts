import type { Curriculum } from "../content/load";
import type { Pattern } from "../content/schema";
import type { Progress } from "../progress/schema";
import { LISTEN_FROM_BOX } from "../srs/rules";

/** A sentence counts as learned once it has reached Listen: answered well on more than one day. */
export function isLearned(progress: Progress, sentenceId: string): boolean {
  const schedule = progress.schedules[sentenceId];
  return schedule !== undefined && schedule.box >= LISTEN_FROM_BOX;
}

export interface PatternSummary {
  pattern: Pattern;
  /** Ids of its sentences, in curriculum order. */
  sentenceIds: string[];
  learned: number;
}

/** Patterns in curriculum order (by the ladder that introduces them), each with its sentences. */
export function summarisePatterns(curriculum: Curriculum, progress: Progress): PatternSummary[] {
  const byPattern = new Map<string, string[]>();
  for (const { id } of curriculum.order) {
    for (const pattern of curriculum.sentences.get(id)?.patterns ?? []) {
      byPattern.set(pattern, [...(byPattern.get(pattern) ?? []), id]);
    }
  }
  // Array.sort is stable: patterns of one ladder keep the order of patterns.json.
  return [...curriculum.patterns.values()]
    .sort((a, b) => a.ladder.localeCompare(b.ladder))
    .map((pattern) => {
      const sentenceIds = byPattern.get(pattern.id) ?? [];
      return {
        pattern,
        sentenceIds,
        learned: sentenceIds.filter((id) => isLearned(progress, id)).length,
      };
    });
}
