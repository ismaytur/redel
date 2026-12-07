import type { Speak } from "./useSpeak.ts";

const STATUS = {
  idle: undefined,
  starting: "Opening the microphone…",
  recording: "Recording. Release when you have said it.",
  saving: undefined,
  ready: undefined,
} as const;

/**
 * Hold to record; release to hear yourself, then the voice. While the answer is hidden the take
 * waits for it.
 */
export function SpeakControls(props: { speak: Speak; hasVoice: boolean; hidden?: boolean }) {
  const { speak, hasVoice, hidden = false } = props;
  const { phase } = speak;
  const status =
    phase.name === "problem"
      ? phase.message
      : phase.name === "ready" && hidden
        ? "Recorded. Show the answer to hear it."
        : phase.name === "ready"
          ? (speak.soundNote ??
            (hasVoice ? "Your recording, then the voice." : "Your recording. It has no voice yet."))
          : STATUS[phase.name];
  const held = phase.name === "starting" || phase.name === "recording";
  return (
    <div class="speak">
      <div class="card-row">
        <button
          type="button"
          class={`btn speak-hold${held ? " speak-hold--on" : ""}`}
          aria-pressed={held}
          onPointerDown={(event) => {
            if (event.button === 0) speak.press();
          }}
          onContextMenu={(event) => {
            event.preventDefault();
          }}
        >
          Hold to speak <kbd>s</kbd>
        </button>
        {phase.name === "ready" && !hidden && (
          <button type="button" class="btn" onClick={speak.replay}>
            Hear again
          </button>
        )}
      </div>
      {status !== undefined && (
        <p class="card-note" role="status">
          {status}
        </p>
      )}
    </div>
  );
}
