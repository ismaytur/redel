import { useEffect, useState } from "preact/hooks";
import type { Download, DownloadWatch } from "./offers";

/** How far the offline download is. Held by the app: the watch asks for each next batch. */
export function useDownload(watch: DownloadWatch | undefined): Download | undefined {
  const [download, setDownload] = useState<Download>();
  useEffect(() => watch?.(setDownload), [watch]);
  return download;
}
