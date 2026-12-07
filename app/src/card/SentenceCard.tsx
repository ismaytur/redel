import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { KeyForms, Pattern, Sentence, Word } from "../content/schema.ts";
import type { Grade, Mode, Schedule } from "../srs/schedule.ts";
import {
  contentAudioUrl,
  createHtmlAudioPlayer,
  type AudioPlayer,
  type AudioUrl,
} from "./audio.ts";
import { compareAnswer, describeSlips, type Cell, type Comparison } from "./compare.ts";
import { GRADES, nextIntervals } from "./interval.ts";
import { partPattern } from "./partPattern.ts";
import { loadAutoplay, saveAutoplay } from "./preferences.ts";
import { browserRecorder, type Recorder } from "./recorder.ts";
import { errorName } from "./speak.ts";
import { SpeakControls } from "./SpeakControls.tsx";
import { useSpeak } from "./useSpeak.ts";
import { splitSentence } from "./words.ts";
import "./card.css";

export interface SentenceCardProps {
  sentence: Sentence;
  /** How to show it. The card never changes it: the scheduler decides, R-pattern sentences included. */
  mode: Mode;
  /** The sentence's schedule, for the intervals on the grade buttons; undefined when it is new. */
  schedule?: Schedule | undefined;
  /** On the sentence's first day its pattern is called new; defaults to "it has no schedule". */
  firstDay?: boolean | undefined;
  /** Shown at the top of the card: where the sentence sits in the course. */
  heading?: ComponentChildren;
  /** Words to mark as new, by index into the sentence's words. */
  marked?: readonly number[] | undefined;
  /** Pattern titles for the note that introduces a pattern. */
  patterns?: ReadonlyMap<string, Pick<Pattern, "title">> | undefined;
  /** Where a pattern's page is; defaults to #/patterns/<id>. */
  patternHref?: ((id: string) => string) | undefined;
  /** Key forms by base, shown with a word's parts (content/forms.json). */
  forms?: ReadonlyMap<string, KeyForms> | undefined;
  /** Where the audio file is; defaults to /audio/<file>. */
  audioUrl?: AudioUrl | undefined;
  /** Plays the sound; defaults to the browser's audio element. */
  player?: AudioPlayer | undefined;
  /** Records the learner for Speak; defaults to the browser's microphone. */
  recorder?: Recorder | undefined;
  /** Speed of the sound that plays by itself; Replay is always 1 and Slow 0.75. */
  speed?: 1 | 0.75 | undefined;
  /** Opens a pattern over the card instead of following its link; the card stays as it is. */
  onPattern?: ((id: string) => void) | undefined;
  /** Something is open over the card: its keys do nothing. */
  paused?: boolean | undefined;
  /** Opens without playing its sound, as when a session is resumed; Replay still plays it. */
  quiet?: boolean | undefined;
  /** Opens with its answer or text already showing. */
  revealed?: boolean | undefined;
  /** Told when the answer or text shows. */
  onReveal?: (() => void) | undefined;
  onGrade: (grade: Grade) => void;
  onFlag: (note: string) => void;
}

const MODE_LABEL: Record<Mode, string> = { read: "Read", listen: "Listen", recall: "Recall" };
const GRADE_LABEL: Record<Grade, string> = { again: "Again", good: "Good", easy: "Easy" };
/** One line under the grade buttons: what each grade means in this mode. */
export const GRADE_HELP: Record<Mode, string> = {
  read: "Again: didn't follow it · Good: understood it with the help · Easy: knew it already",
  listen: "Good: understood it before seeing the text",
  recall: "Good: said or wrote it right",
};
const LISTEN_PROMPT = "Listen and try to understand it. Then show the text.";
const NO_AUDIO = "There is no sound for this sentence yet.";
const BLOCKED = "The browser held the sound back. Tap Replay to hear it.";
const FAILED = "The sound would not play. Tap Replay to try again.";

let sharedPlayer: AudioPlayer | undefined;
export const defaultPlayer = (): AudioPlayer => (sharedPlayer ??= createHtmlAudioPlayer());

/** One sentence in one mode. The host gives each card its own `key` (sentence and mode). */
export function SentenceCard(props: SentenceCardProps) {
  return <Card key={`${props.sentence.id}:${props.mode}`} {...props} />;
}

