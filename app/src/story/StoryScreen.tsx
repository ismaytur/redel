import { useEffect, useRef, useState } from "preact/hooks";
import { contentAudioUrl, type AudioPlayer, type AudioUrl } from "../card/audio";
import { defaultPlayer, keyFormsOf, WordParts } from "../card/SentenceCard";
import { errorName } from "../card/speak";
import { splitSentence, wordsWithPunctuation } from "../card/words";
import type { Curriculum } from "../content/load";
import { sentencesOf } from "../content/outline";
import type { Sentence } from "../content/schema";
import { LOAD_FAILED, type ContentHandle } from "../content/useContent";
import { nextPlayback, STOPPED, type Playback, type PlaybackEvent } from "./playback";
import "./story.css";

export interface StoryScreenProps {
  /** The story ladder, `u06-l17`. */
  ladderId: string;
  curriculum: Curriculum;
  need: ContentHandle["need"];
  loadFailed: boolean;
  /** Where the back link goes, and what it says. */
  back: { href: string; label: string };
  /** Speed of the sound, from the audio speed setting. */
  speed?: 1 | 0.75 | undefined;
  player?: AudioPlayer | undefined;
  audioUrl?: AudioUrl | undefined;
}

const BLOCKED = "The browser held the sound back. Tap Play to hear it.";
const FAILED = "The sound would not play. Tap Play to try again.";

/** A story ladder as one text to read and hear; nothing here is graded or stored. */
export function StoryScreen(props: StoryScreenProps) {
  const { ladderId, curriculum, need } = props;
  const unit = Number(ladderId.slice(1, 3));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    need([unit], () => {
      setReady(true);
    });
  }, [need, unit]);

  const ladder = curriculum.ladders.get(ladderId);
  const sentences = sentencesOf(curriculum.order, ladderId).flatMap(
    (s) => curriculum.sentences.get(s.id) ?? [],
  );
  const backLink = (
    <a class="story-back" href={props.back.href}>
      ← {props.back.label}
    </a>
  );
  if (!ready || sentences.length === 0) {
    return (
      <div class="story">
        {backLink}
        <p class="empty" role="status">
          {props.loadFailed ? LOAD_FAILED : ready ? "There is no such story." : "Loading…"}
        </p>
      </div>
    );
  }
  return (
    <div class="story">
      {backLink}
      <header>
        <p class="story-place">
          Unit {unit}
          {ladder && (
            <>
              {" · "}
              <span lang="et">{ladder.unitTitle}</span>
            </>
          )}
          {" · story"}
        </p>
        <h1 lang="et">{ladder?.title ?? ladderId}</h1>
      </header>
      <StoryText key={ladderId} {...props} sentences={sentences} />
    </div>
  );
}

