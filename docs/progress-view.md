# Progress view

The Progress tab: how far along the learner is, at a glance. The code: `app/src/progress-view/`
(`stats.ts`, pure figures; `ProgressScreen.tsx`, the overview; `UnitScreen.tsx`, one unit). Every
figure is a pure function of the stored progress, the curriculum and the local day (the clock is
injected), so nothing is stored for it. The scheduler and the stored document are
`docs/progress.md`.

## Definitions

Both come from the scheduler's own boxes (`app/src/srs/rules.ts`), so they move with it:

- **Learned**: the sentence has a schedule in box 2 or higher (`LISTEN_FROM_BOX`): it has been
  answered well enough to leave Read and is shown in Listen or beyond. A new sentence, one in
  boxes 0-1 and one that fell back to box 0 with Again is not learned.
- **Strong**: box 4 or higher (`RECALL_FROM_BOX`), the boxes shown in Recall. A sentence
  that stops at Listen (over 7 words, or recognise-only) counts as strong by its box.

## The overview

`#/progress`, in this order:

- **Now**: "Now: Unit 1, ladder 3 of 10", the ladder of the first sentence in curriculum order not
  started, numbered among the unit's ladders. Gone once every sentence is started.
- **Finish line**: "At 15 a day you reach the end of unit 12 around 3 November 2027." The day the
  last sentence is started, studying every day at the Settings number of new sentences, counting
  what is left of today's. At 0 a day it says there is no date; with nothing left, that every
  sentence is started.
- **Streak**: the one on Today (`progress/streak.ts`).
- **Patterns met**: patterns used by at least one sentence the learner has started (has a
  schedule), of all patterns in `content/patterns.json`.
- **Words met** and **words known**: distinct word bases (the Vabamorf lemma, lower-cased) of the
  started and of the strong sentences. Proper names are left out.
- **Sentences learned**, per unit: "Unit 1 · Mina ja minu pere", learned of the unit's total with a
  bar, a link to the unit. A unit with no sentences in the content is not listed.
- **Minutes per week**: the last 8 rolling 7-day windows, the newest ending today, in whole
  minutes (study seconds of all devices added, then rounded). Rolling windows avoid a choice of
  week start; a day belongs to exactly one window.
- **Flagged sentences**: each flagged sentence once (its latest flag), newest first, with its
  Estonian, English and note. A flag whose sentence has left the content shows without text.

## A unit

`#/progress/u01`: the unit's ladders in order, numbered, with their titles and learned of total.
The story ladder also links to its story page (`docs/today.md`) once every sentence of it is met,
and until then says "Story: N of M sentences met". A story opened here goes back here. Back at
the top returns to Progress, or wherever the unit was opened from (`docs/today.md`).

The screen is the bottom navigation's Progress tab. It is read only.
