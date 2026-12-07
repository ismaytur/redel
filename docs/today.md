# Today and Settings

The screen the learner opens every day, and the settings behind it. The code: `app/src/today/`
(the screen and the session builder), `app/src/settings/`, `app/src/useProgress.ts` (stored
progress as component state) and `app/src/content/` (the bundled content). The card it hosts is
`docs/card.md`; the scheduling and the stored document are `docs/progress.md`.

## Today

Before a session it shows the **streak**, **Done today** (cards and minutes; all
devices added up), what the session holds ("12 to review, 15 new") and **Start**.
Links to Help and Settings sit at the top; neither is in the bottom navigation. Help, and the
first-run intro shown before Today on a device's first visit, are `docs/help.md`.
Under the plan, when they apply: the backup reminder (`docs/progress.md`), the offline download's
count and the install offer (`docs/offline.md`). While a new version installs, Start says
"Updating…" (`docs/offline.md`).

- **Streak** (`progress/streak.ts`): days in a row, up to today, with at least one card answered on
  any device. A day not yet studied does not break it until it is over: it counts from yesterday.
  Study time without a card answered does not count.
- **Start** builds the session once (`buildSession`, a pure function of the progress, the
  curriculum and the clock's reading) and the session works through that list, so answering does
  not change what is left:
  1. due reviews, oldest due date first (curriculum order among equals);
  2. new sentences in curriculum order, up to the day's limit minus those already started today;
- **In the session** each card is a `SentenceCard` in the mode the scheduler gives. An answer is
  saved at once (`recordAnswer`, and `recordTime`: the seconds since the card showed, at most
  `MAX_CARD_SECONDS` = 120, so a phone put down does not count as study). Again puts the sentence
  back three cards later in Read (`afterAnswer`). A flag is saved with `flagSentence`. "End
  session" stops early. The card's sound plays at the stored `audioSpeed`.
- **Summary** after the last card: reviews, new, minutes, how many answers
  were Again, the streak, and "Tomorrow: about N cards" (what is due by tomorrow plus the next new
  sentences; left out when there are none). "Back to Today" returns.
- **Empty states**, with no Start: *no sentences yet* (no content), *every sentence introduced*
  and none due, *today's new sentences are done* (the limit is used up or 0, nothing due).

A card whose sentence has gone from the content is skipped. The clock is injected (`Clock`), so
tests set the day.

## Settings

A link under the heading opens Help (`docs/help.md`). Each setting is saved as soon as it is
valid, through the progress store (`changeSetting`, then `saveProgress`), and merges between
devices by its own change time.

| Setting | Values | Default |
|---|---|---|
| New sentences per day | whole number 0-50 | 15 |
| Audio speed | normal, or slow (0.75×) | normal |

An invalid entry says so under the field and saves nothing. The audio speed is the speed of sound
that plays by itself; Replay is always normal. (The "play sound by itself" switch is on the card
and stays on the device, `docs/card.md`.)

**Backup** (`app/src/backup/`) has two buttons:

- **Export** hands over the dated progress file (`docs/progress.md`), the same as the reminder's.
- **Import…** opens a file picker for `.json` files. The file is read and shown first: "sentences
  studied · last studied <date> · backup made <date>", with **Merge** and **Cancel**. The day made
  comes from the file, or for an older one from a name like `redel-progress-YYYY-MM-DD.json`;
  without either it is left out. Nothing changes until Merge, which says "Merged" with this
  device's new totals.
  A file that is not a Redel backup, is from a newer version, or is damaged says so and changes
  nothing.

**Reset progress** opens a confirmation in the page (no browser dialog): "Erase all progress?",
with a danger button and "Keep my progress" focused. Confirming wipes the schedules, the history
(and so the streak) and flags on this device and keeps the settings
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
