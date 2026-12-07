import { useState } from "preact/hooks";
import type { Progress } from "../progress/schema";
import type { KeyValueStorage } from "../progress/store";
import { exportProgress } from "../progress/sync";
import { localDate } from "../srs/days";
import type { Clock } from "../useProgress";
import { backupDue, exportName, loadBackup, saveBackup } from "./backup";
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
  const remember = (change: typeof backup) => {
    const next = { ...backup, ...change };
    saveBackup(storage, next);
    setBackup(next);
  };
  return (
    <aside class="reminder" aria-label="Backup">
      <p>{failed ? "The export did not work. Try again." : "Back up your progress."}</p>
      <button
        type="button"
        class="button"
        onClick={() => {
          setFailed(false);
          save(exportName(today), exportProgress(progress)).then(
            (kept) => {
              if (kept) remember({ exportedOn: today });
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
          remember({ dismissedOn: today });
        }}
      >
        Not now
      </button>
    </aside>
  );
}
