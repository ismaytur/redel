# Redel: what it is and what it is not

Redel ("ladder") is a personal web app that takes one learner from zero Estonian to passing the
state B1 exam (`docs/exam.md`). It is built once, then used daily without changes. Every word of
content to B1 ships inside it.

## The method

- **Sentence ladders.** Learning happens through sentences, never word lists. Each ladder is a run
  of 15-25 sentences, each bringing one new thing: a word, ending, person or tense (i+1). A ladder
  that introduces a grammar pattern is a chain: every sentence changes one thing from the one
  before. A topic ladder may be a themed set (room by room, person by person). The last ladder of each unit is a story ladder: its sentences make one
  connected text, each still bringing at most one new word or form.
- **Every word shown in its parts.** Tapping a word shows its key forms (`keel, keele, keelt`; `rääkima,
  rääkida, räägin`) and its parts with their meanings, each linked to its pattern:
  `kooli-s` = school + **in**, `lähe-n` = go + **I**. The first sentence where a pattern appears
  carries a short note saying the rule.
- **Patterns, grouped.** Every grammar pattern (the -s ending, the partitive after numbers, the
  past tense) has one explanation and the list of every sentence that uses it.
- **Spaced repetition on sentences.** One schedule per sentence. As a sentence gets stronger, its
  review moves from reading it, to hearing it before seeing it, to producing it from the English;
  a sentence of more than 7 words, or with a recognise-only pattern, stops at hearing.
- **Audio for every sentence.** Generated once with the University of Tartu's Estonian speech
  synthesis (TartuNLP), several voices, playable at normal or 0.75x speed.

## What is in

**Learning (daily)**
- Today: one button (`docs/today.md`). Due reviews first, at most 100 a session, then the day's
  new sentences (10 a day to start, held back while more than 100 reviews are due), with about how
  long it takes.
- A first-run intro and a Help page explain the method, the grades and the keys (`docs/help.md`).
- Sentence card in three modes: Read (text + audio + parts), Listen (audio first, then text),
  Recall (English shown; say or type the Estonian; typed answers are compared letter by letter,
  missing ä/õ/ö/ü marked).
- Speak: record yourself saying a sentence, hear yourself, then the voice. Nothing is stored.
- Patterns: every pattern with its explanation and its sentences; search in Estonian and English.
- Each card names its unit and ladder and marks what is new in a sentence. Each story ladder,
  once its sentences are met, can be read and heard as one text (ungraded).
- Progress: where you are and when the course ends at your pace, sentences learned per unit and
  ladder, patterns met, words met and known, streak.
- Flag a sentence that looks wrong; the flags are kept in progress for a later fix.

**Content (to B1)**
- About 12 units following the B1 exam's topics (self and family, home, daily routine and work,
  free time, shopping and services, food, health, travel and transport, weather and nature,
  education, Estonia and society, plans and experiences), about 2,000 sentences and 2,500 words,
  with grammar sequenced from the present tense to the conditional and the impersonal.
- Every sentence passes the content check: valid format, every word in parts, every form
  recognised by Vabamorf (the Estonian morphological analyser in EstNLTK) with the label the parts
  claim, and a review by a separate content reviewer.

**Running it**
- Works on a phone and at a desk, installable to the home screen. One visit downloads the whole
  course, content and audio (about 50 MB), so all of it works offline. New versions apply by
  themselves on opening, never during a session (`docs/offline.md`).
- A static site on Cloudflare Pages: no backend, no login. Anyone with the link can use it; each
  browser keeps its own progress and settings. Export saves progress to a dated file (for example
  in iCloud Drive) and Import merges such a file from another device, both in Settings; Today
  reminds after 14 days without an export (`docs/progress.md`).
- Every command runs through mise: `./redel <task>`.

## What is out
- Talking with an AI, AI marking of writing or speech, speech recognition. Conversation practice
  and handwriting marking happen in Claude sessions, outside the app.
- Accounts, logins, sharing between learners, leaderboards, badges beyond a streak.
- Syncing progress between devices, for now. If wanted later: a sync code shown on one device and
  typed on another, backed by one small free storage endpoint. (iCloud sync for a website needs a
  native CloudKit app and a paid Apple developer account.)
- Editing content in the app. Content changes are repository changes.
- Native phone apps, push notifications, reminders.
- The citizenship (constitution) exam, and anything past B1.
- **The exam lab, for now:** exam-format reading and listening tasks, the Harno sample made
  interactive, mock papers, the writing and speaking labs, the full mock exam. Kept on the board
  (epic "Exam lab") for later, so the bottom navigation has no Exam tab. Until then, exam
  practice uses the Harno sample in `exam-materials/harno/` and Claude sessions.

## Build order
1. Foundation: the repository, tools, checks; the content format and its check; the audio pipeline.
2. The curriculum map, approved by the organiser before any content is written.
3. The learning app and the content batches, in parallel.
4. Hosting, then a final run on phone and desk.

## Risks
- **Wrong Estonian.** Content is written by a model. The Vabamorf check catches forms that don't
  exist and wrong labels; the content reviewer catches unnatural phrasing. A grammatical but odd
  sentence can still slip through, which is why sentences can be flagged.
- **Synthetic audio.** TartuNLP voices are clear but not human. The real Harno recordings in
  `exam-materials/harno/` keep the ear tuned to real speech.
- **Harno materials** are official sample tasks, kept only on the organiser's machine (gitignored),
  never committed or served publicly.
