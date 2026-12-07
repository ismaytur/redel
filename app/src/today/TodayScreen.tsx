import type { ComponentChildren } from "preact";
import { useLayoutEffect, useState } from "preact/hooks";
import { SentenceCard } from "../card/SentenceCard";
import type { Curriculum } from "../content/load";
import { cardPlace, storyToOffer, type LadderInfo, type Place } from "../content/outline";
import { unitOf } from "../content/source";
import { LOAD_FAILED, type ContentHandle } from "../content/useContent";
import {
  changeSetting,
  dayTotals,
  flagSentence,
  recordAnswer,
  recordTime,
} from "../progress/record";
import type { Progress } from "../progress/schema";
import { streak } from "../progress/streak";
import { localDate } from "../srs/days";
import { isFirstDay, type Grade } from "../srs/schedule";
import { LEARN_MORE, REVIEW_CAP, SUGGESTED_NEW_PER_DAY, SUGGEST_FROM_UNIT } from "../srs/rules";
import { afterAnswer, type Card } from "../srs/today";
import type { Clock } from "../useProgress";
import {
  buildSession,
  learnMoreSession,
  offerMoreNew,
  tomorrowCards,
  type EmptyReason,
  type Session,
} from "./session";
import "./today.css";

/** A card left open for long (a phone put down) counts as at most this much study time. */
export const MAX_CARD_SECONDS = 120;

export interface TodayScreenProps {
  progress: Progress;
  curriculum: Curriculum;
  need: ContentHandle["need"];
  loadFailed: boolean;
  /** Shown under the day's plan, never during a session. */
  aside?: ComponentChildren;
  /** Told while a session or its summary is on screen: the app must not reload then. */
  onSession?: (inSession: boolean) => void;
  /** A new version is on its way: Start waits for it. */
  updating?: boolean;
  clock: Clock;
  device: string;
  change: (change: (progress: Progress) => Progress) => void;
}

interface Tally {
  fresh: number;
  reviews: number;
  again: number;
  seconds: number;
}

type Run =
  | { step: "home" }
  | { step: "cards"; queue: Card[]; shownAt: number; tally: Tally }
  | { step: "summary"; tally: Tally };

const EMPTY_TEXT: Record<EmptyReason, string> = {
  "no-content": "There are no sentences yet.",
  "all-introduced": "Nothing is due, and you have met every sentence. Come back tomorrow.",
  "limit-reached": "Nothing is due, and today's new sentences are done. Come back tomorrow.",
};

/** When "Not now" is saved: counts as a change, but loses to any real one. */
const NOT_NOW_AT = new Date(1);

const minutes = (seconds: number) => Math.round(seconds / 60);
const plural = (count: number, word: string) => (count === 1 ? word : `${word}s`);

