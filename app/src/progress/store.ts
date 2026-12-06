import { ProgressError, parseProgressText } from "./migrate";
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
    // Never lose a copy we cannot read: set it aside before anything overwrites it.
    storage.setItem(UNREADABLE_PREFIX + now.toISOString(), text);
    return { progress: emptyProgress(), problem: error.message };
  }
}

export function saveProgress(storage: KeyValueStorage, progress: Progress): void {
  storage.setItem(PROGRESS_KEY, JSON.stringify(progress));
}

/** This browser's device id, made once and kept; it names the device's counters in the log. */
export function deviceId(storage: KeyValueStorage, makeId: () => string): string {
  const known = storage.getItem(DEVICE_KEY);
  if (known) return known;
  const id = makeId();
  storage.setItem(DEVICE_KEY, id);
  return id;
}
