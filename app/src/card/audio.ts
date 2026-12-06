import type { Sentence } from "../content/schema.ts";

/** Where a sentence's audio file is, or undefined when it has none yet. */
export type AudioUrl = (sentence: Pick<Sentence, "id" | "audio">) => string | undefined;

/** Plays one file at a time; `play` resolves once the sound has started and rejects if it can't. */
export interface AudioPlayer {
  play(url: string, speed: number): Promise<void>;
  stop(): void;
}

/** The generated files are served from /audio/ next to the app. */
export const contentAudioUrl: AudioUrl = (sentence) =>
  sentence.audio === undefined
    ? undefined
    : `${import.meta.env.BASE_URL}audio/${encodeURIComponent(sentence.audio)}`;

/** The browser's own audio element. */
export function createHtmlAudioPlayer(): AudioPlayer {
  let current: HTMLAudioElement | undefined;
  const stop = () => {
    current?.pause();
    current = undefined;
  };
  return {
    stop,
    async play(url, speed) {
      stop();
      const element = new Audio(url);
      element.playbackRate = speed;
      current = element;
      await element.play();
    },
  };
}
