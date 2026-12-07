import { useState } from "preact/hooks";
import { contentAudioUrl, type AudioPlayer } from "../card/audio";
import { defaultPlayer, keyFormsOf, WordParts } from "../card/SentenceCard";
import { splitSentence } from "../card/words";
import type { KeyForms, Pattern, Sentence } from "../content/schema";

export interface SentenceRowProps {
  sentence: Sentence;
  /** Titles for the pattern links; the links show only when this is given. */
  patterns?: ReadonlyMap<string, Pattern> | undefined;
  /** Key forms by base, shown with a word's parts. */
  forms?: ReadonlyMap<string, KeyForms> | undefined;
  player?: AudioPlayer | undefined;
}

/** A sentence in a list: Estonian (tap a word for its parts), English, sound, its patterns. */
export function SentenceRow({ sentence, patterns, forms, player }: SentenceRowProps) {
  const [open, setOpen] = useState<number | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const url = contentAudioUrl(sentence);
  const word = open === undefined ? undefined : sentence.words[open];
  return (
    <li class="srow">
      <p class="srow-et" lang="et">
        {splitSentence(sentence.et, sentence.words).map((piece, index) =>
          piece.kind === "gap" ? (
            piece.text
          ) : (
            <button
              key={index}
              type="button"
              class="word"
              aria-expanded={open === piece.index}
              onClick={() => {
                setOpen(open === piece.index ? undefined : piece.index);
              }}
            >
              {sentence.words[piece.index]?.text}
            </button>
          ),
        )}
      </p>
      <p class="srow-en" lang="en">
        {sentence.en}
      </p>
      {word && (
        <WordParts
          word={word}
          forms={keyFormsOf(forms, word)}
          tags={sentence.patterns}
          patterns={patterns}
        />
      )}
      {sentence.notes?.map((note, index) => (
        <p key={index} class="srow-note">
          {note.text}
        </p>
      ))}
      <div class="srow-tools">
        {url !== undefined && (
          <button
            type="button"
            class="btn"
            aria-label={`Play: ${sentence.et}`}
            onClick={() => {
              setFailed(false);
              (player ?? defaultPlayer()).play(url, 1).catch(() => {
                setFailed(true);
              });
            }}
          >
            ▶ Play
          </button>
        )}
        {failed && <span role="status">The sound would not play.</span>}
        {patterns &&
          sentence.patterns.map((id) => (
            <a key={id} class="chip" href={`#/patterns/${id}`}>
              {patterns.get(id)?.title ?? id}
            </a>
          ))}
      </div>
    </li>
  );
}
