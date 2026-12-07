# Progress view

The Progress tab: how far along the learner is, at a glance. The code: `app/src/progress-view/`
(`stats.ts`, pure figures; `ProgressScreen.tsx`, the page). Every figure is a pure function of the
stored progress, the curriculum and the local day (the clock is injected), so nothing is stored
for it. The scheduler and the stored document are `docs/progress.md`.

## Definitions

Both come from the scheduler's own boxes (`app/src/srs/rules.ts`), so they move with it:

- **Learned**: the sentence has a schedule in box 2 or higher (`LISTEN_FROM_BOX`): it has been
  answered well enough to leave Read and is shown in Listen or beyond. A new sentence, one in
  boxes 0-1 and one that fell back to box 0 with Again is not learned.
- **Strong**: box 4 or higher (`RECALL_FROM_BOX`), the boxes shown in Recall. A sentence
  that stops at Listen (over 7 words, or recognise-only) counts as strong by its box.

## Figures

- **Sentences learned**, per unit: learned of the unit's total, with a bar. The unit comes from
  the sentence id; a unit with no sentences in the content is not listed.
- **Patterns met**: patterns used by at least one sentence the learner has started (has a
  schedule), of all patterns in `content/patterns.json`.
- **Words known**: distinct word bases (the Vabamorf lemma, lower-cased) of strong sentences.
  Proper names are left out.
- **Streak**: the one on Today (`progress/streak.ts`).
- **Minutes per week**: the last 8 rolling 7-day windows, the newest ending today, in whole
  minutes (study seconds of all devices added, then rounded). Rolling windows avoid a choice of
  week start; a day belongs to exactly one window.
- **Stories**: each unit's story ladder by its title, a link to its story page
  (`docs/today.md`) once every sentence of it is met, until then "N of M sentences met".
- **Flagged sentences**: each flagged sentence once (its latest flag), newest first, with its
  Estonian, English and note. A flag whose sentence has left the content shows without text.

The screen is the bottom navigation's Progress tab (`#/progress`). It is read only.
