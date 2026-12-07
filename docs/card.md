# The sentence card

The card the learner spends most time on: one sentence in one of three modes. The code is
`app/src/card/`; the Today screen hosts it (`docs/today.md`). The card knows nothing of the scheduler's choices: it
is given a sentence and a mode, and reports an answer.

## Using it

```tsx
<SentenceCard
  sentence={sentence}        // content/schema.ts's Sentence
  mode={card.mode}           // "read" | "listen" | "recall", from the scheduler
  heading={<CardHeading />}  // optional: shown at the top (Today: unit and ladder)
  marked={[0, 2]}            // optional: words to mark as new, by index
  schedule={schedules[id]}   // for the intervals on the buttons; undefined for a new sentence
  patterns={patternsById}    // optional: titles for the pattern links
  forms={formsByBase}        // optional: key forms by base (content/forms.json)
  onPattern={(id) => ...}    // optional: open a pattern in place instead of following its link
  paused={panelOpen}         // optional: something is open over the card, its keys do nothing
  quiet                      // optional: open without playing the sound (a resumed card)
  revealed={wasRevealed}     // optional: open with the answer or text already showing
  onReveal={() => ...}       // optional: told when the answer or text shows
  onGrade={(grade) => ...}   // "again" | "good" | "easy"
  onFlag={(note) => ...}     // the learner flagged the sentence; the note may be empty
/>
```

- Give each card a `key` of its own (sentence and mode); the card also keys itself, so a new
  sentence or mode always starts fresh (nothing open, nothing typed).
- **The card never changes the mode.** The scheduler holds which sentences stop at Listen
  (over 7 words, or with a recognise-only pattern; `docs/progress.md`); the card shows what it is
  given.
