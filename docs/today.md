# Learn (Today) and Settings

The screen the learner opens every day, and the settings behind it. Its tab in the bottom
navigation is **Learn**; the screen is headed **Today**. The code: `app/src/today/`
(the screen and the session builder), `app/src/settings/`, `app/src/useProgress.ts` (stored
progress as component state) and `app/src/content/` (the bundled content). The card it hosts is
`docs/card.md`; the scheduling and the stored document are `docs/progress.md`.

## Today

The bottom navigation has three tabs: **Learn** (this screen), Patterns and Progress.

Before a session it shows the **streak**, **Done today** (cards and minutes; all
devices added up), what the session holds with about how long it takes ("29 to review, 15 new ·
about 20 min") and **Start**.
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
  1. due reviews, oldest due date first (curriculum order among equals), at most
     `REVIEW_CAP` = 100;
  2. new sentences in curriculum order, up to the day's limit minus those already started today,
     unless more than 100 reviews are due: then none come, and Today says "New sentences wait
     until the reviews are under 100."
- **Time estimate** (`srs/load.ts`): the session's cards times the learner's median seconds per
  card, over their 14 most recent days studied (each day's seconds over its cards, all devices
  added up); 30 seconds a card before there is any history. Rounded to whole minutes, 1 at least.
- **In the session** each card is a `SentenceCard` in the mode the scheduler gives, headed with
  its unit and ladder ("Unit 6 · Toit · Restoranis"). On the first sentence of a ladder, shown
  as a new sentence, the ladder's title stands under the header as a small heading ("New
  ladder"); the first sentence is the ladder's first in curriculum order, whatever its number. A
  new sentence has its new words marked (below). An answer is
  saved at once (`recordAnswer`, and `recordTime`: the seconds since the card showed, at most
  `MAX_CARD_SECONDS` = 120, so a phone put down does not count as study). Again puts the sentence
  back three cards later, in Read, or in Listen after a missed Recall (`afterAnswer`). A flag is
  saved with `flagSentence`. "End session" stops early. The card's sound plays at the stored `audioSpeed`.
- **Card N of M** over the card: the cards answered plus one, of those answered plus those left
  (an Again adds one to M). After a grade the page scrolls to the top and the focus moves to the
  new card (a Recall card's field keeps it), so a grade tapped low on a long card plainly moves on.
- **A pattern link** on the card opens the pattern in a panel over it (`docs/patterns.md`); closing
  it returns to the card as it was.
- **Undo**: for `UNDO_SECONDS` = 5 after each grade, the top row, beside "Card N of M", says the
  grade with **Undo** (on a desk also `u`, or Ctrl/Cmd+Z when no field has text of its own to
  undo; not while the pattern panel is open). It sits where the page goes after a grade, never over
  the card's buttons, and the row keeps its height when it goes, so nothing moves under a tap. It puts
  the last card back, showing its answer and without replaying its sound, with the sentence's
  schedule (due, box, lapses), the day's counts and so the streak exactly as before the grade
  (`today/undo.ts`: a snapshot of what one grade changes). Only the last grade; from the summary
  it brings back the last card. A Recall card's typed answer and recording are not kept.
- **Leaving a session** (another tab, a pattern page, a reload, the app closed) keeps it: it is
  stored with each step (`redel.session`, `docs/progress.md`). Learn then shows **Continue · N
  left** in place of Start, which opens the same card in the same state (its text or answer
  showing if it was) without replaying its sound; Replay is there. Back from a page opened during
  the session (`#/today/card`) opens the card straight away. A session from another day is
  ignored, and a finished one (the summary, or End session) is forgotten, so Start begins afresh.
- **Summary** after the last card: reviews, new, minutes, how many answers
  were Again, the streak, and "Tomorrow: about N cards" (what is due by tomorrow plus the next new
  sentences; left out when there are none). When reviews are still due (past the cap, or the
  session ended early) it says "N more waiting", adding ": start again for the next 100" when
  more than 100 wait. "Back to Learn" returns. The story offer (below) shows here too.
- **Story offer**: once every sentence of a story ladder has been met (has a schedule), Today
  offers "Read and listen to the whole story", with the unit and the story's title, under the
  plan and on the summary. It is the latest such story in curriculum order, so it stays until the
  next story is met in full.
- **Empty states**, with no Start: *no sentences yet* (no content), *every sentence introduced*
  and none due, *today's new sentences are done* (the limit is used up or 0, nothing due). The
  last offers **Learn 5 more**: a session of the next 5 new sentences in curriculum order, past
  the limit; the daily setting is unchanged, so it can be pressed again.
- **Unit 4 suggestion**: once the learner has met a sentence of unit 4 or later, has never
  changed New sentences per day (it still carries its default's epoch) and is below 15, Today asks
  "You're in unit 4: go to 15 new a day?" with **Yes** (sets 15) and **Not now** (keeps the value,
  saved as a change stamped one millisecond after the epoch, so any real choice made on another
  device still wins the merge). Either answer changes the setting, so it is asked once and, after
  an import, on no other device.

A card whose sentence has gone from the content is skipped. The clock is injected (`Clock`), so
tests set the day.

## What is new in a sentence

Worked out at build time from the whole course in curriculum order (`content/marks.ts`), with no
field in the content. In a sentence, a word is marked as new when:

- its base (lower-cased) appears for the first time in the course; names are never new words,
  and a base twice in one sentence is marked once; or
- the sentence brings in a pattern (it carries the pattern's note) and the word carries it: its
  labels (`sg`, `nom`, `pres` aside) are a combination no earlier word outside a fixed phrase had
  (`linna-s` for In, at; `käi-sin` for the past). Failing that, the word has the pattern's sign:
  - a label of that sentence found in at least 60% of the pattern's sentences in its own ladder,
    where, from there on, a sentence with the label is at least 2.5 times likelier than any to be
    tagged with the pattern (`gen` for the genitive, `el` for About, `tr` for Become: endings
    common later in the course); every such label counts;
  - failing a label, the base that fits best of those found, from there on, in at least half the
    sentences tagged with the pattern, at least half of whose sentences are tagged with it (`sest`
    for Because, `ära` for Finished: ära).

Of the 90 sentences that bring in patterns, three mark no carrier: Question words in cases, Who,
which and I don't know where…, whose words differ from sentence to sentence.

About half the sentences have a mark; a chain sentence that only changes a known form has none.

## The story page

`#/story/<ladder>` (`app/src/story/`), reached from Today's offer and from Progress, unit by
unit. It shows the story's unit and title and all its sentences as one text: every word is a
button that opens its parts (the card's `WordParts`: key forms, each part linked to its pattern)
right after its sentence, and a word keeps the punctuation after it on
its line. In the running text a word is as wide as its letters, with an invisible 44px box around
it as its target. **Show English** puts each sentence's English under it; it is hidden until asked.

**Play** plays the sentences' own sound files back to back at the audio speed setting, marking
the sentence playing; **Pause** stops it, **Resume** plays that sentence again from its start,
**From the start** begins again at the first, and the sentence playing is kept on screen. A
sentence without a file is skipped. Keys: space
plays and pauses, r starts over (a focused button keeps its own keys). Leaving the page stops the
sound. Back returns to where it came from, Learn or the unit on Progress.

Reading is not graded: the page writes nothing to progress and changes no schedule.

## Back

Every screen outside the tabs (a pattern page, a unit, a story, Help, Grammar at a glance,
Sounds, Settings) has **Back** at the top, a 44px link named "Back to <place>" ("← Card", "←
Patterns", "← Unit 2"). `App` keeps the places visited (`back.ts`: `nextTrail`, `backFor`), so Back
goes to the one before: the session's card, Progress, Patterns, Settings, Help. Going there is a
step back, so Back can be pressed again; moving between Help's topics is not a step. A screen
opened directly has nothing before it and goes to the screen above it (a pattern page to Patterns,
a unit to Progress, Sounds to Help, the others to Learn). Learn left mid-session is remembered as
the card (`#/today/card`), but only while a card is on screen: from the summary the session is
over, and Back goes to Learn. The home-screen app has no browser Back, so this is the way back.

## Settings

A link under the heading opens Help (`docs/help.md`). Each setting is saved as soon as it is
valid, through the progress store (`changeSetting`, then `saveProgress`), and merges between
devices by its own change time.

| Setting | Values | Default |
|---|---|---|
| New sentences per day | whole number 0-50 | 10 |
| Audio speed | normal, or slow (0.75×) | normal |

Under New sentences per day: "A session takes at most 100 reviews; while more are due, new
sentences wait." Progress saved with the earlier default, 15, keeps it. An invalid entry says so
under the field and saves nothing. The audio speed is the speed of sound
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
(`resetProgress`), and forgets an unfinished session, whose cards came from the progress wiped.
It is stored with `replaceProgress`, which does not merge the old copy back in
the way a save does. Known edge: a later sync merges the other device's copy in, which brings its
progress back; reset on every device, or this one then the other.

## Content in the app

`content/bundled.ts` reads every ladder file (`content/units/*/u??-l??.json`), the unit files and
`content/patterns.json` at build time; `content/load.ts` validates them with the content format
and gives the curriculum: sentences by id, the scheduler's view of them in curriculum order (a
sentence's place comes from its id; one that stops at Listen, over 7 words or with a
recognise-only pattern, is marked), the patterns, each ladder's title and kind with its unit's title
(`content/outline.ts`), and each sentence's new words. `/audio/` serves `content/audio/` in the dev
server and is copied into the build (`vite.config.ts`).
