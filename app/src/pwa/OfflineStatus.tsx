import { useEffect, useState } from "preact/hooks";
import type { Download, DownloadWatch } from "./offers";

/** A quiet line while the course is being saved for offline use; nothing once it is all there. */
export function OfflineStatus({ watch }: { watch: DownloadWatch | undefined }) {
  const [download, setDownload] = useState<Download>();
  useEffect(() => watch?.(setDownload), [watch]);
  if (!download || download.state === "done" || download.done >= download.total) return null;
  const count = `${String(download.done)} of ${String(download.total)} sounds`;
  return (
    <div class="offline" role="group" aria-label="Offline download">
      {download.state === "stopped" ? (
        <p>Offline download paused at {count}. It carries on when you are online.</p>
      ) : (
        <p>Saving the course for offline use: {count}.</p>
      )}
      <progress max={download.total} value={download.done} />
    </div>
  );
}
