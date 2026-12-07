import type { Download } from "./offers";

/** A quiet line while the course is being saved for offline use; nothing once it is all there. */
export function OfflineStatus({ download }: { download: Download | undefined }) {
  if (!download || download.state === "done" || download.done >= download.total) return null;
  const count = `${String(download.done)} of ${String(download.total)} sounds`;
  const text = {
    working: `Saving the course for offline use: ${count}.`,
    more: `Saving the course for offline use: ${count}.`,
    stopped: `Offline download paused at ${count}. It carries on when you are online.`,
    full: `Not enough space to save the course for offline use: ${count} saved.`,
  }[download.state];
  return (
    <div class="offline" role="group" aria-label="Offline download">
      <p>{text}</p>
      <progress max={download.total} value={download.done} />
    </div>
  );
}
