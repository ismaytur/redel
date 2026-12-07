/** Where one take stands; the sound itself lives outside, in memory only. */
export type SpeakPhase =
  | { name: "idle" }
  | { name: "starting" }
  | { name: "recording" }
  | { name: "saving" }
  | { name: "ready" }
  | { name: "problem"; message: string };

export type SpeakEvent =
  | { type: "press" }
  | { type: "started" }
  | { type: "release" }
  | { type: "recorded"; size: number }
  | { type: "failed"; error: unknown };

export const TOO_SHORT = "Keep holding while you speak. Hold again to record.";
export const BLOCKED_MIC =
  "The microphone is blocked. Allow it for this site in the browser's settings, then hold again.";
export const NO_MIC = "No microphone was found.";
export const CANNOT_RECORD = "This browser can't record here.";
export const MIC_FAILED = "The microphone would not start. Hold again to retry.";

/** The name of a DOMException or Error; "" for anything else. */
export function errorName(error: unknown): string {
  return typeof error === "object" && error !== null && "name" in error ? String(error.name) : "";
}

export function micMessage(error: unknown): string {
  const name = errorName(error);
  if (name === "NotAllowedError" || name === "SecurityError") return BLOCKED_MIC;
  if (name === "NotFoundError") return NO_MIC;
  if (name === "NotSupportedError") return CANNOT_RECORD;
  return MIC_FAILED;
}

/** Events that don't fit the phase change nothing. */
export function speakReducer(phase: SpeakPhase, event: SpeakEvent): SpeakPhase {
  switch (event.type) {
    case "press":
      return phase.name === "idle" || phase.name === "ready" || phase.name === "problem"
        ? { name: "starting" }
        : phase;
    case "started":
      return phase.name === "starting" ? { name: "recording" } : phase;
    case "release":
      // Let go before the microphone opened (a tap, or the permission question): nothing to hear.
      if (phase.name === "starting") return { name: "problem", message: TOO_SHORT };
      return phase.name === "recording" ? { name: "saving" } : phase;
    case "recorded":
      if (phase.name !== "saving") return phase;
      return event.size > 0 ? { name: "ready" } : { name: "problem", message: TOO_SHORT };
    case "failed": {
      // A refusal often comes after the let-go (the learner released to answer the question).
      const underWay =
        phase.name === "starting" ||
        phase.name === "recording" ||
        phase.name === "saving" ||
        (phase.name === "problem" && phase.message === TOO_SHORT);
      return underWay ? { name: "problem", message: micMessage(event.error) } : phase;
    }
  }
}
