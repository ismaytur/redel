import { useState } from "preact/hooks";
import type { Progress } from "../progress/schema";
import type { KeyValueStorage } from "../progress/store";
import { localDate } from "../srs/days";
import type { Clock } from "../useProgress";
import { backupDue, loadBackup, saveBackup } from "./backup";
import { exportBackup } from "./exportBackup";
import type { SaveFile } from "./saveFile";

export function BackupReminder(props: {
  progress: Progress;
  storage: KeyValueStorage;
  clock: Clock;
  save: SaveFile;
}) {
  const { progress, storage, clock, save } = props;
  const [backup, setBackup] = useState(() => loadBackup(storage));
  const [failed, setFailed] = useState(false);
  const today = localDate(clock());
  if (!backupDue(progress, backup, today)) return null;
  return (
    <aside class="reminder" aria-label="Backup">
      <p>{failed ? "The export did not work. Try again." : "Back up your progress."}</p>
      <button
        type="button"
        class="button"
        onClick={() => {
          setFailed(false);
          exportBackup(progress, storage, today, save).then(
            (kept) => {
              if (kept) setBackup(kept);
            },
            () => {
              setFailed(true);
            },
          );
        }}
      >
        Export
      </button>
      <button
        type="button"
        class="button button--quiet"
        onClick={() => {
          const next = { ...backup, dismissedOn: today };
          saveBackup(storage, next);
          setBackup(next);
        }}
      >
        Not now
      </button>
    </aside>
  );
}
