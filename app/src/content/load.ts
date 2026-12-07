import {
  inCurriculumOrder,
  isRecognitionOnly,
  type CurriculumSentence,
  type PatternKind,
} from "../srs/today.ts";
import { LadderFile, PatternsFile, SENTENCE_ID, type Pattern, type Sentence } from "./schema.ts";

/** The checked content, ready for the app: sentences by id, their curriculum order, the patterns. */
export interface Curriculum {
  sentences: ReadonlyMap<string, Sentence>;
  /** What the scheduler sees, in curriculum order. */
  order: readonly CurriculumSentence[];
  patterns: ReadonlyMap<string, Pattern>;
}

/** Position of a sentence from its id: `u02-l03-s04` is unit 2, ladder 3, sentence 4. */
export function placeOf(id: string): Pick<CurriculumSentence, "unit" | "ladder" | "position"> {
  const match = SENTENCE_ID.exec(id) && /^u(\d+)-l(\d+)-s(\d+)$/.exec(id);
  if (!match) throw new Error(`not a sentence id: ${id}`);
  return { unit: Number(match[1]), ladder: Number(match[2]), position: Number(match[3]) };
}

/** Reads the content files (already parsed JSON) with the content format; throws on a bad file. */
export function buildCurriculum(
  patternsFile: unknown,
  ladderFiles: readonly unknown[],
): Curriculum {
  const patterns = new Map<string, Pattern>(
    patternsFile === undefined
      ? []
      : PatternsFile.parse(patternsFile).patterns.map((p) => [p.id, p]),
  );
  const kind = (id: string): PatternKind => patterns.get(id)?.kind ?? "P";
  const sentences = new Map<string, Sentence>();
  const order: CurriculumSentence[] = [];
  for (const file of ladderFiles) {
    for (const sentence of LadderFile.parse(file).sentences) {
      sentences.set(sentence.id, sentence);
      order.push({
        id: sentence.id,
        ...placeOf(sentence.id),
        recognitionOnly: isRecognitionOnly(sentence.patterns.map(kind)),
      });
    }
  }
  return { sentences, order: inCurriculumOrder(order), patterns };
}
