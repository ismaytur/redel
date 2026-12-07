// The content format: the one source for the app's loader and, as JSON Schema, the Python check.
import { z } from "zod";

export const UNIT_ID = /^u\d{2}$/;
export const LADDER_ID = /^u\d{2}-l\d{2}$/;
export const SENTENCE_ID = /^u\d{2}-l\d{2}-s\d{2}$/;
export const PATTERN_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Not empty, no space at either end.
const text = z.string().regex(/^\S(?:.*\S)?$/);
const patternId = z.string().regex(PATTERN_ID);
const ladderId = z.string().regex(LADDER_ID);

/** The grammar a part claims; the check matches these against Vabamorf's form codes. */
export const LABELS = [
  // number
  "sg",
  "pl",
  // case
  "nom",
  "gen",
  "part",
  "ill",
  "in",
  "el",
  "all",
  "ad",
  "abl",
  "tr",
  "ter",
  "es",
  "ab",
  "kom",
  // person
  "1sg",
  "2sg",
  "3sg",
  "1pl",
  "2pl",
  "3pl",
  // tense, mood, voice, negation
  "pres",
  "past",
  "cond",
  "imp",
  "quot",
  "imps",
  "neg",
  // infinitives and participles
  "da",
  "ma",
  "mas",
  "mast",
  "maks",
  "mata",
  "tama",
  "des",
  "nud",
  "tud",
  "v",
  "tav",
  // comparison and the -gi/-ki clitic
  "comp",
  "super",
  "gi",
] as const;
export const Label = z.enum(LABELS);
export type Label = z.infer<typeof Label>;

export const Part = z.strictObject({
  text: text.describe("The letters of this part; a word's parts joined spell the word."),
  meaning: text.describe("Plain English: 'in', 'I', 'school'."),
  label: z.array(Label).min(1).optional().describe("The grammar this part carries."),
  note: text.optional().describe("For example 'irregular'."),
});
export type Part = z.infer<typeof Part>;

export const Word = z.strictObject({
  text: text.describe("The word as it stands in the sentence."),
  base: text.describe("Its Vabamorf lemma: 'kool' for 'koolis', 'olema' for 'olen'."),
  parts: z.array(Part).min(1),
  name: z.literal(true).optional().describe("A proper name: not counted as a word."),
  phrase: text.optional().describe("The fixed phrase this word belongs to, as the unit lists it."),
  note: text.optional(),
});
export type Word = z.infer<typeof Word>;

export const SentenceNote = z.strictObject({
  pattern: patternId.optional().describe("The pattern this note introduces."),
  text,
});

export const Sentence = z.strictObject({
  id: z.string().regex(SENTENCE_ID),
  et: text,
  en: text,
  words: z.array(Word).min(1),
  alt: z.array(text).min(1).optional().describe("Other right wordings Recall accepts; no audio."),
  patterns: z.array(patternId).describe("Every pattern the sentence uses."),
  notes: z.array(SentenceNote).optional(),
  audio: text.optional().describe("The file in content/audio/; written by the audio generator."),
});
export type Sentence = z.infer<typeof Sentence>;

export const LadderFile = z.strictObject({
  id: ladderId,
  sentences: z.array(Sentence).min(1),
});
export type LadderFile = z.infer<typeof LadderFile>;

export const LadderPlan = z.strictObject({
  id: ladderId,
  title: text,
  kind: z.enum(["step", "story"]),
  sentences: z.int().positive().describe("The sentence target."),
});
export type LadderPlan = z.infer<typeof LadderPlan>;

export const UnitFile = z.strictObject({
  id: z.string().regex(UNIT_ID),
  title: text.describe("The Estonian title."),
  english: text,
  wordTarget: z.int().positive().describe("New words the unit brings."),
  length: z
    .strictObject({ min: z.int().positive(), max: z.int().positive() })
    .describe("Words per sentence."),
  phrases: z.array(text).describe("The fixed phrases this unit may introduce."),
  anchors: z.array(z.strictObject({ field: text, words: z.array(text).min(1) })),
  ladders: z.array(LadderPlan).min(1),
});
export type UnitFile = z.infer<typeof UnitFile>;

/** The diagrams the app can draw; a pattern entry may name one. */
export const DIAGRAMS = ["place-cases", "clock"] as const;
export const DiagramName = z.enum(DIAGRAMS);
export type DiagramName = z.infer<typeof DiagramName>;

