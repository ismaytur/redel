# Content: the format, the labels, the check

All content is data in `content/`, written by hand (by content sessions), checked by
`./redel content:check`. Nothing ships that fails it. The format is defined once, in Zod
(`app/src/content/schema.ts`); the app loads content with it and the check validates against the
JSON Schema generated from it (`tools/content_check/content.schema.json`, `./redel content:schema`,
kept in step by a test).

## Layout

```
content/
  patterns.json            every grammar pattern (written from the curriculum)
  units/u01/unit.json      the unit's plan (written from the curriculum)
  units/u01/u01-l01.json   one ladder: its sentences
  sounds.json              the Sounds page's words (docs/help.md)
  audio/                   one file per sentence (written by the audio generator, docs/audio.md)
```

`patterns.json` and the `unit.json` files are the curriculum's checkable parts. They are written
from `docs/curriculum.md` by `./redel content:curriculum` and the check refuses them if they drift
from it: change the curriculum, then run that task. Don't edit them by hand, except a pattern's
`details`, which is written by hand in `patterns.json` and kept when the task rewrites the file.

Ids are fixed once written: unit `u01`, ladder `u01-l01`, sentence `u01-l01-s01`. A sentence keeps
its id when sentences around it change; a new sentence takes an unused number.

## The files

**`patterns.json`**: `{ "patterns": [...] }`, each pattern:

| Field         | What                                                        |
| ------------- | ----------------------------------------------------------- |
| `id`          | Fixed id from the curriculum, `case-where`                  |
| `title`       | `In, at`                                                    |
| `explanation` | The rule, once, in plain English (Markdown backticks allowed) |
| `kind`        | `P` produced (can be asked in Recall) or `R` recognised only |
| `ladder`      | The ladder that introduces it                               |
| `diagram`     | Optional: `place-cases` or `clock` (`docs/patterns.md`)      |
| `details`     | Optional, by hand: the longer explanation (below)            |

**A pattern's `details`** is a list of blocks, shown in order under the rule on its page:

```json
[
  { "text": "Put `-s` (in) or `-l` (on, at) on the genitive stem: `linna-s`." },
  {
    "table": {
      "caption": "Where?",
      "head": ["", "where?"],
      "rows": [
        ["in town", { "et": "linna-s", "base": "linn", "label": ["in"] }],
        ["not", [{ "et": "ei", "base": "ei", "label": ["neg"] }, { "et": "ole", "base": "olema", "label": ["neg"] }]]
      ]
    }
  },
  { "examples": ["u01-l03-s02", "u01-l03-s06"] }
]
```