- `recorder` (default: the browser's microphone) is the same kind of interface for Speak.
- `onGrade` and `onFlag` are the only outputs. Saving progress (`recordAnswer`, `flagSentence`)
  and moving to the next card are the host's.
- `audioUrl` (default: `/audio/<file>`, from the sentence's `audio`) and `player` (default: the
  browser's audio element) are interfaces (`audio.ts`), so the host can say where the files are
  and tests can listen without a speaker. `speed` (1 or 0.75) is the speed of sound that plays by
  itself; it takes the stored `audioSpeed` setting.
- `patternHref` says where a pattern's page is; the default is `#/patterns/<id>`. With
  `onPattern`, a pattern link (a part's or a note's) calls it instead of being followed: Today opens
  the pattern in a panel over the card, so the card stays as it is (`docs/today.md`). `paused`
  turns the card's keys off meanwhile.
- `quiet` and `revealed` let the host bring a card back as it was left: no sound on opening
  (Replay is there), and the text or answer showing. `onReveal` tells the host when it shows, so it
  can keep that. A Recall card brought back shows its answer without the comparison or the
  recording, which are not kept.
- The card (`article`) can take the focus (`tabindex="-1"`), so the host can move the focus to a
  new card.
- `heading` is what the host puts above the card. Today puts the unit and ladder there,
  "Unit 6 · Toit · Restoranis", and on a new ladder's first new sentence the ladder's title as a
  small heading under "New ladder" (`docs/today.md`).
- `marked` are the words new in the course (`docs/today.md` says which). Each is tinted and
  underlined with a solid line (other words have a dotted one), and named "<word>, new" to a
  screen reader; the hint under the sentence adds "New is marked." Today passes them for a new
  sentence only, never for a review.

## The three modes

| | Before the answer | After |
|---|---|---|
| **Read** | The Estonian large, the English below, the sound plays once, the grade buttons | (nothing to reveal) |
| **Listen** | The sound plays; Replay and 0.75×; the text is hidden, with "Listen and try to understand it. Then show the text." | Show text: Estonian, English, parts, grade buttons |
| **Recall** | The English; a field to type the Estonian, or say it aloud and Show answer (Enter on the empty field); Hold to speak | The Estonian, the letter-by-letter comparison, your recording if you made one, then the sound (once), grade buttons |

- **Tapping a word** opens its parts under the sentence: its key forms ("Key forms: kool, kooli,
  kooli"; a verb's "käima, käia, käin"; a word's own where its base has two senses, `koorega`:
  "koor, koore, koort"), or the base (`kool`) for a word that has none (an
  adverb, a pronoun, a name: `docs/content.md`); each part with its meaning (`kooli = school`,
  `-s = in (inessive)`), a part's note (irregular), and whether the word is a name or sits in a
  fixed phrase. Tapping again closes it. Words are real buttons (44px).
- **Each labelled part links to its pattern**: the meaning (`in (inessive)`) is a link, 44px
  tall, to the pattern page that explains the part, named "in (inessive), pattern: In, at" to a
  screen reader. The pattern goes by the part's case first, then its mood or tense, then number
  and person; of the patterns that explain that label, the one the sentence is tagged with, else
  the most general (`-t` partitive: The partitive object; in a sentence tagged with Partitive
  after numbers, that page). A case with the plural goes to Partitive plural or Plural cases
  first. A word in a fixed phrase links only to a pattern its sentence is tagged with, since the
  phrase may come before its grammar is taught (`tere hommiku-st`). A stem with no label has no
  link. The table is `partPattern.ts`.
- **A pattern's first sentence** carries its note under the sentence, with a link to the pattern.
  The link says "New pattern" on the sentence's first day and "Pattern" after. Other notes show
  as they are.
- **Read's sound** plays once when the card opens, unless "Play sound by itself" is off. The
  choice is kept on the device (`redel.autoplay` in localStorage, checked with Zod), because the
  phone may be on silent while the desk is not. Listen always plays; Recall plays after the answer
  shows, unless off. A browser that holds the sound back, or a file that won't play, is said so on
  the card, and Replay tries again.
- **Speak** (see below) sits with the sound buttons; before a Recall answer it is there alone.
- **With no audio file** for the sentence the card says "There is no sound for this sentence
  yet." and works without it: Replay is off, and Listen shows the text at once, since there is
  nothing to listen to.
- **Grade buttons** show the interval each grade would give, read from the scheduler (`grade()`):
  for a new sentence Again today, Good 1 day, Easy 3 days. After a Recall check the likely grade
  is outlined: Good for an exact match, another right wording, or one that only lacks ä, õ, ö, ü marks (the slip is named; a phone keyboard may not have them), Again otherwise. The learner may choose any.
- **Under the grade buttons**, one line says what the grades mean in this mode (Read: "Again:
  didn't follow it · Good: understood it with the help · Easy: knew it already"; Listen: "Good:
  understood it before seeing the text"; Recall: "Good: said or wrote it right"), so a misread
  Good does not move sentences on too fast (`docs/help.md`).
- **Flag**: "Flag this sentence" opens a note field; "Send flag" calls `onFlag`. It is always
  available, in every mode and before the answer.

## Speak: record and compare

Hold **Hold to speak** (touch or mouse) or the `s` key, say the sentence, and let go: the card
plays your recording, then the voice (at the `audioSpeed` setting). **Hear again** repeats both.
It is on every card. With no audio file you hear only yourself.

**Recall, before the answer**, letting go plays nothing (the voice would give the answer away):
the card says "Recorded. Show the answer to hear it." Showing the answer then plays your recording
and the voice, even with "Play sound by itself" off. Without a recording only the voice plays,
unless that is off. Showing the answer while still holding ends the take and plays it. The `s` key
works when the text field does not have focus.

- **Nothing is saved or uploaded.** The recording is a Blob in memory behind one object URL, which
  is revoked on the next take and when the card closes. The microphone is opened on press and
  released on every stop, cancel and card change.
- **Format:** the browser picks it (iOS Safari records MP4/AAC, newer ones can do WebM) and plays
  its own. Recording needs https or localhost.
- **Messages:** a blocked microphone, a missing one, a browser that can't record, and a press let
  go before the microphone opened (also what happens while the browser asks for permission the
  first time) each say so on the card.
- Pressing stops any sound playing, so it is not recorded. Letting go anywhere, or leaving the
  window, ends the take. On a phone that holds back the playback, Hear again plays it.

The code: `speak.ts` (the take's states, pure), `useSpeak.ts` (microphone and playback),
`recorder.ts` (the browser's `MediaRecorder`; the card takes a `recorder` prop so tests use a
fake), `SpeakControls.tsx`.

## Comparing a typed answer (`compare.ts`)

Both texts are lowercased, stripped of everything that is not a letter, digit or space, and
spaces are collapsed. So case, full stops, commas and extra spaces never count. What is left is
aligned letter by letter with the fewest single-letter edits (a wrong letter is one edit, not a
gap and an extra; with a doubled letter the edit lands on the later one). The result:

- `status`: `exact`; `also` (another right wording, below); `diacritics` (the only differences
  are an ä, õ, ö or ü typed as its plain letter a, o, o, u); or `different`;
- two lines of letters, the answer's (each `ok`, `wrong` or `missing`) and the typed text's (each
  `ok`, `wrong` or `extra`), shown in the card with a style besides colour (wrong underlined,
  missing boxed, extra struck through; a missing or extra space shows as ␣);
- `slips`: each ä, õ, ö or ü of the answer that is wrong or missing, named with its word:
  `Missing ä (a with two dots) in "käin"`, or, when another letter stands there, `Expected õ (o
  with a tilde) in "kõik", you typed ö`. Dots typed where the answer has none are an ordinary
  wrong letter.

**Also correct.** Before saying "Not quite", the typed words are held against the sentence and
each of its `alt` wordings (`docs/content.md`): the same words, in any order within each clause,
where a short and a long pronoun count as the same (ma/mina, sa/sina, ta/tema, me/meie, te/teie,
nad/nemad, mu/minu, su/sinu). Clauses end at `. ! ? ,` in the course wording (not at an ordinal's
full stop, `21. detsembril`, or a decimal comma, `1,4`), so words cannot move across a comma or
between the sentences of one card. Then the card says "Also correct.", shows the course's wording
instead of the letters, and outlines Good.

Marks left out are forgiven in the sentence reworded this way too: it is `diacritics`, the slips
are named, and the "Answer" line is what was typed with the marks put back. An `alt` needs its
letters right.

## Keys (desktop)

| Key | Does |
|---|---|
| space | Shows the text or the answer (Listen, Recall, when not typing); once the card is open to grade, Good, or after a Recall check the outlined grade |
| Enter | In Recall, on the field: checks the typed answer, or shows the answer when the field is empty |
| 1, 2, 3 | Again, Good, Easy (once the card is open to grade) |
| r | Replay (in Recall, after the answer shows) |
| s (hold) | Record; let go to hear yourself, then the voice (in Recall before the answer, heard when it shows) |

Keys belong to a text field while the learner types in it (the Recall answer, the flag note); a
checkbox is not a text field, so 1/2/3 and r work with it focused. Space belongs to a focused
grade button, the sound checkbox or the flag form. Keys with ctrl, cmd or alt are left to
the browser. On a touch screen the key hints are hidden. Recall opens with the field focused.
