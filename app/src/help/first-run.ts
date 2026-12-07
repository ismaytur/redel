import { estimateMinutes } from "../srs/load";
import { DEFAULT_SECONDS_PER_CARD } from "../srs/rules";
import type { KeyValueStorage } from "../progress/store";
import type { InstallOffer, InstallWay } from "../pwa/offers";

/** Set once the intro has been finished or skipped on this device. */
export const INTRO_SEEN_KEY = "redel.intro-seen";

export const hasSeenIntro = (storage: KeyValueStorage): boolean =>
  storage.getItem(INTRO_SEEN_KEY) !== null;

export const markIntroSeen = (storage: KeyValueStorage): void => {
  storage.setItem(INTRO_SEEN_KEY, "1");
};

export type IntroStep = "install" | "ladder" | "parts" | "day" | "modes";

/** The intro's screens in order; the home-screen step comes first only where it applies. */
export function introSteps(install: boolean): IntroStep[] {
  return [...(install ? (["install"] as const) : []), "ladder", "parts", "day", "modes"];
}

/** True on an iPhone or iPad browser outside the home-screen app, read once as the intro opens. */
export function needsHomeScreen(offer: InstallOffer | undefined): boolean {
  let way: InstallWay | undefined;
  offer?.((next) => {
    way = next;
  })();
  return way?.kind === "ios";
}

/** About how long a day takes at first: the same estimate Today shows, one minute at least. */
export const dayMinutes = (newPerDay: number): number =>
  Math.max(1, estimateMinutes(newPerDay, DEFAULT_SECONDS_PER_CARD));
