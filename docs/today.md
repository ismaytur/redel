# Today and Settings

The screen the learner opens every day, and the settings behind it. The code: `app/src/today/`
(the screen and the session builder), `app/src/settings/`, `app/src/useProgress.ts` (stored
progress as component state) and `app/src/content/` (the bundled content). The card it hosts is
`docs/card.md`; the scheduling and the stored document are `docs/progress.md`.

## Today

Before a session it shows the **streak**, today's counts (reviews, new sentences, minutes; all
devices added up), what the session holds ("12 to review, 15 new, an exam task") and **Start**.
A link to Settings sits at the top; Settings is not in the bottom navigation.

- **Streak** (`progress/streak.ts`): days in a row, up to today, with at least one card answered on
  any device. A day not yet studied does not break it until it is over: it counts from yesterday.
  Study time without a card answered does not count.
- **Start** builds the session once (`buildSession`, a pure function of the progress, the
  curriculum and the clock's reading) and the session works through that list, so answering does
  not change what is left:
  1. due reviews, oldest due date first (curriculum order among equals);
  2. new sentences in curriculum order, up to the day's limit minus those already started today;
  3. from five months before the exam date until the exam day (`EXAM_LEAD_MONTHS`), one exam
     task. The exam lab builds the tasks; until then the step is a page pointing to the Exam tab.
- **In the session** each card is a `SentenceCard` in the mode the scheduler gives. An answer is
  saved at once (`recordAnswer`, and `recordTime`: the seconds since the card showed, at most
  `MAX_CARD_SECONDS` = 120, so a phone put down does not count as study). Again puts the sentence
  back three cards later in Read (`afterAnswer`). A flag is saved with `flagSentence`. "End
  session" stops early. The card's sound plays at the stored `audioSpeed`.
- **Summary** after the last card (and the exam step): reviews, new, minutes, how many answers
  were Again, the streak. "Back to Today" returns.
- **Empty states**, with no Start: *no sentences yet* (no content), *every sentence introduced*
  and none due, *today's new sentences are done* (the limit is used up or 0, nothing due). An exam
  task alone still makes a session.

A card whose sentence has gone from the content is skipped. The clock is injected (`Clock`), so
tests set the day.

## Settings

Each setting is saved as soon as it is valid, through the progress store (`changeSetting`, then
`saveProgress`), and merges between devices by its own change time.

| Setting | Values | Default |
|---|---|---|
| New sentences per day | whole number 0-50 | 15 |
| Exam date | a date, or empty for none | none |
| Audio speed | normal, or slow (0.75×) | normal |

An invalid entry says so under the field and saves nothing. The audio speed is the speed of sound
that plays by itself; Replay is always normal. (The "play sound by itself" switch is on the card
and stays on the device, `docs/card.md`.)

**Reset progress** opens a confirmation in the page (no browser dialog): "Erase all progress?",
with a danger button and "Keep my progress" focused. Confirming wipes the schedules, the history
(and so the streak), flags and mock scores on this device and keeps the settings
(`resetProgress`). It is stored with `replaceProgress`, which does not merge the old copy back in
the way a save does. Known edge: a later sync merges the other device's copy in, which brings its
progress back; reset on every device, or this one then the other.

## Content in the app

`content/bundled.ts` reads every ladder file (`content/units/*/u??-l??.json`) and
`content/patterns.json` at build time; `content/load.ts` validates them with the content format
and gives the curriculum: sentences by id, the scheduler's view of them in curriculum order (a
sentence's place comes from its id; one using a recognise-only pattern is marked), and the
patterns. `/audio/` serves `content/audio/` in the dev server and is copied into the build
(`vite.config.ts`).