function StoryText(props: StoryScreenProps & { sentences: readonly Sentence[] }) {
  const { sentences } = props;
  const player = props.player ?? defaultPlayer();
  const audioUrl = props.audioUrl ?? contentAudioUrl;
  // The sentences with sound, in order: the playlist.
  const tracks = sentences.flatMap((sentence, at) => {
    const url = audioUrl(sentence);
    return url === undefined ? [] : [{ at, url }];
  });
  const [playback, setPlayback] = useState<Playback>(STOPPED);
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [open, setOpen] = useState<{ sentence: number; word: number } | undefined>(undefined);
  const [english, setEnglish] = useState(false);
  const send = (event: PlaybackEvent) => {
    setPlayback((state) => nextPlayback(state, event, tracks.length));
  };

  const track = tracks[playback.index];
  useEffect(() => {
    if (playback.status !== "playing" || !track) {
      player.stop();
      return;
    }
    setMessage(undefined);
    player
      .play(track.url, props.speed ?? 1, () => {
        send("ended");
      })
      .catch((error: unknown) => {
        const name = errorName(error);
        // AbortError only means another sound took over.
        if (name === "AbortError") return;
        setMessage(name === "NotAllowedError" ? BLOCKED : FAILED);
        send("failed");
      });
    // Plays when the track, the state or the take changes; the url follows the index.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playback.status, playback.index, playback.take]);
  useEffect(
    () => () => {
      player.stop();
    },
    [player],
  );

  const toggle = () => {
    player.prime?.();
    send(playback.status === "playing" ? "pause" : "play");
  };
  const restart = () => {
    player.prime?.();
    send("restart");
  };

  // Keys: space plays and pauses, r starts over. A focused button or link keeps its own keys.
  const keysRef = useRef({ toggle, restart });
  useEffect(() => {
    keysRef.current = { toggle, restart };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("button, a, input, textarea")) return;
      if (event.key === " ") {
        event.preventDefault();
        keysRef.current.toggle();
      } else if (event.key.toLowerCase() === "r") keysRef.current.restart();
    };
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("keydown", onKey);
    };
  }, []);

  const current = playback.status === "stopped" ? undefined : track?.at;
  // The sentence playing stays on screen, however long the story is on a phone.
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (current === undefined) return;
    bodyRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [current]);
  // The text runs as one paragraph; with English shown, each sentence stands with its English.
  // An open word's parts go right after its sentence, so the paragraph breaks there.
  const groups: number[][] = english
    ? sentences.map((_, at) => [at])
    : open === undefined
      ? [sentences.map((_, at) => at)]
      : [
          sentences.slice(0, open.sentence + 1).map((_, at) => at),
          sentences.slice(open.sentence + 1).map((_, k) => open.sentence + 1 + k),
        ].filter((group) => group.length > 0);
  const openWord = open && sentences[open.sentence]?.words[open.word];

  return (
    <>
      <div class="story-controls">
        <button
          type="button"
          class="btn btn--primary"
          disabled={tracks.length === 0}
          onClick={toggle}
        >
          {playback.status === "playing"
            ? "Pause"
            : playback.status === "paused"
              ? "Resume"
              : "Play"}{" "}
          <kbd>space</kbd>
        </button>
        <button type="button" class="btn" disabled={tracks.length === 0} onClick={restart}>
          From the start <kbd>r</kbd>
        </button>
        <button
          type="button"
          class="btn"
          aria-pressed={english}
          onClick={() => {
            setEnglish(!english);
          }}
        >
          {english ? "Hide English" : "Show English"}
        </button>
      </div>
      {tracks.length === 0 && (
        <p class="card-note" role="status">
          There is no sound for this story yet.
        </p>
      )}
      {message !== undefined && (
        <p class="card-note" role="status">
          {message}
        </p>
      )}
      <div class="story-body" ref={bodyRef}>
        {groups.map((group) => (
          <div key={group[0]} class="story-group">
            <p class="story-text" lang="et">
              {group.map((at) => {
                const sentence = sentences[at];
                if (!sentence) return null;
                return (
                  <span
                    key={sentence.id}
                    class="story-sentence"
                    aria-current={current === at ? "true" : undefined}
                  >
                    {wordsWithPunctuation(splitSentence(sentence.et, sentence.words)).map(
                      (token, index) =>
                        token.kind === "gap" ? (
                          token.text
                        ) : (
                          <span key={index} class="story-word">
                            <button
                              type="button"
                              class="word"
                              aria-expanded={open?.sentence === at && open.word === token.index}
                              onClick={() => {
                                setOpen(
                                  open?.sentence === at && open.word === token.index
                                    ? undefined
                                    : { sentence: at, word: token.index },
                                );
                              }}
                            >
                              {sentence.words[token.index]?.text}
                            </button>
                            {token.after}
                          </span>
                        ),
                    )}{" "}
                  </span>
                );
              })}
            </p>
            {english &&
              group.map((at) => (
                <p key={at} class="story-en" lang="en">
                  {sentences[at]?.en}
                </p>
              ))}
            {openWord && group.includes(open.sentence) && (
              <WordParts
                word={openWord}
                forms={keyFormsOf(props.curriculum.forms, openWord)}
                tags={sentences[open.sentence]?.patterns}
                patterns={props.curriculum.patterns}
              />
            )}
          </div>
        ))}
      </div>
      <p class="card-hint">Tap a word to see its parts. Reading the story is not graded.</p>
    </>
  );
}