/** Today: the streak and counts, Start, then the session's cards, the summary. */
export function TodayScreen(props: TodayScreenProps) {
  const { progress, curriculum, need, clock, device, change } = props;
  const [run, setRun] = useState<Run>({ step: "home" });
  const { onSession } = props;
  const inSession = run.step !== "home";
  useLayoutEffect(() => {
    onSession?.(inSession);
    return () => {
      onSession?.(false);
    };
  }, [onSession, inSession]);

  const start = (cards: readonly Card[]) => {
    need([...new Set(cards.map((c) => unitOf(c.sentenceId)))], (loaded) => {
      // A card whose sentence has left the content is skipped.
      const queue = cards.filter((c) => loaded.sentences.has(c.sentenceId));
      if (queue.length > 0)
        setRun({
          step: "cards",
          queue,
          shownAt: clock().getTime(),
          tally: { fresh: 0, reviews: 0, again: 0, seconds: 0 },
        });
    });
  };

  if (run.step === "home") {
    return (
      <Home
        {...props}
        onStart={() => {
          start(buildSession(progress, curriculum.order, clock()).cards);
        }}
        onLearnMore={() => {
          start(learnMoreSession(progress, curriculum.order).cards);
        }}
        session={buildSession(progress, curriculum.order, clock())}
      />
    );
  }

  if (run.step === "summary") {
    return (
      <Summary
        tally={run.tally}
        story={offerFor(progress, curriculum)}
        streakDays={streak(progress, localDate(clock()))}
        tomorrow={tomorrowCards(progress, curriculum.order, clock())}
        waiting={buildSession(progress, curriculum.order, clock()).dueTotal}
        onDone={() => {
          setRun({ step: "home" });
        }}
      />
    );
  }

  const [card] = run.queue;
  const sentence = card && curriculum.sentences.get(card.sentenceId);
  if (!card || !sentence) return null; // the queue is never empty here: onGrade moves on first

  const onGrade = (answer: Grade) => {
    const now = clock();
    const seconds = Math.min(MAX_CARD_SECONDS, Math.max(0, (now.getTime() - run.shownAt) / 1000));
    change((p) =>
      recordTime(
        recordAnswer(p, card.sentenceId, answer, now, device, card.mode),
        device,
        now,
        seconds,
      ),
    );
    const queue = afterAnswer(run.queue, answer);
    const tally: Tally = {
      fresh: run.tally.fresh + (card.isNew ? 1 : 0),
      reviews: run.tally.reviews + (card.isNew ? 0 : 1),
      again: run.tally.again + (answer === "again" ? 1 : 0),
      seconds: run.tally.seconds + seconds,
    };
    if (queue.length > 0) setRun({ ...run, queue, shownAt: now.getTime(), tally });
    else setRun({ step: "summary", tally });
  };

  return (
    <div class="today">
      <p class="today-progress" aria-live="polite">
        {run.queue.length} {plural(run.queue.length, "card")} left
      </p>
      <SentenceCard
        sentence={sentence}
        mode={card.mode}
        heading={
          <CardHeading
            place={cardPlace(card.sentenceId, curriculum.order, curriculum.ladders)}
            isNew={card.isNew}
          />
        }
        marked={card.isNew ? curriculum.marks.get(card.sentenceId) : undefined}
        schedule={progress.schedules[card.sentenceId]}
        firstDay={isFirstDay(progress.schedules[card.sentenceId], localDate(clock()))}
        patterns={curriculum.patterns}
        forms={curriculum.forms}
        speed={progress.settings.audioSpeed.value}
        onGrade={onGrade}
        onFlag={(note) => {
          change((p) => flagSentence(p, card.sentenceId, note, clock()));
        }}
      />
      <button
        type="button"
        class="button button--quiet"
        onClick={() => {
          setRun({ step: "summary", tally: run.tally });
        }}
      >
        End session
      </button>
    </div>
  );
}

/** Unit and ladder over the card; on a new ladder's first sentence, its title as a heading. */
function CardHeading({ place, isNew }: { place: Place; isNew: boolean }) {
  return (
    <>
      <p class="card-place">{place.line}</p>
      {isNew && place.ladderStart !== undefined && (
        <h2 class="card-ladder" lang="et">
          <span class="card-ladder-label" lang="en">
            New ladder
          </span>
          {place.ladderStart}
        </h2>
      )}
    </>
  );
}

/** The latest story whose sentences are all met, offered to be read and heard as one text. */
function StoryOffer({ story }: { story: LadderInfo | undefined }) {
  if (!story) return null;
  return (
    <p class="today-story">
      <a class="button" href={`#/story/${story.id}`}>
        Read and listen to the whole story
      </a>
      <span class="today-story-title">
        Unit {story.unit}: <span lang="et">{story.title}</span>
      </span>
    </p>
  );
}

const offerFor = (progress: Progress, curriculum: Curriculum) =>
  storyToOffer(curriculum.order, curriculum.ladders, (id) => progress.schedules[id] !== undefined);

