# Scheduling and stored progress

How the app decides what to show each day, and how the learner's progress is kept, merged and
moved. The code: `app/src/srs/` (the scheduler, pure) and `app/src/progress/` (the stored
document, its merge and the store).

## Scheduling

Each sentence has one schedule: **box**, **due** date, **last reviewed** instant, **lapses**, and the day it was
**introduced** (first answered; progress saved before this was kept has none). A
sentence with no schedule is new. The scheduler is a Leitner box system, written by hand: the
agreed model is boxes and three grades, and a library such as ts-fsrs schedules by stability and
difficulty instead, which would bring more than the app uses.

**Grades.** After a card the learner answers Again, Good or Easy.

| Answer | New box | Due |
|---|---|---|
| Good | one box up | after the new box's interval |
| Easy | two boxes up | after the new box's interval |
| Again, on a Read or Listen card | box 0 | the same day; comes back in this session |
| Again, on a Recall card | box 2, the first Listen box | the same day; comes back in this session |

A new sentence starts from box 0, so Good puts it in box 1 and Easy in box 2. Boxes stop at the
top box. Again on a sentence in box 1 or higher counts one lapse. A missed Recall goes back to
Listen, not to the start: a mis-said word does not undo the climb.

**Intervals** (days, by box), all in `app/src/srs/rules.ts`:

| Box | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|---|
| Days | 0 | 1 | 3 | 7 | 16 | 35 | 75 | 150 |

**Mode follows strength.** Boxes 0-1 are shown in **Read** (text, audio, parts), boxes 2-3 in
**Listen** (audio first), box 4 and up in **Recall** (English shown, produce the Estonian). Recall is
only for sentences of up to 7 words (as split into `words`) with no recognise-only (R) pattern
(`docs/curriculum.md`, section 4). The others stop at Listen: from box 2 up they climb boxes
there, and a stored schedule in a Recall box keeps its box and due date. Answering Good every
time, a sentence is first shown in Listen on day 4 and in Recall on day 27.

**Days are local dates.** A day ends at the learner's midnight. Due dates are calendar dates
(`YYYY-MM-DD`), counted from the local day of the review, so daylight-saving changes and late
evenings never shift them.

**Today's cards**, in order:
1. Due reviews (due today or earlier), the most overdue first; equally due ones in curriculum
   order. A session takes at most 100 (`REVIEW_CAP`); the rest wait for the next session. Reviews
   are capped so a missed week never shows several hundred at once.
2. New sentences in curriculum order (unit, ladder, position in the ladder), up to the day's limit
   (Settings, 10 by default, 0-50; Today suggests 15 once the learner reaches unit 4). New
   sentences already started today on any device count against it. While more than 100 reviews
   are due, no new sentences come. **Learn 5 more** adds the next 5 past the limit (`moreNew`).

**In a session**, Again puts the sentence back three cards later (or last, if fewer remain),
shown in Read, or in Listen after a missed Recall; Good and Easy take it out of the session. The
exam task that joins Today near the exam date belongs to the exam lab.

## Stored progress

One JSON document, checked with Zod whenever it is read (from the browser, an imported file or
the sync endpoint):

```text
format     "redel-progress"
version    1
schedules  { sentence id: { box, due, lastReviewed, lapses, introduced? } }
log        { local date: { device id: { reviews, new, seconds } } }
settings   { newPerDay, examDate, audioSpeed }, each { value, at }
flags      [ { sentenceId, at, note } ]
mocks      [ { id, at, paper, scores: { reading?, listening?, writing?, speaking? } } ]
```

- **log**: what each device did each day: reviews, new sentences started, and study time in
  seconds (shown as minutes; seconds keep short cards from rounding away). A day's totals add the
  devices up.
- **settings**: each setting carries the instant it was last changed. Defaults carry the epoch.
- **device id**: a random id made once per browser and kept apart from the document (key
  `redel.device`). It names the device's counters in the log and is not personal data.
- Instants are UTC ISO strings in exactly one form, with milliseconds and `Z`
  (`2027-03-01T08:00:00.000Z`), so comparing them as text compares them in time; any other form is
  refused. Dates are local `YYYY-MM-DD`.

**Versions and migrations.** The document carries its version. On load, an older document is
upgraded one version at a time by `MIGRATIONS` in `app/src/progress/migrate.ts`, then validated.
A change to the format bumps `PROGRESS_VERSION` and adds the step from the previous version; steps
are never edited. A document from a newer version is refused, not cut down to fit.

**In the browser** the document lives in localStorage under `redel.progress` and is saved after
each change. Saving checks the document first: one that would not load back (a setting out of
range, an empty id) is refused with an error and the stored copy stays the last good one. Saving
merges with the stored copy before writing, so two tabs on one device keep each other's answers;
the app carries on with what was saved. A stored copy that cannot be read (damaged, or written by
a newer version) is copied once to `redel.progress.unreadable.<instant>` and replaced by empty
progress, and the app says so; nothing is overwritten unread.

An unfinished session is kept beside it under `redel.session` (`today/stored-session.ts`, checked
with Zod): the day it began, the cards left, the session's counts and whether the card on screen
shows its answer; nothing typed or recorded. One from another day, or that cannot be read, is
ignored (`docs/today.md`). Undo after a grade puts the sentence's schedule and the device's counts
for the day back as they were (`today/undo.ts`) and stores that without the merge, which would keep
the grade (`restore` in `useProgress.ts`).

## Merging two copies

The phone and the desk each keep a copy. Merging two copies gives one that holds everything
either knows:

- **schedules**: per sentence, the later review wins (equal instants fall back to box, due,
  lapses, so the choice is fixed);
- **log**: per day and device, the larger of each counter; counters only grow, so the larger is
  the newer, and two devices' work on the same day is kept side by side;
- **settings**: each setting takes its later change;
- **flags**: joined, each once; **mocks**: joined, one per id.

The merge is commutative, idempotent and associative (held by property tests), so copies can be
merged in any order and any number of times and end the same.

Known edges: two tabs on one device share a device id, so on a day both are used their counters
merge by the larger, and one tab's reviews and time can be undercounted (schedules are kept
right). An answer stamped by a clock that has moved back loses to a later stored one.

**Sync.** The hosting provides a `SyncRemote` (`app/src/progress/sync.ts`): `pull` returns the
stored document or null, `push` stores one. `syncWith` pulls, merges the remote copy into the
local one and pushes the merge; the app then saves it (saving merges it into what is stored). A
remote copy that cannot be read, or a merge that would not load back, is never pushed: sync stops
with an error.

**Export and import.** Export writes the document as a JSON file, `redel-progress-YYYY-MM-DD.json`
(the local date). The file also records that day (`madeOn`); it is about the file, not part of
progress, so an import neither merges nor stores it, and a file without it imports the same. On
iPhone and iPad it opens the share sheet (Save to Files); elsewhere it downloads. Import reads one
(migrating it if old) and merges it into the current progress (`importProgress`), so an import
never loses anything. Both are in Settings (`docs/today.md`); to move progress between phone and
desk, export on one (for example to iCloud Drive) and import the file on the other.

**Backup reminder** (`app/src/backup/`). When there is something to lose (a schedule or a flag)
and 14 days have passed since the last export or dismissal, or with neither since the first day
studied, Today shows "Back up your progress." with Export and Not now. An export from the reminder
or from Settings counts; an import does not. Closing the share sheet
without saving does not count as an export. The two dates are kept on the device
(`redel.backup` in localStorage), not in the progress document.
