import type { Sentence } from "../content/schema.ts";

/** Where a sentence's audio file is, or undefined when it has none yet. */
export type AudioUrl = (sentence: Pick<Sentence, "id" | "audio">) => string | undefined;

/** Plays one file at a time; `play` resolves once the sound has started and rejects if it can't. */
export interface AudioPlayer {
  /** `onEnd` is called when the sound plays to its end, not when it is stopped or replaced. */
  play(url: string, speed: number, onEnd?: () => void): Promise<void>;
  stop(): void;
  /** Call inside a tap or key press so that a play that follows a moment later is allowed. */
  prime?(): void;
}

/** The generated files are served from /audio/ next to the app. */
export const contentAudioUrl: AudioUrl = (sentence) =>
  sentence.audio === undefined
    ? undefined
    : `${import.meta.env.BASE_URL}audio/${encodeURIComponent(sentence.audio)}`;

/** The browser's own audio element: one, kept, because a phone unlocks it element by element. */
export function createHtmlAudioPlayer(): AudioPlayer {
  let shared: HTMLAudioElement | undefined;
  const element = () => (shared ??= new Audio());
  const stop = () => {
    if (shared === undefined) return;
    shared.onended = null;
    shared.pause();
  };
  return {
    stop,
    prime() {
      element().load();
    },
    async play(url, speed, onEnd) {
      stop();
      const audio = element();
      audio.src = url;
      // A new source resets the rate to the default one, so both are set.
      audio.defaultPlaybackRate = speed;
      audio.playbackRate = speed;
      audio.onended = onEnd ?? null;
      await audio.play();
    },
  };
}