- `text`: a paragraph; Estonian in `backticks`.
- `table`: an optional `caption`, a `head` row and `rows`, each as long as the head; the first cell
  of a row is its label. A cell is English text (Estonian in backticks), one **form**, or a list of
  two or more forms read together. A form is `et` (a hyphen before each ending: `linna-s`,
  `ela-si-n`; shown whole when it has none), `base` (its Vabamorf lemma), `label` (as a part's
  labels, below; all of the form's grammar on the one form) and `name: true` for a proper name.
- `examples`: sentence ids of the course, from the pattern's unit or before, tagged with the
  pattern.

Write details plainly, at the level of the pattern's unit: words from that unit or earlier, the
course's own sentences as examples, a table where forms line up (endings, key forms, cases).

**`unit.json`**: `id`, `title` (Estonian), `english`, `wordTarget` (new words), `length` (`min`
and `max` words per sentence), `phrases` (the unit's fixed phrases), `anchors` (`field` and
`words`, as the curriculum lists them), `ladders` (each `id`, `title`, `kind` `step` or `story`,
`sentences` target).

**A ladder file**: `{ "id": "u01-l01", "sentences": [...] }`. A sentence:

```json
{
  "id": "u01-l01-s03",
  "et": "Ma elan Tallinnas.",
  "en": "I live in Tallinn.",
  "words": [
    { "text": "Ma", "base": "mina", "parts": [{ "text": "Ma", "meaning": "I" }] },
    {
      "text": "elan",
      "base": "elama",
      "parts": [
        { "text": "ela", "meaning": "live" },
        { "text": "n", "meaning": "I", "label": ["1sg"] }
      ]
    },
    {
      "text": "Tallinnas",
      "base": "Tallinn",
      "name": true,
      "parts": [
        { "text": "Tallinna", "meaning": "Tallinn" },
        { "text": "s", "meaning": "in", "label": ["in"] }
      ]
    }
  ],
  "patterns": ["present", "case-where"],
  "notes": [{ "pattern": "case-where", "text": "-s = in, on the genitive stem: Tallinna-s." }],
  "audio": "u01-l01-s03.mp3"
}
```

- `words`: every word of `et`, in order; punctuation and spaces between them are left out.
- A word: `text` as written, `base` (its Vabamorf lemma), `parts`, and optionally `name: true`
  (a proper name: not a word of the vocabulary), `phrase` (the fixed phrase it belongs to,
  spelled as the unit lists it) and `note`.
- A part: `text`, `meaning` in plain English (`in`, `I`, `school`), optionally `label` (the
  grammar it carries, below) and `note` (`irregular`). Joined, the parts spell the word exactly.
  An irregular form is one part with a note: `koju` = `to home`, label `ill`, note `irregular`.
- `alt` (optional): other real wordings of the same English, which Recall accepts:
  `["Minu nimi on Mari."]`. Word order and short or long pronouns are accepted without it
  (`docs/card.md`). No parts and no audio.
- `patterns`: every pattern the sentence uses (an empty list if none). A sentence that uses any R
  pattern is never asked in Recall, nor is one of more than 7 words.
- `notes`: a note with `pattern` introduces that pattern; it sits on the pattern's first sentence
  only. A note without `pattern` is free (a second meaning, say).
- `audio`: the file's name in `content/audio/`, written by the audio generator.

## Labels

A part's `label` says what grammar the part carries. The check reads each word with Vabamorf and
holds the labels to its readings: the labels must fit one reading whose lemma is the `base`, and
every marked label of that reading must be on some part. The plain singular, nominative and
present (`sg`, `nom`, `pres`) are unmarked: they may be left out. So `maja` needs no label,
`kooli-s` needs `in` on `-s`, `toa-d` needs `pl`, `ela-b` needs `3sg`.

The labels also sit where Vabamorf cuts the word. Vabamorf gives each reading an ending (`koolis`
→ `s`, `koolides` → `des`, `olen` → `n`, `korrake` → `ke`; none for `koju`, `on`, `kooli`):

- With an ending, the parts from the first labelled part to the end spell exactly the ending, and
  no part before them carries a label: `kooli` + `s`[in], `kooli` + `de`[pl] + `s`[in]. Not
  `kooli`[in] + `s`, not `koo` + `lis`[in], not `koolis`[in] in one part.
- With no ending, the word is one part carrying the label: `kooli`[part] (school, as object),
  `on`[3sg]. Where the form is irregular (`koju`, `on`), the part has a note saying so.
- One part with a note (an irregular form: `läksin`, `mind`, `midagi`) may carry any label: the
  note says it isn't cut.
- The `-gi`/`-ki` clitic is its own last part, labelled `gi`: `on` + `gi`.
- `comp` and `super` are derivation, not endings: `odava` + `m`[comp] + `s`[in] is right.

| Label | Means | Vabamorf form code |
| --- | --- | --- |
| `sg`, `pl` | singular, plural | `sg …`, `pl …` |
| `nom` `gen` `part` | nominative, genitive, partitive | `n` `g` `p` |
| `ill` | into (also the short form, `koju`) | `ill`, `adt` |
| `in` `el` | in, out of | `in` `el` |
| `all` `ad` `abl` | onto/to, on/at, off/from | `all` `ad` `abl` |
| `tr` `ter` `es` `ab` `kom` | -ks, -ni, -na, -ta, -ga | `tr` `ter` `es` `ab` `kom` |
| `1sg` … `3pl` | the person | in the verb codes |
| `pres` | present | `n d b me te vad` |
| `past` | past | `s sin sid sime site`; `ti`, `nuks…` |
| `cond` | conditional (`-ks-`) | `ks ksin ksid ksime ksite`, `nuks…` |
| `imp` | imperative | `o` (`tule!`), `ge gem gu` |
| `neg` | negative | `neg` (`ei`), `neg o` (`pole`, `ära`), and `o` after `ei` |
| `imps` | impersonal | `takse ti ta tagu taks tuks` |
| `quot` | reported (`-vat`) | `vat nuvat tavat tuvat` |
| `da` `ma` `mas` `mast` `maks` `mata` `tama` | infinitives | the same codes |
| `des` `nud` `tud` `v` `tav` | gerund and participles | the same codes |
| `comp`, `super` | comparative, superlative | part of speech `C`, `U` |
| `gi` | the `-gi`/`-ki` clitic | Vabamorf's clitic |

What Vabamorf reads, which writers need to know:

- `ma, sa, ta` have the lemmas `mina, sina, tema`; `me, te, nad` are their plurals, and `need` the
  plural of `see`: label them `pl`.
- `palun` is `palu-n` (`paluma`, `1sg`): please is "I ask".
- The verb after `ei` is the bare stem: `ela`, label `neg` (Vabamorf gives it the imperative code
  `o`). `pole` is `olema`, label `neg`.
- `sid` is both "you" and "they" in the past; label the one the sentence means.
- `oleks` (the bare conditional) serves every person: `cond`, with or without the person.
- A comparative is its own lemma: `odavam` (`odava-m`, `m` labelled `comp`). `parim` is `super`.
- Plural-only nouns have their singular as the lemma: `püksid` has the base `püks`.
- Names (`Tallinnas`, `Anna`) take `name: true`; a name's base is its Vabamorf name lemma
  (`Tallinn`), and its endings are labelled like any word's.
- Many forms have several readings (`koolis` is also a form of `koolma`); the base picks which.

## The check

`./redel content:check` reads `content/` and `docs/curriculum.md` and refuses:

- **Format**: a file that isn't JSON or doesn't fit the format; a ladder file not named by its
  id or not planned by its unit; a sentence id not starting with its ladder's; a repeated id.
- **Parts and words**: parts that don't spell their word; words that don't cover the sentence in
  order (only spaces and punctuation between them).
- **Vabamorf** (EstNLTK 1.7.4, no guessing for plain words): a form Vabamorf doesn't know, with
  the speller's suggestion; a base that isn't one of its lemmas; labels that fit none of its
  readings; labelled parts that don't cut the word at Vabamorf's ending (above); a name it
  doesn't read as that name.
- **Alts**: an `alt` with no words, or with a form Vabamorf doesn't know (the sentence's own
  names are allowed).
