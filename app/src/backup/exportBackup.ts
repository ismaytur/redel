import type { Progress } from "../progress/schema";
import type { KeyValueStorage } from "../progress/store";
import { exportProgress } from "../progress/sync";
import type { LocalDate } from "../srs/days";
import { exportName, loadBackup, saveBackup, type Backup } from "./backup";
import type { SaveFile } from "./saveFile";

/** Hands over the dated file and remembers the export; undefined when it was not kept. */
export async function exportBackup(
  progress: Progress,
  storage: KeyValueStorage,
  today: LocalDate,
  save: SaveFile,
): Promise<Backup | undefined> {
  if (!(await save(exportName(today), exportProgress(progress, today)))) return undefined;
  const next = { ...loadBackup(storage), exportedOn: today };
  saveBackup(storage, next);
  return next;
}
