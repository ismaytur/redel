import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Back } from "../back";
import { BackLink } from "../BackLink";
import type { AudioPlayer } from "../card/audio";
import type { Curriculum } from "../content/load";
import { UnitName } from "../content/UnitName";
import { Diagram } from "../diagrams/Diagram";
import type { Pattern } from "../content/schema";
import type { Progress } from "../progress/schema";
import { Details } from "./Details";
import { notYetByUnit, summarisePatterns, type PatternSummary } from "./learned";
import { Rich } from "./Rich";
import { buildIndex, search } from "./search";
import { SentenceRow } from "./SentenceRow";
import "./patterns.css";

export interface PatternsScreenProps {
  progress: Progress;
  curriculum: Curriculum;
  /** The pattern whose page is open, from the hash; undefined for the list. */
  patternId?: string | undefined;
  player?: AudioPlayer | undefined;
  /** Where a pattern page's Back goes: where the learner came from. */
  back?: Back | undefined;
}

const TO_PATTERNS: Back = { href: "#/patterns", label: "Patterns" };

export function PatternsScreen(props: PatternsScreenProps) {
  return props.patternId === undefined ? (
    <PatternList {...props} />
  ) : (
    <PatternPage key={props.patternId} {...props} />
  );
}

/** A pattern's page shows this many sentences until "Show all". */
export const FIRST_SENTENCES = 20;

const plural = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`;

function PatternList({ progress, curriculum, player }: PatternsScreenProps) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const summaries = useMemo(() => summarisePatterns(curriculum, progress), [curriculum, progress]);
  const index = useMemo(() => buildIndex(curriculum), [curriculum]);
  const result = useMemo(() => search(index, query), [index, query]);
  const searching = query.trim() !== "";

  // "/" jumps to the search box on a desktop keyboard, unless typing somewhere already.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const t = event.target;
      const typing =
        t instanceof HTMLInputElement ||
        t instanceof HTMLTextAreaElement ||
        t instanceof HTMLSelectElement;
      if (event.key === "/" && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <>
      <h1>Patterns</h1>
      <a class="glance-link" href="#/grammar">
        Grammar at a glance →
      </a>
      <form
        class="search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <label for="pattern-search">Search sentences and patterns</label>
        <input
          id="pattern-search"
          ref={input}
          type="search"
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          placeholder="kool, käin, school, in…"
          value={query}
          onInput={(event) => {
            setQuery(event.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setQuery("");
          }}
        />
        <p class="search-hint">Estonian with or without ä, õ, ö, ü, or English.</p>
      </form>

      {searching ? (
        <section aria-label="Search results" aria-live="polite">
          {result.patterns.length === 0 && result.sentenceTotal === 0 && (
            <p class="empty">Nothing found for “{query.trim()}”.</p>
          )}
          {result.patterns.length > 0 && (
            <>
              <h2>{plural(result.patterns.length, "pattern", "patterns")}</h2>
              <ul class="plist">
                {result.patterns.map((p) => (
                  <li key={p.id}>
                    <a class="plink" href={`#/patterns/${p.id}`}>
                      <span class="plink-title">{p.title}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
          {result.sentenceTotal > 0 && (
            <>
              <h2>{plural(result.sentenceTotal, "sentence", "sentences")}</h2>
              <ul class="slist">
                {result.sentences.map((s) => (
                  <SentenceRow
                    key={s.id}
                    sentence={s}
                    patterns={curriculum.patterns}
                    forms={curriculum.forms}
                    player={player}
                  />
                ))}
              </ul>
              {result.sentenceTotal > result.sentences.length && (
                <p class="empty">
                  Showing the first {result.sentences.length}. Add a word to narrow it down.
                </p>
              )}
            </>
          )}
        </section>
      ) : summaries.length === 0 ? (
        <p class="empty">No patterns yet.</p>
      ) : (
        <PatternGroups summaries={summaries} curriculum={curriculum} />
      )}
    </>
  );
}

