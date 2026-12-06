import { mergeProgress } from "./merge";
import { ProgressError, checkProgress, parseProgressText } from "./migrate";
import { emptyProgress, type Progress } from "./schema";

/** The part of localStorage the store uses; tests pass a map. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const PROGRESS_KEY = "redel.progress";
export const DEVICE_KEY = "redel.device";
/** An unreadable stored copy is kept under this prefix plus the instant it was found. */
export const UNREADABLE_PREFIX = "redel.progress.unreadable.";

export interface LoadResult {
  progress: Progress;
  /** Set when the stored copy could not be read; it was kept under UNREADABLE_PREFIX. */
  problem?: string;
}

/** The stored progress, migrated; empty progress if there is none or it cannot be read. */
export function loadProgress(storage: KeyValueStorage, now: Date): LoadResult {
  const text = storage.getItem(PROGRESS_KEY);
  if (text === null) return { progress: emptyProgress() };
  try {
    return { progress: parseProgressText(text) };
  } catch (error) {
    if (!(error instanceof ProgressError)) throw error;
    // Never lose a copy we cannot read: set it aside, then store empty progress in its place so
    // the next load does not set it aside again.
    storage.setItem(UNREADABLE_PREFIX + now.toISOString(), text);
    const empty = emptyProgress();
    storage.setItem(PROGRESS_KEY, JSON.stringify(empty));
    return { progress: empty, problem: error.message };
  }
}

/**
 * Saves progress merged with the stored copy (another tab may have saved since), and returns what
 * was saved. Progress that would not load back throws a ProgressError and nothing is written.
 */
export function saveProgress(storage: KeyValueStorage, progress: Progress, now: Date): Progress {
  const valid = checkProgress(progress);
  const merged = mergeProgress(loadProgress(storage, now).progress, valid);
  storage.setItem(PROGRESS_KEY, JSON.stringify(merged));
  return merged;
}

/** This browser's device id, made once and kept; it names the device's counters in the log. */
export function deviceId(storage: KeyValueStorage, makeId: () => string): string {
  const known = storage.getItem(DEVICE_KEY);
  if (known) return known;
  const id = makeId();
  storage.setItem(DEVICE_KEY, id);
  return id;
}

/** Stores progress as it is, without merging the stored copy in: for a reset, which merging would undo. */
export function replaceProgress(storage: KeyValueStorage, progress: Progress): Progress {
  const valid = checkProgress(progress);
  storage.setItem(PROGRESS_KEY, JSON.stringify(valid));
  return valid;
}
