import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { dayMinutes, introSteps, type IntroStep } from "./first-run";
import { LadderPicture, ModesPicture } from "./pictures";
import "./help.css";

export interface IntroProps {
  /** Show "Add Redel to your Home Screen first" as the first screen. */
  homeScreen: boolean;
  newPerDay: number;
  /** Finished or skipped. */
  onClose: () => void;
}

/** A few short screens on what Redel is and how a day goes; skippable at every step. */
export function Intro({ homeScreen, newPerDay, onClose }: IntroProps) {
  const [steps] = useState(() => introSteps(homeScreen));
  const [index, setIndex] = useState(0);
  const [moved, setMoved] = useState(false);
  const step = steps[index] ?? "ladder";
  const last = index === steps.length - 1;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const next = () => {
    if (last) onClose();
    else {
      setIndex(index + 1);
      setMoved(true);
    }
  };
  const back = () => {
    setIndex(Math.max(0, index - 1));
    setMoved(true);
  };

  // Each screen is read from its heading, so a screen reader starts at the new text.
  useEffect(() => {
    if (moved) headingRef.current?.focus();
  }, [index, moved]);

  // The keys read the latest handlers through a ref, so the listener is added once.
  const latestRef = useRef({ next, back, onClose });
  useEffect(() => {
    latestRef.current = { next, back, onClose };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowRight") latestRef.current.next();
      else if (event.key === "ArrowLeft") latestRef.current.back();
      else if (event.key === "Escape") latestRef.current.onClose();
    };
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("keydown", onKey);
    };
  }, []);

  const screen = SCREENS[step](newPerDay);
  return (
    <section class="intro" aria-label="Introduction">
      <p class="intro-count">
        {index + 1} of {steps.length}
      </p>
      <h1 ref={headingRef} tabIndex={-1}>
        {screen.title}
      </h1>
      {screen.body}
      <div class="intro-buttons">
        {step === "install" ? (
          <button type="button" class="button button--primary" onClick={next}>
            Not now
          </button>
        ) : (
          <>
            <button type="button" class="button button--primary" onClick={next}>
              {last ? "Start learning" : "Next"}
            </button>
            {index > 0 && steps[index - 1] !== "install" && (
              <button type="button" class="button" onClick={back}>
                Back
              </button>
            )}
            {!last && (
              <button type="button" class="button button--quiet" onClick={onClose}>
                Skip
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** "15 new ones", "1 new one", "no new ones": the day's new sentences in words. */
export const newSentences = (count: number): string =>
  count === 0 ? "no new ones" : count === 1 ? "1 new one" : `${String(count)} new ones`;

interface Screen {
  title: string;
  body: ComponentChildren;
}

const SCREENS: Record<IntroStep, (newPerDay: number) => Screen> = {
  install: () => ({
    title: "Add Redel to your Home Screen first",
    body: (
      <>
        <p>
          Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>, and open Redel from
          there. It then works like an app, and offline.
        </p>
        <p>
          The Home Screen app keeps its own progress, apart from this browser&apos;s. Add it before
          you start, so all your progress is in one place. Already started here? Export in Settings,
          then Import in the Home Screen app.
        </p>
      </>
    ),
  }),
  ladder: () => ({
    title: "Estonian from zero to B1, a sentence at a time",
    body: (
      <>
        <p>
          Redel means ladder. You learn through short sentences in ladders: each sentence brings one
          new thing, a word or an ending, so every step is small.
        </p>
        <LadderPicture />
        <p>Twelve units of ladders take you to the level of the B1 exam.</p>
      </>
    ),
  }),
  parts: () => ({
    title: "Tap any word to see its parts",
    body: (
      <>
        <p>
          Estonian builds words from parts. Tap a word in a sentence and Redel shows each part and
          what it means:
        </p>
        <p class="intro-example">
          <strong lang="et">koolis</strong> = <span lang="et">kooli</span> (school) +{" "}
          <span lang="et">-s</span> (in)
        </p>
        <p>
          A new grammar pattern comes with a short note the first time you meet it. Patterns lists
          them all.
        </p>
        <p>
          New to <span lang="et">õ, ä, ö, ü</span> and long sounds? Help has a Sounds page to hear
          them.
        </p>
      </>
    ),
  }),
  day: (newPerDay) => ({
    title: "Your day: one button",
    body: (
      <>
        <p>
          Press <strong>Start</strong> on Learn. Sentences due for review come first, then{" "}
          {newSentences(newPerDay)}. At first that takes about {dayMinutes(newPerDay)} minutes.
        </p>
        <p>
          After each sentence, say how it went. <strong>Again</strong> brings it back soon,{" "}
          <strong>Good</strong> moves it further off, <strong>Easy</strong> further still. Be
          honest: the grades decide when you see a sentence again. Help explains how sentences come
          back.
        </p>
      </>
    ),
  }),
  modes: () => ({
    title: "Read, then Listen, then Recall",
    body: (
      <>
        <p>As a sentence gets stronger, you meet it in a harder way:</p>
        <ModesPicture />
        <ul class="intro-list">
          <li>
            <strong>Read</strong>: the text, its sound and its parts. Understand it.
          </li>
          <li>
            <strong>Listen</strong>: hear it with the text hidden. Understand it, then show the
            text.
          </li>
          <li>
            <strong>Recall</strong>: see the English, then say or type the Estonian.
          </li>
        </ul>
        <p>Help, from Learn or Settings, explains it all again and shows this intro.</p>
      </>
    ),
  }),
};
