/** Playing a story's sentences back to back: which one, and whether it is playing. */
export interface Playback {
  status: "stopped" | "playing" | "paused";
  /** The track playing or paused at; 0 when stopped. */
  index: number;
  /** Counts starts from the top, so starting over while on the first track plays it again. */
  take: number;
}

export const STOPPED: Playback = { status: "stopped", index: 0, take: 0 };

export type PlaybackEvent = "play" | "pause" | "restart" | "ended" | "failed";

/** The next state; `tracks` is how many sentences have sound. */
export function nextPlayback(state: Playback, event: PlaybackEvent, tracks: number): Playback {
  if (tracks === 0) return STOPPED;
  switch (event) {
    case "play":
      // Play resumes where it paused, or starts at the top.
      return state.status === "playing" ? state : { ...state, status: "playing" };
    case "pause":
      return state.status === "playing" ? { ...state, status: "paused" } : state;
    case "restart":
      return { status: "playing", index: 0, take: state.take + 1 };
    case "ended":
      if (state.status !== "playing") return state;
      return state.index + 1 < tracks
        ? { ...state, index: state.index + 1 }
        : { ...STOPPED, take: state.take };
    case "failed":
      return state.status === "playing" ? { ...state, status: "paused" } : state;
  }
}