/** The patterns met, then the rest, quietly, by unit. */
function PatternGroups(props: { summaries: PatternSummary[]; curriculum: Curriculum }) {
  const { summaries, curriculum } = props;
  const met = summaries.filter((s) => s.met);
  const notYet = notYetByUnit(summaries, curriculum);
  return (
    <>
      <section aria-labelledby="met-h">
        <h2 id="met-h">Met</h2>
        {met.length === 0 ? (
          <p class="empty">Patterns come here as you meet them.</p>
        ) : (
          <ol class="plist">
            {met.map(({ pattern, sentenceIds, learned }) => (
              <li key={pattern.id}>
                <a class="plink" href={`#/patterns/${pattern.id}`}>
                  <span class="plink-title">{pattern.title}</span>
                  <span class="plink-count">
                    {learned} of {plural(sentenceIds.length, "sentence", "sentences")} learned
                  </span>
                </a>
              </li>
            ))}
          </ol>
        )}
      </section>
      {notYet.length > 0 && (
        <section class="not-yet" aria-labelledby="not-yet-h">
          <h2 id="not-yet-h">Not yet</h2>
          {notYet.map(({ unit, title, patterns }) => (
            <div key={unit}>
              <h3>
                <UnitName unit={unit} title={title} />
              </h3>
              <ul>
                {patterns.map((p) => (
                  <li key={p.id}>
                    <a href={`#/patterns/${p.id}`}>{p.title}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

/** What a pattern says: produced or recognised, its rule, diagram and details. Also the panel's. */
export function PatternBody(props: {
  pattern: Pattern;
  curriculum: Curriculum;
  player?: AudioPlayer | undefined;
}) {
  const { pattern, curriculum, player } = props;
  return (
    <>
      <p class="pattern-kind">
        {pattern.kind === "P"
          ? "You will be asked to produce this."
          : "Recognised only: you read and hear it, you are not asked to write it."}
      </p>
      <p class="explanation">
        <Rich text={pattern.explanation} />
      </p>
      {pattern.diagram && <Diagram name={pattern.diagram} />}
      {pattern.details && (
        <Details blocks={pattern.details} curriculum={curriculum} player={player} />
      )}
      {pattern.id === "sounds" && (
        <a class="back" href="#/help/sounds">
          Hear the sounds of Estonian →
        </a>
      )}
    </>
  );
}

function PatternPage(props: PatternsScreenProps) {
  const { progress, curriculum, patternId, player, back = TO_PATTERNS } = props;
  const [all, setAll] = useState(false);
  const summary = useMemo(
    () => summarisePatterns(curriculum, progress).find((s) => s.pattern.id === patternId),
    [curriculum, progress, patternId],
  );
  if (!summary) {
    return (
      <>
        <BackLink back={back} />
        <h1>Patterns</h1>
        <p class="empty">There is no such pattern.</p>
      </>
    );
  }
  const { pattern, sentenceIds, learned } = summary;
  return (
    <>
      <BackLink back={back} />
      <h1>{pattern.title}</h1>
      <PatternBody pattern={pattern} curriculum={curriculum} player={player} />
      <h2>
        {plural(sentenceIds.length, "sentence", "sentences")}
        <span class="plink-count"> · {learned} learned</span>
      </h2>
      {sentenceIds.length === 0 ? (
        <p class="empty">No sentence uses it yet.</p>
      ) : (
        <ul class="slist">
          {(all ? sentenceIds : sentenceIds.slice(0, FIRST_SENTENCES)).map((id) => {
            const sentence = curriculum.sentences.get(id);
            return sentence ? (
              <SentenceRow
                key={id}
                sentence={sentence}
                patterns={curriculum.patterns}
                forms={curriculum.forms}
                player={player}
              />
            ) : null;
          })}
        </ul>
      )}
      {!all && sentenceIds.length > FIRST_SENTENCES && (
        <button
          type="button"
          class="btn show-all"
          onClick={() => {
            setAll(true);
          }}
        >
          Show all {plural(sentenceIds.length, "sentence", "sentences")}
        </button>
      )}
    </>
  );
}