function Card(props: SentenceCardProps) {
  const { sentence, mode, schedule, onGrade, onFlag } = props;
  const player = props.player ?? defaultPlayer();
  const url = (props.audioUrl ?? contentAudioUrl)(sentence);
  const [revealed, setRevealed] = useState(
    props.revealed === true || mode === "read" || (mode === "listen" && !url),
  );
  const [autoplay, setAutoplay] = useState(loadAutoplay);
  const [soundNote, setSoundNote] = useState<string | undefined>(undefined);
  const [typed, setTyped] = useState("");
  const [comparison, setComparison] = useState<Comparison | undefined>(undefined);
  const [openWord, setOpenWord] = useState<number | undefined>(undefined);
  const [flag, setFlag] = useState<"closed" | "open" | "sent">("closed");
  const [flagNote, setFlagNote] = useState("");
  const fieldRef = useRef<HTMLInputElement>(null);
  const intervals = useMemo(() => nextIntervals(schedule), [schedule]);

  const play = (speed: number) => {
    if (url === undefined) return;
    setSoundNote(undefined);
    player.play(url, speed).catch((error: unknown) => {
      const name = errorName(error);
      // AbortError only means another sound, or a recording, took over.
      if (name !== "AbortError") setSoundNote(name === "NotAllowedError" ? BLOCKED : FAILED);
    });
  };

  const speak = useSpeak({
    recorder: props.recorder ?? browserRecorder,
    player,
    voiceUrl: url,
    voiceSpeed: props.speed ?? 1,
    hidden: mode === "recall" && !revealed,
  });

  // Read plays once on opening (unless turned off), Listen always; Recall plays once the answer shows.
  const soundNow = props.quiet !== true && (mode === "listen" || (mode === "read" && autoplay));
  useEffect(() => {
    if (soundNow) play(props.speed ?? 1);
    return () => {
      player.stop();
    };
    // Once per card: the host keys the card by sentence and mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recall opens ready to type.
  useEffect(() => {
    fieldRef.current?.focus();
  }, []);

  const reveal = (answer?: Comparison) => {
    setRevealed(true);
    props.onReveal?.();
    if (answer) setComparison(answer);
    // A take made before the answer plays first, then the voice, whatever the sound setting.
    if (mode === "recall" && !speak.reveal() && autoplay) play(props.speed ?? 1);
  };

  const check = (event: Event) => {
    event.preventDefault();
    // Enter on an empty field shows the answer: the way to reveal it after saying it aloud.
    if (typed.trim() === "") reveal();
    else reveal(compareAnswer(sentence.et, typed, sentence.alt));
  };

  const toggleAutoplay = () => {
    saveAutoplay(!autoplay);
    setAutoplay(!autoplay);
  };

  // The keys read the latest state through a ref, so the listeners are added once.
  const suggested: Grade | undefined =
    comparison === undefined ? undefined : comparison.status === "different" ? "again" : "good";
  const latestRef = useRef({
    revealed,
    mode,
    hasSound: url !== undefined,
    suggested,
    reveal,
    play,
    speak,
    onGrade,
    paused: props.paused === true,
  });
  useEffect(() => {
    latestRef.current = {
      revealed,
      mode,
      hasSound: url !== undefined,
      suggested,
      reveal,
      play,
      speak,
      onGrade,
      paused: props.paused === true,
    };
  });
  useEffect(() => {
    const onKeyUp = (event: KeyboardEvent) => {
      if (latestRef.current.paused) return;
      if (event.key === " " && !leavesKeyToTarget(event)) event.preventDefault();
      if (event.key.toLowerCase() === "s") latestRef.current.speak.release();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      const { revealed, mode, hasSound, suggested, reveal, play, speak, onGrade, paused } =
        latestRef.current;
      if (paused || isTyping(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === " " && !leavesKeyToTarget(event)) {
        event.preventDefault();
        // After a Recall check, space takes the outlined grade: a wrong answer is not Good.
        if (revealed) onGrade(suggested ?? "good");
        else reveal();
      } else if (revealed && (key === "1" || key === "2" || key === "3")) {
        onGrade(GRADES[Number(key) - 1] ?? "good");
      } else if (key === "r" && hasSound && (revealed || mode !== "recall")) {
        play(1);
      } else if (key === "s") {
        speak.press();
      }
    };
    addEventListener("keydown", onKey);
    addEventListener("keyup", onKeyUp);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const word = openWord === undefined ? undefined : sentence.words[openWord];
  const marked = new Set(props.marked);
  const soundVisible = mode !== "recall" || revealed;
  const message = soundVisible ? (url === undefined ? NO_AUDIO : soundNote) : undefined;
  const sound = soundVisible && (
    <div class="card-sound">
      <div class="card-row">
        <button
          type="button"
          class="btn"
          disabled={url === undefined}
          onClick={() => {
            play(1);
          }}
        >
          Replay <kbd>r</kbd>
        </button>
        <button
          type="button"
          class="btn"
          disabled={url === undefined}
          onClick={() => {
            play(0.75);
          }}
        >
          Slow 0.75×
        </button>
        {mode !== "listen" && (
          <label class="card-toggle">
            <input type="checkbox" checked={autoplay} onChange={toggleAutoplay} />
            Play sound by itself
          </label>
        )}
      </div>
      {message !== undefined && (
        <p class="card-note" role="status">
          {message}
        </p>
      )}
      <SpeakControls speak={speak} hasVoice={url !== undefined} />
    </div>
  );
  // Before a Recall answer only the learner's own voice: the sentence's would give it away.
  const early = !soundVisible && (
    <div class="card-sound">
      <SpeakControls speak={speak} hasVoice={url !== undefined} hidden />
    </div>
  );

  return (
    <article class="card" data-mode={mode} aria-label={`${MODE_LABEL[mode]} card`} tabIndex={-1}>
      {props.heading}
      <p class="card-mode">{MODE_LABEL[mode]}</p>

      {mode === "recall" && (
        <p class="card-en card-en--prompt" lang="en">
          {sentence.en}
        </p>
      )}

      {mode === "recall" && !revealed && (
        <form class="card-answer" onSubmit={check}>
          <label for="card-typed">Type the Estonian, or say it aloud and show the answer</label>
          <input
            id="card-typed"
            type="text"
            lang="et"
            value={typed}
            ref={fieldRef}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellcheck={false}
            enterKeyHint="done"
            onInput={(event) => {
              setTyped(event.currentTarget.value);
            }}
          />
          <div class="card-row">
            <button type="submit" class="btn btn--primary" disabled={typed.trim() === ""}>
              Check
            </button>
            <button
              type="button"
              class="btn"
              onClick={() => {
                reveal();
              }}
            >
              Show answer <kbd>enter</kbd>
            </button>
          </div>
        </form>
      )}

      {mode === "listen" && !revealed && <p class="card-hint">{LISTEN_PROMPT}</p>}

      {!revealed && sound}
      {early}

      {mode === "listen" && !revealed && (
        <button
          type="button"
          class="btn btn--primary"
          onClick={() => {
            reveal();
          }}
        >
          Show text <kbd>space</kbd>
        </button>
      )}

      {revealed && (
        <>
          <p class="card-et" lang="et">
            {splitSentence(sentence.et, sentence.words).map((piece, index) =>
              piece.kind === "gap" ? (
                piece.text
              ) : (
                <button
                  key={index}
                  type="button"
                  class={marked.has(piece.index) ? "word word--new" : "word"}
                  aria-label={
                    marked.has(piece.index)
                      ? `${sentence.words[piece.index]?.text ?? ""}, new`
                      : undefined
                  }
                  aria-expanded={openWord === piece.index}
                  onClick={() => {
                    setOpenWord(openWord === piece.index ? undefined : piece.index);
                  }}
                >
                  {sentence.words[piece.index]?.text}
                </button>
              ),
            )}
          </p>
          {mode !== "recall" && (
            <p class="card-en" lang="en">
              {sentence.en}
            </p>
          )}
          {comparison && <Differences comparison={comparison} answer={sentence.et} />}
          {sound}
          {word ? (
            <WordParts
              word={word}
              forms={keyFormsOf(props.forms, word)}
              tags={sentence.patterns}
              patterns={props.patterns}
              patternHref={props.patternHref}
              onPattern={props.onPattern}
            />
          ) : (
            <p class="card-hint">
              Tap a word to see its parts.
              {marked.size > 0 && " New is marked."}
            </p>
          )}
          <Notes
            sentence={sentence}
            firstDay={props.firstDay ?? schedule === undefined}
            patterns={props.patterns}
            href={props.patternHref}
            onPattern={props.onPattern}
          />

          <div
            class="grades"
            role="group"
            aria-label="How did it go?"
            aria-describedby="card-grade-help"
          >
            {GRADES.map((answer, index) => (
              <button
                key={answer}
                type="button"
                class={`grade grade--${answer}${suggested === answer ? " grade--suggested" : ""}`}
                onClick={() => {
                  onGrade(answer);
                }}
              >
                <span class="grade-name">{GRADE_LABEL[answer]}</span>
                <span class="grade-interval">{intervals[answer]}</span>
                <kbd>{index + 1}</kbd>
              </button>
            ))}
          </div>
          <p id="card-grade-help" class="grades-help">
            {GRADE_HELP[mode]}
          </p>
        </>
      )}

      <div class="card-flag">
        {flag === "closed" && (
          <button
            type="button"
            class="btn btn--quiet"
            onClick={() => {
              setFlag("open");
            }}
          >
            Flag this sentence
          </button>
        )}
        {flag === "open" && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onFlag(flagNote.trim());
              setFlag("sent");
            }}
          >
            <label for="card-flag-note">What looks wrong? (optional)</label>
            <textarea
              id="card-flag-note"
              rows={2}
              maxLength={500}
              value={flagNote}
              onInput={(event) => {
                setFlagNote(event.currentTarget.value);
              }}
            />
            <div class="card-row">
              <button type="submit" class="btn btn--primary">
                Send flag
              </button>
              <button
                type="button"
                class="btn"
                onClick={() => {
                  setFlag("closed");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        {flag === "sent" && (
          <p class="card-note" role="status">
            Flagged. It is kept for a later fix.
          </p>
        )}
      </div>
    </article>
  );
}

const patternLink = (id: string) => `#/patterns/${id}`;

/** A word's key forms: its own, for a base with two senses (`koor koorega`), else its base's. */
export function keyFormsOf(
  forms: ReadonlyMap<string, KeyForms> | undefined,
  word: Word,
): KeyForms | undefined {
  return forms?.get(`${word.base} ${word.text.toLowerCase()}`) ?? forms?.get(word.base);
}

export interface WordPartsProps {
  word: Word;
  /** Its base's key forms, when it has them. */
  forms?: KeyForms | undefined;
  /** The sentence's patterns: a part links to the one of them that explains it. */
  tags?: readonly string[] | undefined;
  /** Pattern titles, for each part's link. */
  patterns?: ReadonlyMap<string, Pick<Pattern, "title">> | undefined;
  /** Where a pattern's page is; defaults to #/patterns/<id>. */
  patternHref?: ((id: string) => string) | undefined;
  /** Opens a pattern in place instead of following its link. */
  onPattern?: ((id: string) => void) | undefined;
}

/** A link's click handler that opens the pattern in place, when the host can. */
const openInPlace = (onPattern: ((id: string) => void) | undefined, id: string) =>
  onPattern === undefined
    ? undefined
    : (event: MouseEvent) => {
        event.preventDefault();
        onPattern(id);
      };

/** One word's parts under the sentence; also used by the pattern pages. */
export function WordParts(props: WordPartsProps) {
  const { word, forms, tags = [], patterns, patternHref, onPattern } = props;
  const showBase = forms === undefined && word.base.toLowerCase() !== word.text.toLowerCase();
  return (
    <section class="parts" aria-label={`Parts of ${word.text}`}>
      <p class="parts-title">
        <strong lang="et">{word.text}</strong>
        {showBase && (
          <>
            {" "}
            <span class="parts-base">
              base <span lang="et">{word.base}</span>
            </span>
          </>
        )}
      </p>
      {forms !== undefined && (
        <p class="parts-forms">
          Key forms: <span lang="et">{forms.join(", ")}</span>
        </p>
      )}
      <ul>
        {word.parts.map((part, index) => {
          const found = partPattern(part.label, tags);
          // In a fixed phrase the grammar may not be taught yet: link only a pattern the
          // sentence uses.
          const pattern =
            word.phrase !== undefined && found !== undefined && !tags.includes(found)
              ? undefined
              : found;
          const title = pattern === undefined ? undefined : patterns?.get(pattern)?.title;
          return (
            <li key={index}>
              <span class="part-text" lang="et">
                {index > 0 ? "-" : ""}
                {part.text}
              </span>{" "}
              ={" "}
              {pattern === undefined ? (
                part.meaning
              ) : (
                <a
                  class="part-link"
                  href={(patternHref ?? patternLink)(pattern)}
                  onClick={openInPlace(onPattern, pattern)}
                  aria-label={`${part.meaning}, pattern: ${title ?? pattern}`}
                >
                  {part.meaning}
                </a>
              )}
              {part.note !== undefined && <em> ({part.note})</em>}
            </li>
          );
        })}
      </ul>
      {word.name === true && <p class="parts-extra">A name.</p>}
      {word.phrase !== undefined && (
        <p class="parts-extra">
          Part of the phrase “<span lang="et">{word.phrase}</span>”.
        </p>
      )}
      {word.note !== undefined && <p class="parts-extra">{word.note}</p>}
    </section>
  );
}

function Notes(props: {
  sentence: Sentence;
  firstDay: boolean;
  patterns: SentenceCardProps["patterns"];
  href: SentenceCardProps["patternHref"];
  onPattern: SentenceCardProps["onPattern"];
}) {
  const notes = props.sentence.notes ?? [];
  if (notes.length === 0) return null;
  return (
    <aside class="notes" aria-label="Notes">
      {notes.map((note, index) => (
        <div key={index} class="note">
          {note.pattern !== undefined && (
            <a
              href={(props.href ?? patternLink)(note.pattern)}
              onClick={openInPlace(props.onPattern, note.pattern)}
            >
              {props.firstDay ? "New pattern" : "Pattern"}:{" "}
              {props.patterns?.get(note.pattern)?.title ?? note.pattern}
            </a>
          )}
          <p>{note.text}</p>
        </div>
      ))}
    </aside>
  );
}

const STATUS: Record<Comparison["status"], string> = {
  exact: "Matches.",
  also: "Also correct.",
  diacritics: "Nearly: the letters are right, but some ä, õ, ö or ü are missing their marks.",
  different: "Not quite. Marked letter by letter:",
};

function Differences({ comparison, answer }: { comparison: Comparison; answer: string }) {
  return (
    <section class="compare" aria-label="Your answer compared with the answer">
      <p class="compare-status" role="status">
        {STATUS[comparison.status]}
      </p>
      {comparison.status === "also" && (
        <p>
          The course says: <span lang="et">{answer}</span>
        </p>
      )}
      {(comparison.status === "diacritics" || comparison.status === "different") && (
        <>
          <Row label="You" cells={comparison.typed} />
          <Row label="Answer" cells={comparison.expected} />
          {comparison.slips.length > 0 && (
            <ul class="compare-slips">
              {describeSlips(comparison.slips).map((slip, index) => (
                <li key={index}>{slip}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

const MARK_NAME = { ok: "", wrong: "wrong letter", missing: "missing", extra: "extra" } as const;

function Row({ label, cells }: { label: string; cells: readonly Cell[] }) {
  const spoken = cells
    .map((cell) => (cell.mark === "ok" ? cell.char : `${cell.char} (${MARK_NAME[cell.mark]})`))
    .join("");
  return (
    <p class="compare-row">
      <span class="compare-label">{label}</span>
      <span class="compare-cells" role="img" aria-label={`${label}: ${spoken}`} lang="et">
        {cells.map((cell, index) => (
          <span key={index} class={`ch ch--${cell.mark}`} aria-hidden="true">
            {cell.char === " " && cell.mark !== "ok" ? "␣" : cell.char}
          </span>
        ))}
      </span>
    </p>
  );
}

/** Input types that take no typing: the card's keys still work while one has focus. */
const NOT_TEXT = new Set([
  "checkbox",
  "radio",
  "button",
  "submit",
  "reset",
  "range",
  "color",
  "file",
  "image",
]);

/** True while the learner types into a field: keys belong to the field then. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    (target instanceof HTMLInputElement && !NOT_TEXT.has(target.type)) ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

/** Space belongs to the flag form, a focused grade button and a focused checkbox; elsewhere it is the card's key. */
function leavesKeyToTarget(event: KeyboardEvent): boolean {
  const target = event.target;
  return (
    target instanceof HTMLElement &&
    (target.closest(".card-flag") !== null || target.matches(".grade, input[type=checkbox]"))
  );
}