/** An Estonian word form in a table: hyphens mark where its ending starts (`linna-s`). */
export const TableForm = z.strictObject({
  et: z
    .string()
    .regex(/^[^\s-]+(-[^\s-]+)*$/)
    .describe("The form; a hyphen before each ending."),
  base: text.describe("Its Vabamorf lemma."),
  label: z.array(Label).min(1).optional().describe("The grammar the form carries."),
  name: z.literal(true).optional().describe("A proper name."),
});
export type TableForm = z.infer<typeof TableForm>;

/** A table cell: plain English (backticks for Estonian), one form, or forms read together. */
export const TableCell = z.union([z.string(), TableForm, z.array(TableForm).min(2)]);
export type TableCell = z.infer<typeof TableCell>;

export const DetailBlock = z.union([
  z.strictObject({ text: text.describe("A paragraph; `backticks` for Estonian.") }),
  z.strictObject({
    table: z.strictObject({
      caption: text.optional(),
      head: z.array(TableCell).min(2),
      rows: z.array(z.array(TableCell).min(2)).min(1).describe("Each as long as head."),
    }),
  }),
  z.strictObject({
    examples: z
      .array(z.string().regex(SENTENCE_ID))
      .min(1)
      .describe("Sentences of the course that use the pattern."),
  }),
]);
export type DetailBlock = z.infer<typeof DetailBlock>;

export const Pattern = z.strictObject({
  id: patternId,
  title: text,
  explanation: text,
  kind: z.enum(["P", "R"]).describe("P: produced (Recall); R: recognised only."),
  ladder: ladderId.describe("The ladder that introduces it."),
  diagram: DiagramName.optional().describe("The diagram on the pattern's page."),
  details: z
    .array(DetailBlock)
    .min(1)
    .optional()
    .describe("The longer explanation, written by hand: paragraphs, tables, examples."),
});
export type Pattern = z.infer<typeof Pattern>;

export const PatternsFile = z.strictObject({ patterns: z.array(Pattern).min(1) });
export type PatternsFile = z.infer<typeof PatternsFile>;

export const SOUND_ID = /^snd-\d{2}$/;

/** A word on the Sounds page; with a phrase, the phrase is what is spoken. */
export const SoundItem = z.strictObject({
  et: text,
  en: text,
  base: text.describe("Its Vabamorf lemma."),
  phrase: z
    .strictObject({ et: text, en: text })
    .optional()
    .describe("Words around it, where the spelling alone does not say how long it is."),
  audio: text.optional().describe("The file in content/audio/; written by the audio generator."),
});
export type SoundItem = z.infer<typeof SoundItem>;

export const SoundsFile = z.strictObject({
  groups: z
    .array(
      z.strictObject({
        id: patternId,
        title: text,
        intro: text,
        pairs: z
          .array(
            z.strictObject({
              id: z.string().regex(SOUND_ID),
              voice: z
                .enum(["mari", "kalev", "liivika", "indrek"])
                .describe("One voice for the pair; picked so the contrast is clear."),
              items: z.array(SoundItem).min(2).max(3).describe("Words that differ in one sound."),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});
export type SoundsFile = z.infer<typeof SoundsFile>;

/** A word's key forms: nominative, genitive, partitive; or ma-infinitive, da-infinitive, I-form. */
export const KeyForms = z.tuple([text, text, text]);
export type KeyForms = z.infer<typeof KeyForms>;

/** Key forms by base: generated with Vabamorf's synthesiser, overridden where it can't decide. */
export const FormsFile = z.strictObject({
  overrides: z
    .record(
      text,
      z.strictObject({
        forms: KeyForms.optional().describe("The forms to show; none for a word with no others."),
        note: text.optional().describe("Why the synthesiser's answer is not used."),
        words: z
          .record(text, KeyForms)
          .optional()
          .describe("A word's own forms, by the word as written: a base with two senses."),
      }),
    )
    .describe("Written by hand, for bases the synthesiser gets wrong or can't decide."),
  forms: z
    .record(text, KeyForms)
    .describe(
      "Written by ./redel content:forms, overrides included (a word's own under 'base word'); don't edit by hand.",
    ),
});
export type FormsFile = z.infer<typeof FormsFile>;

/** The file kinds, by the key the generated JSON Schema file uses. */
export const CONTENT_FILES = {
  patterns: PatternsFile,
  unit: UnitFile,
  ladder: LadderFile,
  sounds: SoundsFile,
  forms: FormsFile,
} as const;
