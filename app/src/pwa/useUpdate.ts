import { useEffect, useState } from "preact/hooks";
import type { Update, UpdateWatch } from "./offers";

/** How long Start waits for a new version before letting the learner study on the old one. */
export const UPDATE_WAIT_MS = 10_000;

/**
 * Applies a new version as soon as no session is on screen. True while one is on its way and Start
 * should wait for it.
 */
export function useUpdate(watch: UpdateWatch | undefined, inSession: boolean): boolean {
  const [update, setUpdate] = useState<Update>({ kind: "none" });
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => watch?.(setUpdate), [watch]);
  useEffect(() => {
    if (update.kind === "ready" && !inSession) update.apply();
  }, [update, inSession]);
  const coming = update.kind !== "none";
  useEffect(() => {
    if (!coming) return;
    const timer = setTimeout(() => {
      setGaveUp(true);
    }, UPDATE_WAIT_MS);
    return () => {
      clearTimeout(timer);
      setGaveUp(false);
    };
  }, [coming]);
  return coming && !gaveUp;
}