function Home(
  props: TodayScreenProps & { onStart: () => void; onLearnMore: () => void; session: Session },
) {
  const { progress, curriculum, clock, change, session, onStart, onLearnMore } = props;
  const today = localDate(clock());
  const totals = dayTotals(progress, today);
  const days = streak(progress, today);
  return (
    <div class="today">
      <header class="today-head">
        <h1>Today</h1>
        <div class="today-links">
          <a class="today-settings" href="#/help">
            Help
          </a>
          <a class="today-settings" href="#/settings">
            Settings
          </a>
        </div>
      </header>
      <p class="today-streak">
        <strong>{days}</strong> {plural(days, "day")} in a row
      </p>
      <section class="today-done">
        <h2 id="today-done">Done today</h2>
        <ul class="today-counts" aria-labelledby="today-done">
          <li>
            <strong>{totals.reviews + totals.new}</strong>{" "}
            {plural(totals.reviews + totals.new, "card")}
          </li>
          <li>
            <strong>{minutes(totals.seconds)}</strong> min
          </li>
        </ul>
      </section>
      {offerMoreNew(progress, curriculum.order) && (
        <MoreNewOffer
          onAnswer={(value, at) => {
            change((p) => changeSetting(p, "newPerDay", value, at ?? clock()));
          }}
          current={progress.settings.newPerDay.value}
        />
      )}
      {session.empty ? (
        <>
          <p class="empty" role="status">
            {EMPTY_TEXT[session.empty]}
          </p>
          {session.empty === "limit-reached" && (
            <button type="button" class="button" disabled={props.updating} onClick={onLearnMore}>
              Learn {LEARN_MORE} more
            </button>
          )}
        </>
      ) : (
        <>
          <p class="today-plan">{planText(session)}</p>
          {session.newHeld && (
            <p class="today-held">New sentences wait until the reviews are under {REVIEW_CAP}.</p>
          )}
          <button
            type="button"
            class="button button--primary button--big"
            disabled={props.updating}
            onClick={onStart}
          >
            {props.updating ? "Updating…" : "Start"}
          </button>
          {props.loadFailed && (
            <p class="notice" role="alert">
              {LOAD_FAILED}
            </p>
          )}
        </>
      )}
      <StoryOffer story={offerFor(progress, curriculum)} />
      {props.aside}
    </div>
  );
}

function planText(session: Session): string {
  const parts: string[] = [];
  if (session.due > 0) parts.push(`${String(session.due)} to review`);
  if (session.fresh > 0) parts.push(`${String(session.fresh)} new`);
  return `${parts.join(", ")} · about ${String(session.minutes)} min`;
}

/** Asked once, on reaching a later unit, by a learner who never changed the daily setting. */
function MoreNewOffer(props: { current: number; onAnswer: (value: number, at?: Date) => void }) {
  return (
    <section class="today-offer" aria-label="New sentences per day">
      <p>
        You&apos;re in unit {SUGGEST_FROM_UNIT}: go to {SUGGESTED_NEW_PER_DAY} new a day?
      </p>
      <div class="today-offer-buttons">
        <button
          type="button"
          class="button"
          onClick={() => {
            props.onAnswer(SUGGESTED_NEW_PER_DAY);
          }}
        >
          Yes
        </button>
        <button
          type="button"
          class="button button--quiet"
          onClick={() => {
            // Kept as a change stamped just after the epoch: never asked again, yet any real
            // choice made on another device wins the merge.
            props.onAnswer(props.current, NOT_NOW_AT);
          }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}

function Summary(props: {
  tally: Tally;
  story: LadderInfo | undefined;
  streakDays: number;
  tomorrow: number;
  waiting: number;
  onDone: () => void;
}) {
  const { tally, story, streakDays, tomorrow, waiting, onDone } = props;
  return (
    <div class="today">
      <h1>Done for now</h1>
      <ul class="today-counts" aria-label="This session">
        <li>
          <strong>{tally.reviews}</strong> {plural(tally.reviews, "review")}
        </li>
        <li>
          <strong>{tally.fresh}</strong> new
        </li>
        <li>
          <strong>{minutes(tally.seconds)}</strong> min
        </li>
      </ul>
      {tally.again > 0 && (
        <p>
          {tally.again} {tally.again === 1 ? "answer was" : "answers were"} Again: they come back
          sooner.
        </p>
      )}
      <p class="today-streak">
        <strong>{streakDays}</strong> {plural(streakDays, "day")} in a row
      </p>
      {waiting > 0 && (
        <p class="today-waiting">
          {waiting} more waiting
          {waiting > REVIEW_CAP && `: start again for the next ${String(REVIEW_CAP)}`}
        </p>
      )}
      {tomorrow > 0 && (
        <p>
          Tomorrow: about {tomorrow} {plural(tomorrow, "card")}
        </p>
      )}
      <button type="button" class="button button--primary" onClick={onDone}>
        Back to Today
      </button>
      <StoryOffer story={story} />
    </div>
  );
}
