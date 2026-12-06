import { z } from "zod";

const KEY = "redel.autoplay";
const stored = z.boolean();

/** Whether a sentence's audio plays by itself when its card opens; on until turned off. */
export function loadAutoplay(): boolean {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return true;
    const parsed = stored.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : true;
  } catch {
    return true;
  }
}

/** Remembers the choice on this device (the phone may be on silent while the desk is not). */
export function saveAutoplay(on: boolean): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(on));
  } catch {
    // Storage full or blocked: the choice lasts until the page closes.
  }
}
