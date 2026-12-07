import { useEffect, useState } from "preact/hooks";
import type { KeyValueStorage } from "../progress/store";
import type { Download } from "./offers";

/** Set once the learner has been told the course is saved. */
const TOLD_KEY = "redel.offline-saved";

/** A quiet line while the course is being saved for offline use, and once when it is all there. */
export function OfflineStatus(props: { download: Download | undefined; storage: KeyValueStorage }) {
  const { download, storage } = props;
  const [untold] = useState(() => storage.getItem(TOLD_KEY) === null);
  const saved =
    download !== undefined && (download.state === "done" || download.done >= download.total);
  useEffect(() => {
    if (saved && untold) storage.setItem(TOLD_KEY, "1");
  }, [saved, untold, storage]);
  if (!download) return null;
  const { state } = download;
  if (saved || state === "done")
    return untold ? (
      <p class="offline" role="status">
        The whole course is saved for offline use
      </p>
    ) : null;
  const count = `${String(download.done)} of ${String(download.total)} sounds`;
  const text = {
    working: `Saving the course for offline use: ${count}.`,
    more: `Saving the course for offline use: ${count}.`,
    stopped: `Offline download paused at ${count}. It carries on when you are online.`,
    full: `Not enough space to save the course for offline use: ${count} saved.`,
  }[state];
  return (
    <div class="offline" role="group" aria-label="Offline download">
      <p>{text}</p>
      <progress max={download.total} value={download.done} />
    </div>
  );
}
