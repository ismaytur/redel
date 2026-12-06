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
- **Every word shown in its parts.** Tapping a word shows its base and parts with their meanings:
  `kooli-s` = school + **in**, `lähe-n` = go + **I**. The first sentence where a pattern appears
  carries a short note saying the rule.
- **Patterns, grouped.** Every grammar pattern (the -s ending, the partitive after numbers, the
  past tense) has one explanation and the list of every sentence that uses it.
- **Spaced repetition on sentences.** One schedule per sentence. As a sentence gets stronger, its
  review moves from reading it, to hearing it before seeing it, to producing it from the English;
  a sentence with a recognise-only pattern stops at hearing.
- **Audio for every sentence.** Generated once with the University of Tartu's Estonian speech
  synthesis (TartuNLP), several voices, playable at normal or 0.75x speed.

## What is in

**Learning (daily)**
- Today: one button (`docs/today.md`). Due reviews first, then the day's new sentences (a set number), then, once
  the exam is near, one exam task. The mix follows the exam date set in Settings.
- Sentence card in three modes: Read (text + audio + parts), Listen (audio first, then text),
  Recall (English shown; say or type the Estonian; typed answers are compared letter by letter,
  missing ä/õ/ö/ü marked).
- Speak: record yourself saying a sentence, hear yourself, then the voice. Nothing is stored.
- Patterns: every pattern with its explanation and its sentences; search in Estonian and English.
- Progress: sentences learned per unit, patterns met, words known, streak, mock scores over time.
- Flag a sentence that looks wrong; the flags are kept in progress for a later fix.

**Content (to B1)**
- About 12 units following the B1 exam's topics (self and family, home, daily routine and work,
  free time, shopping and services, food, health, travel and transport, weather and nature,
  education, Estonia and society, plans and experiences), about 2,000 sentences and 2,500 words,
  with grammar sequenced from the present tense to the conditional and the impersonal.
- Every sentence passes the content check: valid format, every word in parts, every form
  recognised by Vabamorf (the Estonian morphological analyser in EstNLTK) with the label the parts
  claim, and a review by a separate content reviewer.

**Exam lab (the four parts, in the real format)**
- Reading and listening tasks in the exact B1 task types, scored on the exam's 25-point scale.
- The official Harno sample tasks and recordings, made interactive.
- Six original mock papers, listening dialogues voiced with several synthetic voices.
- Writing: the three prompt types, skeleton templates, a 35-minute timer, word count, model
  answers, a checklist of the four official criteria.
- Speaking: about 20 topic cards in the real card's shape (questions, the agreement situation, the
  phone role-play pair), model answers with audio, a timer, record and compare.
- Full mock exam: the written paper timed in exam order, a score out of 100 with the 60% pass line
  and the 45% line below which a retake waits six months.

**Running it**
- Works on a phone and at a desk, installable to the home screen, the app and played audio usable
  offline.
- Progress syncs between devices through one small storage endpoint; one user, behind a login the
  host provides.
- Every command runs through mise: `./redel <task>`.

## What is out
- Talking with an AI, AI marking of writing or speech, speech recognition. Conversation practice
  and handwriting marking happen in Claude sessions, outside the app.
- Accounts, more than one learner, sharing, leaderboards, badges beyond a streak.
- Editing content in the app. Content changes are repository changes.
- Native phone apps, push notifications, reminders.
- The citizenship (constitution) exam, and anything past B1.

## Build order
1. Foundation: the repository, tools, checks; the content format and its check; the audio pipeline.
2. The curriculum map, approved by the organiser before any content is written.
3. The learning app and the content batches, in parallel.
4. The exam lab.
5. Hosting, then a final run on phone and desk.

## Risks
- **Wrong Estonian.** Content is written by a model. The Vabamorf check catches forms that don't
  exist and wrong labels; the content reviewer catches unnatural phrasing. A grammatical but odd
  sentence can still slip through, which is why sentences can be flagged.
- **Synthetic audio.** TartuNLP voices are clear but not human. The real Harno recordings in the
  exam lab keep the ear tuned to real speech.
- **Harno materials** are official sample tasks, kept in this private repository and served only
  behind the login.
