# Patterns and search

The Patterns tab: every grammar pattern with its sentences, and a search across sentences and
patterns. The code is `app/src/patterns/`; it reads the bundled content (`docs/content.md`) and the
stored progress (`docs/progress.md`) and writes nothing.

## The list

`#/patterns`, in two groups, each in curriculum order (by the ladder that introduces the pattern;
within a ladder, the order of `patterns.json`):

- **Met**: patterns with at least one started sentence (as counted on Progress), each a 44px link
  showing "*n* of *m* sentences learned".
- **Not yet**: the rest as quiet links, titles only, under the unit that introduces them.

A sentence counts under every pattern it is tagged with (`patterns` in the ladder file).
**Learned** means the sentence has reached Listen (`LISTEN_FROM_BOX`, `srs/rules.ts`): answered
well on more than one day. `learned.ts` (`isLearned`, `summarisePatterns`, `notYetByUnit`) holds
this.

The list starts with a link to Grammar at a glance (below).

## A pattern's page

`#/patterns/<id>`. The pattern's title, whether it is produced or recognised only, its rule
(`backticks` shown as code), its diagram if it names one (below), its details (below), then the
sentences that use it in curriculum order, with how many are learned. The first 20 show
(`FIRST_SENTENCES`); "Show all *n* sentences" shows the rest, and opening another pattern starts at
20 again. Each sentence is a `SentenceRow`: the Estonian with
tappable words (a word opens its parts, the card's `WordParts`, so the display is the card's own:
key forms, and each part linked to its pattern),
the English, a Play button when the sentence has audio, its notes, and a link to each pattern it
uses. An unknown id says so. Back at the top returns to where the page was opened from: the
session's card, Patterns, Grammar at a glance, another pattern (`docs/today.md`, Back).

## The pattern panel

A pattern link on a session's card (a part's meaning, or a note) does not leave the card: the
pattern opens in a panel over it (`patterns/PatternPanel.tsx`), a sheet from the bottom on a phone
and a box on a wide window. It shows the pattern's title and what its page shows above the
sentences (`PatternBody`: produced or recognised, the rule, diagram and details), then "Open the
full pattern page". **Close**, Escape or a tap outside closes it and gives the focus back to the
link; the card under it is untouched, so nothing replays and no grade is lost. While it is open the
focus stays in it and the card's keys do nothing. The full page's Back returns to the card.

## Details

A pattern's longer explanation, `details` in its entry (`docs/content.md`), drawn by `Details.tsx`
in order:

- **Paragraphs**, with `backticks` as Estonian code. A word in backticks, like a table form, never
  breaks across lines, so `-le` stays whole (`Rich.tsx`).
- **Tables**: a header row, then rows whose first cell is the row's label. A cell is English text,
  one Estonian form, or forms read together (`ei ole`). A form's endings are marked: `linna-s` shows
  `linna` and a bold `-s`. A wide table scrolls inside its box, never the page.
- **Examples**: course sentences by id, each a `SentenceRow` (tap a word for its parts, Play).

## Grammar at a glance

`#/grammar`, linked from the Patterns list and from Help ("The method"). Every pattern in teaching
order, unit by unit: each unit's heading ("Unit 1 · Mina ja minu pere"), then its patterns, each a
link with its title (and "recognise only" for R) and its one-line rule. It needs no unit loaded:
the patterns and the unit titles (the outline) are in the content index. The grouping is `glanceUnits` (`glance.ts`): by the unit of the ladder that
introduces a pattern, in the order of `summarisePatterns`. Patterns stays lit in the navigation.

## Diagrams

Hand-drawn inline SVGs in `app/src/diagrams/`, coloured by the design tokens (so they follow dark
mode), drawn on a 320-wide canvas that fits a 360px screen. `<Diagram name="…" />` draws one; its
`aria-label` says everything the picture says. No pictures on cards.

| Name          | Shows                                                        | On                          |
| ------------- | ------------------------------------------------------------ | --------------------------- |
| `place-cases` | `-sse, -s, -st` through a box; `-le, -l, -lt` on a surface   | `case-where`, `case-motion` |
| `clock`       | `pool kolm` (2:30) and `veerand kolm` (2:15) on clock faces  | `clock`                     |

A pattern names its diagram in `docs/curriculum.md` (section 4), which `./redel
content:curriculum` writes to `patterns.json`. A new diagram is added to `DIAGRAMS`
(`app/src/content/schema.ts`), drawn, and the JSON Schema rewritten (`./redel content:schema`);
the types refuse a name with no drawing and the content check a name not in the list.

## Search

The box on the list page filters as you type; Escape clears it and `/` focuses it on a desktop
keyboard. Results are the matching patterns, then the matching sentences (the first 50, with the
total), each a `SentenceRow`.

`search.ts` is pure and tested:

- Text and query are **folded**: lowercase, accents removed (ä, õ, ö, ü, š, ž become plain
  letters), punctuation read as spaces. So `käin` and `kain` find the same sentences, and either
  typing finds either spelling.
- A sentence is searched by its Estonian, its English and the base form of each word (`elama`
  finds `elan`); a pattern by its title, explanation and id.
- Every word of the query must match. A word scores 3 for a whole-word match, 2 at the start of a
  word, 1 inside a word; results are ordered by total score, then curriculum order.
- `buildIndex` folds everything once per curriculum; a search is then a scan of the folded words
  (about a millisecond for 2,000 sentences; a test holds it under 25 ms).

## Navigation

`screens.ts` reads `#/patterns/<id>` with `patternIdFromHash`, and `#/grammar` as its own screen;
`App` keeps the hash and scrolls to the top when it changes. The card's pattern links point at
`#/patterns/<id>`; in a session they open the panel instead.
