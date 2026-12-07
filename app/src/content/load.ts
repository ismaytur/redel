import { inCurriculumOrder, type CurriculumSentence } from "../srs/today.ts";
import { newWords } from "./marks.ts";
import { laddersOf, outlineOf, type LadderInfo } from "./outline.ts";
import { isRecallEligible } from "./recall.ts";
import {
  FormsFile,
  LadderFile,
  PatternsFile,
  SENTENCE_ID,
  type KeyForms,
  type Pattern,
  type Sentence,
} from "./schema.ts";

/** The checked content, ready for the app: sentences by id, their curriculum order, the patterns. */
export interface Curriculum {
  sentences: ReadonlyMap<string, Sentence>;
  /** What the scheduler sees, in curriculum order. */
  order: readonly CurriculumSentence[];
  patterns: ReadonlyMap<string, Pattern>;
  /** Unit and ladder titles and kinds, by ladder id. */
  ladders: ReadonlyMap<string, LadderInfo>;
  /** The words new in each sentence (indexes into its words), worked out from the course order. */
  marks: ReadonlyMap<string, readonly number[]>;
  /** Each base's key forms (content/forms.json), for the bases of the sentences loaded. */
  forms: ReadonlyMap<string, KeyForms>;
}

/** Position of a sentence from its id: `u02-l03-s04` is unit 2, ladder 3, sentence 4. */
export function placeOf(id: string): Pick<CurriculumSentence, "unit" | "ladder" | "position"> {
  const match = SENTENCE_ID.exec(id) && /^u(\d+)-l(\d+)-s(\d+)$/.exec(id);
  if (!match) throw new Error(`not a sentence id: ${id}`);
  return { unit: Number(match[1]), ladder: Number(match[2]), position: Number(match[3]) };
}

/**
 * Reads the content files (already parsed JSON) with the content format; throws on a bad file.
 * The marks are worked out over the ladders given, so give the whole course.
 */
export function buildCurriculum(
  patternsFile: unknown,
  ladderFiles: readonly unknown[],
  unitFiles: readonly unknown[] = [],
  formsFile?: unknown,
): Curriculum {
  const patterns = new Map<string, Pattern>(
    patternsFile === undefined
      ? []
      : PatternsFile.parse(patternsFile).patterns.map((p) => [p.id, p]),
  );
  const sentences = new Map<string, Sentence>();
  const order: CurriculumSentence[] = [];
  for (const file of ladderFiles) {
    for (const sentence of LadderFile.parse(file).sentences) {
      sentences.set(sentence.id, sentence);
      order.push({
        id: sentence.id,
        ...placeOf(sentence.id),
        stopsAtListen: !isRecallEligible(sentence, patterns),
      });
    }
  }
  const sorted = inCurriculumOrder(order);
  const marks = newWords(sorted.flatMap((s) => sentences.get(s.id) ?? []));
  return {
    sentences,
    order: sorted,
    patterns,
    ladders: laddersOf(outlineOf(unitFiles)),
    marks,
    forms: new Map(formsFile === undefined ? [] : Object.entries(FormsFile.parse(formsFile).forms)),
  };
}
