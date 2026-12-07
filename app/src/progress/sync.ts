import { z } from "zod";
import type { LocalDate } from "../srs/days";
import { mergeProgress } from "./merge";
import { checkProgress, parseProgress, parseProgressText } from "./migrate";
import type { Progress } from "./schema";

/**
 * The remote copy of progress, implemented by the hosting: one document per learner.
 * `pull` resolves to the stored JSON value, or null when nothing is stored yet.
 */
export interface SyncRemote {
  pull(): Promise<unknown>;
  push(progress: Progress): Promise<void>;
}

/**
 * Merges the remote copy into `local` and pushes the result back. A remote copy that cannot be
 * read (damaged, or from a newer build), or a merge that would not load back, throws a
 * ProgressError and nothing is pushed.
 * The caller merges the result into whatever it holds by then and saves that.
 */
export async function syncWith(remote: SyncRemote, local: Progress): Promise<Progress> {
  const raw = await remote.pull();
  const merged = checkProgress(raw === null ? local : mergeProgress(local, parseProgress(raw)));
  await remote.push(merged);
  return merged;
}

// About the file, not the learner: reading progress drops it, so it is never merged or stored.
const fileSchema = z.object({ madeOn: z.iso.date() });

/** Progress as a file the learner can keep, recording the day it was made. */
export function exportProgress(progress: Progress, madeOn: LocalDate): string {
  return JSON.stringify({ ...progress, madeOn }, null, 2);
}

/** The day a readable file says it was made; undefined for one that says none or no real date. */
export function madeOnDay(text: string): LocalDate | undefined {
  return fileSchema.safeParse(JSON.parse(text)).data?.madeOn;
}

/** Progress with an exported file merged in: importing never loses what is already here. */
export function importProgress(current: Progress, text: string): Progress {
  return mergeProgress(current, parseProgressText(text));
}
