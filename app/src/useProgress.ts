import { useRef, useState } from "preact/hooks";
import { mergeProgress } from "./progress/merge";
import { ProgressError } from "./progress/migrate";
import { resetProgress } from "./progress/record";
import type { Progress } from "./progress/schema";
import {
  loadProgress,
  replaceProgress,
  saveProgress,
  type KeyValueStorage,
} from "./progress/store";

export type Clock = () => Date;

export interface ProgressHandle {
  progress: Progress;
  /**
   * Applies a change and saves it; the stored copy merged in is what the app carries on with, and
   * is returned. Undefined when the save was refused.
   */
  change: (change: (progress: Progress) => Progress) => Progress | undefined;
  /**
   * Takes something back (an undone grade): the change is applied to the stored copy merged in,
   * then stored as it is, since a merge would keep what is taken back. Undefined when refused.
   */
  restore: (change: (progress: Progress) => Progress) => Progress | undefined;
  /** Wipes what was learned (the settings stay), and stores that. */
  reset: () => void;
  /** Said to the learner: an unreadable stored copy was set aside, or a save was refused. */
  notice: string | undefined;
}

/** The stored progress as component state, saved after every change. */
export function useProgress(storage: KeyValueStorage, clock: Clock): ProgressHandle {
  const [first] = useState(() => loadProgress(storage, clock()));
  const [progress, setProgress] = useState(first.progress);
  const [notice, setNotice] = useState<string | undefined>(
    first.problem === undefined
      ? undefined
      : `Your saved progress could not be read (${first.problem}). A copy was kept; this starts empty.`,
  );
  const latestRef = useRef(progress);

  const store = (write: (p: Progress) => Progress, next: Progress) => {
    try {
      latestRef.current = write(next);
      setProgress(latestRef.current);
      return latestRef.current;
    } catch (error) {
      if (!(error instanceof ProgressError)) throw error;
      setNotice(`That was not saved: ${error.message}`);
      return undefined;
    }
  };

  return {
    progress,
    notice,
    change: (change) => {
      return store((p) => saveProgress(storage, p, clock()), change(latestRef.current));
    },
    restore: (change) => {
      const now = clock();
      return store(
        (p) => replaceProgress(storage, p),
        change(mergeProgress(loadProgress(storage, now).progress, latestRef.current)),
      );
    },
    reset: () => {
      store((p) => replaceProgress(storage, p), resetProgress(latestRef.current));
    },
  };
}
