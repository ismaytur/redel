import { useState } from "preact/hooks";
import { SentenceCard } from "../card/SentenceCard";
import type { Curriculum } from "../content/load";
import { dayTotals, flagSentence, recordAnswer, recordTime } from "../progress/record";
import type { Progress } from "../progress/schema";
import { streak } from "../progress/streak";
import { localDate } from "../srs/days";
import type { Grade } from "../srs/schedule";
import { afterAnswer, type Card } from "../srs/today";
import type { Clock } from "../useProgress";
import { buildSession, type EmptyReason, type Session } from "./session";
import "./today.css";

/** A card left open for long (a phone put down) counts as at most this much study time. */
export const MAX_CARD_SECONDS = 120;

export interface TodayScreenProps {
  progress: Progress;
  curriculum: Curriculum;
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
  | { step: "cards"; queue: Card[]; exam: boolean; shownAt: number; tally: Tally }
  | { step: "exam"; tally: Tally }
  | { step: "summary"; tally: Tally };

const EMPTY_TEXT: Record<EmptyReason, string> = {
  "no-content": "There are no sentences yet.",
  "all-introduced": "Nothing is due, and you have met every sentence. Come back tomorrow.",
  "limit-reached": "Nothing is due, and today's new sentences are done. Come back tomorrow.",
};

const minutes = (seconds: number) => Math.round(seconds / 60);

/** Today: the streak and counts, Start, then the session's cards, an exam task, the summary. */
export function TodayScreen(props: TodayScreenProps) {
  const { progress, curriculum, clock, device, change } = props;
  const [run, setRun] = useState<Run>({ step: "home" });

  const start = () => {
    const session = buildSession(progress, curriculum.order, clock());
    // A card whose sentence has left the content is skipped.
    const queue = session.cards.filter((c) => curriculum.sentences.has(c.sentenceId));
    if (queue.length > 0)
      setRun({
        step: "cards",
        queue,
        exam: session.exam,
        shownAt: clock().getTime(),
        tally: { fresh: 0, reviews: 0, again: 0, seconds: 0 },
      });
    else setRun({ step: "exam", tally: { fresh: 0, reviews: 0, again: 0, seconds: 0 } });
  };

  if (run.step === "home") {
    return (
      <Home
        {...props}
        onStart={start}
        session={buildSession(progress, curriculum.order, clock())}
      />
    );
  }

  if (run.step === "summary") {
    return (
      <Summary
        tally={run.tally}
        streakDays={streak(progress, localDate(clock()))}
        onDone={() => {
          setRun({ step: "home" });
        }}
      />
    );
  }

  if (run.step === "exam") {
    return (
      <div class="today">
        <h1>Exam task</h1>
        <p>
          Your exam is coming up. Today's exam task is waiting in the Exam tab: do it, then come
          back.
        </p>
        <div class="today-actions">
          <a class="button button--primary" href="#/exam">
            Open Exam
          </a>
          <button
            type="button"
            class="button"
            onClick={() => {
              setRun({ step: "summary", tally: run.tally });
            }}
          >
            Finish
          </button>
        </div>
      </div>
    );
  }

  const [card] = run.queue;
  const sentence = card && curriculum.sentences.get(card.sentenceId);
  if (!card || !sentence) return null; // the queue is never empty here: onGrade moves on first

  const onGrade = (answer: Grade) => {
    const now = clock();
    const seconds = Math.min(MAX_CARD_SECONDS, Math.max(0, (now.getTime() - run.shownAt) / 1000));
    change((p) =>
      recordTime(recordAnswer(p, card.sentenceId, answer, now, device), device, now, seconds),
    );
    const queue = afterAnswer(run.queue, answer);
    const tally: Tally = {
      fresh: run.tally.fresh + (card.isNew ? 1 : 0),
      reviews: run.tally.reviews + (card.isNew ? 0 : 1),
      again: run.tally.again + (answer === "again" ? 1 : 0),
      seconds: run.tally.seconds + seconds,
    };
    if (queue.length > 0) setRun({ ...run, queue, shownAt: now.getTime(), tally });
    else setRun(run.exam ? { step: "exam", tally } : { step: "summary", tally });
  };

  return (
    <div class="today">
      <p class="today-progress" aria-live="polite">
        {run.queue.length} {run.queue.length === 1 ? "card" : "cards"} left
      </p>
      <SentenceCard
        sentence={sentence}
        mode={card.mode}
        schedule={progress.schedules[card.sentenceId]}
        patterns={curriculum.patterns}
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

function Home(props: TodayScreenProps & { onStart: () => void; session: Session }) {
  const { progress, clock, session, onStart } = props;
  const today = localDate(clock());
  const totals = dayTotals(progress, today);
  const days = streak(progress, today);
  return (
    <div class="today">
      <header class="today-head">
        <h1>Today</h1>
        <a class="today-settings" href="#/settings">
          Settings
        </a>
      </header>
      <p class="today-streak">
        <strong>{days}</strong> {days === 1 ? "day" : "days"} in a row
      </p>
      <ul class="today-counts" aria-label="Done today">
        <li>
          <strong>{totals.reviews}</strong> reviews
        </li>
        <li>
          <strong>{totals.new}</strong> new
        </li>
        <li>
          <strong>{minutes(totals.seconds)}</strong> min
        </li>
      </ul>
      {session.empty ? (
        <p class="empty" role="status">
          {EMPTY_TEXT[session.empty]}
        </p>
      ) : (
        <>
          <p class="today-plan">{planText(session)}</p>
          <button type="button" class="button button--primary button--big" onClick={onStart}>
            Start
          </button>
        </>
      )}
    </div>
  );
}

function planText(session: Session): string {
  const parts: string[] = [];
  if (session.due > 0) parts.push(`${String(session.due)} to review`);
  if (session.fresh > 0) parts.push(`${String(session.fresh)} new`);
  if (session.exam) parts.push("an exam task");
  return parts.join(", ");
}

function Summary(props: { tally: Tally; streakDays: number; onDone: () => void }) {
  const { tally, streakDays, onDone } = props;
  return (
    <div class="today">
      <h1>Done for now</h1>
      <ul class="today-counts" aria-label="This session">
        <li>
          <strong>{tally.reviews}</strong> reviews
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
        <strong>{streakDays}</strong> {streakDays === 1 ? "day" : "days"} in a row
      </p>
      <button type="button" class="button button--primary" onClick={onDone}>
        Back to Today
      </button>
    </div>
  );
}
