import { useEffect, useRef, useState } from "preact/hooks";
import type { AudioPlayer } from "./audio.ts";
import type { Recorder, Take } from "./recorder.ts";
import { errorName, speakReducer, type SpeakEvent, type SpeakPhase } from "./speak.ts";

const HELD_BACK = "The browser held the sound back. Tap Hear again.";
const UNPLAYABLE = "The sound would not play. Tap Hear again.";

export interface Speak {
  phase: SpeakPhase;
  /** Why the playback failed, if it did. */
  soundNote: string | undefined;
  press: () => void;
  release: () => void;
  /** The recording, then the voice. */
  replay: () => void;
  /**
   * The answer is now shown: plays a take made before it, then the voice. False when there is none.
   */
  reveal: () => boolean;
}

export function useSpeak(options: {
  recorder: Recorder;
  player: AudioPlayer;
  voiceUrl: string | undefined;
  voiceSpeed: number;
  /** True while the answer is hidden: a take is kept, not played, so the voice gives nothing away. */
  hidden: boolean;
}): Speak {
  const [phase, setPhase] = useState<SpeakPhase>({ name: "idle" });
  const [soundNote, setSoundNote] = useState<string | undefined>(undefined);
  // Press and release can arrive before a render, so the truth is in refs.
  const phaseRef = useRef(phase);
  const takeRef = useRef<Take | undefined>(undefined);
  const recordingRef = useRef<string | undefined>(undefined);
  const hiddenRef = useRef(options.hidden);
  // Counts presses; a microphone or recording that arrives for an older one is dropped.
  const attemptRef = useRef(0);

  const send = (event: SpeakEvent) => {
    phaseRef.current = speakReducer(phaseRef.current, event);
    setPhase(phaseRef.current);
  };

  const forget = () => {
    if (recordingRef.current !== undefined) URL.revokeObjectURL(recordingRef.current);
    recordingRef.current = undefined;
  };

  const playOne = (url: string, speed: number, onEnd?: () => void) => {
    options.player.play(url, speed, onEnd).catch((error: unknown) => {
      const name = errorName(error);
      // AbortError only means another sound took over.
      if (name !== "AbortError") setSoundNote(name === "NotAllowedError" ? HELD_BACK : UNPLAYABLE);
    });
  };

  const replay = () => {
    const recording = recordingRef.current;
    if (recording === undefined) return;
    setSoundNote(undefined);
    playOne(recording, 1, () => {
      const { voiceUrl, voiceSpeed } = options;
      if (voiceUrl !== undefined) playOne(voiceUrl, voiceSpeed);
    });
  };

  const press = () => {
    const before = phaseRef.current;
    send({ type: "press" });
    if (phaseRef.current === before) return;
    const attempt = ++attemptRef.current;
    // A sound still playing would be recorded along with the learner.
    options.player.stop();
    setSoundNote(undefined);
    forget();
    options.recorder.start().then(
      (take) => {
        if (attempt !== attemptRef.current || phaseRef.current.name !== "starting") {
          take.cancel();
          return;
        }
        takeRef.current = take;
        send({ type: "started" });
      },
      (error: unknown) => {
        if (attempt === attemptRef.current) send({ type: "failed", error });
      },
    );
  };

  const release = () => {
    const before = phaseRef.current.name;
    send({ type: "release" });
    const take = takeRef.current;
    if (before !== "recording" || take === undefined) return;
    takeRef.current = undefined;
    // Inside the learner's gesture, so a phone browser lets the playback start a moment later.
    options.player.prime?.();
    const attempt = attemptRef.current;
    take.stop().then(
      (blob) => {
        if (attempt !== attemptRef.current) return;
        send({ type: "recorded", size: blob.size });
        if (blob.size === 0) return;
        recordingRef.current = URL.createObjectURL(blob);
        if (!hiddenRef.current) replay();
      },
      (error: unknown) => {
        if (attempt === attemptRef.current) send({ type: "failed", error });
      },
    );
  };

  const reveal = () => {
    hiddenRef.current = false;
    const { name } = phaseRef.current;
    if (name === "starting" || name === "recording") release();
    // A take still being saved plays when it is ready.
    if (phaseRef.current.name === "saving") return true;
    if (recordingRef.current === undefined) return false;
    replay();
    return true;
  };

  // Leaving the card drops the take, frees the microphone and forgets the recording.
  useEffect(
    () => () => {
      attemptRef.current++;
      takeRef.current?.cancel();
      takeRef.current = undefined;
      forget();
    },
    [],
  );

  // A release the button never hears: the pointer let go elsewhere, or the window was left.
  const releaseRef = useRef(release);
  useEffect(() => {
    releaseRef.current = release;
  });
  useEffect(() => {
    const letGo = () => {
      releaseRef.current();
    };
    const events = ["pointerup", "pointercancel", "blur"] as const;
    for (const name of events) addEventListener(name, letGo);
    return () => {
      for (const name of events) removeEventListener(name, letGo);
    };
  }, []);

  return { phase, soundNote, press, release, replay, reveal };
}
