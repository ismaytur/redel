# Intro and Help

How the app explains itself: a first-run intro, a Help page, and a line under the grade buttons.
The code: `app/src/help/` (the intro, Help, their drawings) and `app/src/card/SentenceCard.tsx`
(the grade line).

## The intro

Shown once on a device, over whatever screen opened, with no bottom navigation. Finishing or
skipping it sets `redel.intro-seen` in localStorage, so it is not shown again on that device (the
iPhone Home Screen app has its own storage, so it shows the intro once there too). Help's "Show
the intro again" opens it; closing it returns to Help.

| Screen | Says |
|---|---|
| Add Redel to your Home Screen first | Only on an iPhone or iPad browser outside the Home Screen app: Share, then Add to Home Screen; the Home Screen app keeps its own progress, and progress already made here moves with Export and Import. One button, **Not now**, goes on. |
| Estonian from zero to B1, a sentence at a time | What Redel is; a ladder, one new thing per sentence, with a drawing of a ladder of four sentences |
| Tap any word to see its parts | `koolis` = `kooli` (school) + `-s` (in); patterns have a note the first time; Help has a Sounds page for `õ ä ö ü` and long sounds |
| Your day: one button | Reviews first, then the day's new sentences (the learner's setting), about how long that takes at first, the same estimate Today shows with no history, one minute at least (`dayMinutes`); what the grades do, and to be honest; that Help explains how sentences come back (named, not linked, like the Sounds page) |
| Read, then Listen, then Recall | A drawing of the three modes and when each comes (Listen from about day 4, Recall from about week 4, answering Good every time); where Help is |

Each screen counts "2 of 4", with **Next** (the last says **Start learning**), **Back** and
**Skip**. On a desk, → and ← move and Esc skips. Each new screen's heading takes focus, so a
screen reader starts there.

The Home Screen step follows the install offer (`docs/offline.md`): it is shown where the offer is
the iOS steps, which is every iOS browser outside the Home Screen app (all of them can Add to Home
Screen). It is read once, as the intro opens. The quieter offer on Today stays as it was.

## Help

`#/help`, linked from the Today header ("Help", beside "Settings") and from Settings ("Help: how
Redel works"). Like Settings, it is not in the bottom navigation, and Learn stays the current tab.
Back at the top returns to where it was opened from, Learn or Settings (`docs/today.md`).

It opens with its contents, then "Show the intro again", then the sections:

- **The method**: ladders (with the ladder drawing), parts, patterns (with a link to Grammar at a
  glance), the schedule, and the three modes (with the modes drawing).
- **Sounds of Estonian**: a link to the Sounds page.
- **What the grades mean**, per mode, and what Again, Good and Easy do; Undo after a grade, and
  Continue for a session left for another screen.
- **How sentences come back** (`#/help/schedule`): Again returns in the session, Good later, Easy
  much later; the gaps with Good each time (read from `INTERVAL_DAYS`); a sentence never stops
  coming, and forgetting it brings it back sooner; Read, then Listen (about day 4), then Recall
  (about day 27), with the ones that stay in Listen (`docs/progress.md`).
- **Keyboard shortcuts**: the card's keys (`docs/card.md`), Undo's (u, Ctrl/Cmd+Z) and the
  intro's. Shown on touch screens
  too, unlike the card's key hints.
- **Backup and moving devices**: progress stays in the browser; Export, Import (merges), the
  14-day reminder, and the iPhone Home Screen app's separate progress (`docs/progress.md`).
- **Offline**: the whole course is saved on the device; updates apply by themselves
  (`docs/offline.md`).
- **Flagging a sentence**: what a flag does (kept with progress and backups for a later fix; the
  schedule is not changed).
- **Exam practice**: not in the app yet; the Harno sample tasks and Claude sessions for now.

**Adding a topic** is one more entry in `HELP_SECTIONS` (`app/src/help/HelpScreen.tsx`): an id,
a title and its body. `#/help/<id>` opens Help scrolled to that section, so another screen can
link to it; tapping a topic in the contents scrolls to it every time, even when the hash already
names it.

## The Sounds page

`#/help/sounds` (`app/src/help/SoundsPage.tsx`), linked from Help, from the "Reading aloud"
pattern page, and named on the intro's parts screen (no link there: the intro has no way out but
through). õ, ä, ö, ü, then length: long vowels, long consonants, the stops (`g b d`, `k p t`,
`kk pp tt`, where spelling shows all three lengths), and long against overlong where the spelling
is the same. Each word has its English and a play button.

The words are `content/sounds.json`: groups (title, a plain-English `intro`), pairs (`id`
`snd-01`, the `voice`) of two or three words (`et`, `en`, `base`, and a `phrase` with its English
where only the words around show the length; the phrases are examples, without parts). The check
refuses a word Vabamorf doesn't read with that base, a phrase without its word or with an unknown
one, a pair that says the same text twice, and a missing sound (`docs/audio.md`). The data is
bundled with the app and its audio is in the offline download.

## The drawings

`app/src/help/pictures.tsx`: inline SVGs with an `aria-label` that says what they show. Their
lines, boxes and text take their colours from the design tokens in `help.css` (`--text`,
`--muted`, `--accent`, `--surface`), so they follow dark mode.

## The grade line

Under the grade buttons, one line for the mode, which the grade group names with
`aria-describedby`:

| Mode | Line |
|---|---|
| Read | Again: didn't follow it · Good: understood it with the help · Easy: knew it already |
| Listen | Good: understood it before seeing the text |
| Recall | Good: said or wrote it right |

Listen's prompt, before the text shows: "Listen and try to understand it. Then show the text."
