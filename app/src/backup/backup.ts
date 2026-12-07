// When to remind the learner to export: their progress lives in this browser only.
import { z } from "zod";
import type { Progress } from "../progress/schema";
import type { KeyValueStorage } from "../progress/store";
import { daysBetween, type LocalDate } from "../srs/days";

export const BACKUP_KEY = "redel.backup";
export const BACKUP_DAYS = 14;

const backupSchema = z.object({
  exportedOn: z.iso.date().optional(),
  dismissedOn: z.iso.date().optional(),
});
export type Backup = z.infer<typeof backupSchema>;

/** What this browser remembers of its exports; nothing if it cannot be read. */
export function loadBackup(storage: KeyValueStorage): Backup {
  try {
    return backupSchema.parse(JSON.parse(storage.getItem(BACKUP_KEY) ?? "{}"));
  } catch {
    return {};
  }
}

/** Full storage loses only the date: the reminder comes back next time. */
export function saveBackup(storage: KeyValueStorage, backup: Backup): void {
  try {
    storage.setItem(BACKUP_KEY, JSON.stringify(backup));
  } catch {
    // Nothing to tell: progress itself reports a full storage when it saves.
  }
}

/**
 * True when there is something to lose and 14 days have passed since the last export or dismissal,
 * or, with neither, since the first day studied.
 */
export function backupDue(progress: Progress, backup: Backup, today: LocalDate): boolean {
  if (Object.keys(progress.schedules).length === 0 && progress.flags.length === 0) return false;
  const latest = [backup.exportedOn, backup.dismissedOn].filter((d) => d !== undefined).sort();
  const since = latest.at(-1) ?? Object.keys(progress.log).sort()[0];
  return since !== undefined && daysBetween(since, today) >= BACKUP_DAYS;
}

export const exportName = (today: LocalDate): string => `redel-progress-${today}.json`;

/** The day in an export's name; undefined once the file has been renamed. */
export function dayInName(name: string): LocalDate | undefined {
  const day = /^redel-progress-(\d{4}-\d{2}-\d{2})\.json$/.exec(name)?.[1];
  return z.iso.date().safeParse(day).data;
}