- **Patterns**: a tag that isn't a pattern; a sentence tagged with a pattern before the pattern's
  ladder; a written ladder that doesn't use a pattern it introduces; the first sentence with a
  pattern without its note, or the note on another sentence; a word whose labels show a pattern
  (below) outside a fixed phrase, in a sentence not tagged with it.
- **Curriculum**: a fixed phrase no unit lists or a later unit's; marked words that don't spell
  their phrase; a word whose base is a later unit's anchor word (an anchor that isn't its own
  lemma, like `palun`, stands for its lemmas); an anchor Vabamorf doesn't know; a sentence outside
  its unit's length band; a ladder more than 2 sentences off its target; a unit whose last ladder
  isn't its one story ladder; `patterns.json` or a unit file that differs from the curriculum.
- **Sounds**: a word on the Sounds page that isn't a form of its base, or breaks another rule
  there (`docs/help.md`).
- **Audio**: a sentence with no audio file, or one not in `content/audio/`.
- **Pattern details**: a table form Vabamorf doesn't know, whose base isn't one of its lemmas,
  whose labels fit none of its readings (every marked label of the reading must be claimed), or
  whose hyphens don't sit at Vabamorf's ending (a form with no hyphen claims no cut); a table
  form whose base is an anchor of a later unit than the pattern's; a table row not as long as its
  head; an example that isn't a sentence, isn't tagged with the pattern, or comes from a later
  unit. And in every pattern's rule and details text, an Estonian word in backticks that
  Vabamorf doesn't know (endings like `-s`, numbers and `…` are skipped; `linna-s` is read as
  `linnas`).

Labels that show a pattern: `imp` imperative; `cond` a conditional pattern; `past` a past pattern;
`imps` an impersonal; `tud` the -tud passive; `quot` reported; `des`, `mata`, `mas`/`mast`;
`super` the -im superlative; `comp` comparison; `ma` the ma-infinitive (or modals, future); `da`
the da-infinitive or a pattern built on it; `tr` -ks; `es` -na; `ab` -ta; `ter` -ni; `kom` -ga.
Constructions (the perfect, `ei` + -nud, the pluperfect) aren't seen this way: tag them.

Each problem names the file, the sentence and the word:

```
content/units/u01/u01-l01.json, sentence u01-l01-s04, word "koolis": has parts labelled el,
but Vabamorf reads it (base kool) only as: sg+in (sg in)
```

Vabamorf's readings are cached by word form within a run. Vabamorf reads about 4,500 distinct
forms in half a second, and the rules over 2,000 sentences take a second or two, plus about 3 s
to load EstNLTK; tests hold both under 10 s. It runs in `./redel check`.

The rules are tested in `tools/tests/`: a 5-sentence fixture ladder that passes
(`tools/tests/fixtures/content/`), and one break of it per rule.

## How to write a ladder

1. Read the unit in `docs/curriculum.md` and its `unit.json`: the ladder's title, kind and
   target, the unit's anchors and phrases, the patterns it introduces (`patterns.json`).
2. Write the sentences: one new thing each; a ladder that introduces a pattern is a chain for
   its first 5-10 sentences (each changes one thing from the one before) and may then be a themed
   set, a topic ladder may be a themed set (a story ladder: one connected text),
   natural Estonian at the unit's level, within the length band, only patterns already introduced.
3. For each word: its base (the Vabamorf lemma), its parts with meanings, a label on each part
   that carries grammar. Tag every pattern the sentence uses; put the pattern's note on its first
   sentence.
4. Run `./redel content:check` and fix what it names. Run `./redel format` (Prettier keeps the
   JSON in one style).
5. Generate the audio with `./redel audio` (`docs/audio.md`; it writes each sentence's `audio`
   field), then check again: every sentence needs its file.
