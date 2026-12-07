import { z } from "zod";
import { buildCurriculum, placeOf, type Curriculum } from "./load";
import { LadderFile, PatternsFile, SENTENCE_ID } from "./schema";

/** The content, loaded a unit at a time; order and patterns are there from the start. */
export interface ContentSource {
  /** Every unit that has sentences. */
  units: readonly number[];
  /** The curriculum with the sentences of the units loaded so far. */
  current(): Curriculum;
  isLoaded(units: readonly number[]): boolean;
  load(units: readonly number[]): Promise<Curriculum>;
}

export type UnitLoaders = Readonly<Record<number, () => Promise<{ default: unknown }>>>;

const Index = z.array(z.tuple([z.string().regex(SENTENCE_ID), z.number()]));
const Unit = z.array(LadderFile);

export const unitOf = (sentenceId: string): number => placeOf(sentenceId).unit;

export function contentSource(
  patternsFile: unknown,
  sentenceIndex: unknown,
  loaders: UnitLoaders,
): ContentSource {
  const patterns = new Map(
    patternsFile === undefined
      ? []
      : PatternsFile.parse(patternsFile).patterns.map((p) => [p.id, p]),
  );
  const order = Index.parse(sentenceIndex).map(([id, recognitionOnly]) => ({
    id,
    ...placeOf(id),
    recognitionOnly: recognitionOnly === 1,
  }));
  const units = Object.keys(loaders)
    .map(Number)
    .sort((a, b) => a - b);
  const loaded = new Map<number, Curriculum["sentences"]>();
  let curriculum: Curriculum = { order, patterns, sentences: new Map() };

  const loadUnit = async (unit: number) => {
    const loader = loaders[unit];
    if (!loader || loaded.has(unit)) return;
    const ladders = Unit.parse((await loader()).default);
    loaded.set(unit, buildCurriculum(patternsFile, ladders).sentences);
    // Rebuilt as each unit arrives, so a loaded unit is always in current(); in unit order,
    // so the order does not depend on which arrived first.
    const sentences = new Map(units.flatMap((u) => [...(loaded.get(u) ?? [])]));
    curriculum = { order, patterns, sentences };
  };

  return {
    units,
    current: () => curriculum,
    isLoaded: (wanted) => wanted.every((u) => loaded.has(u) || !loaders[u]),
    async load(wanted) {
      await Promise.all(wanted.map(loadUnit));
      return curriculum;
    },
  };
}

/** Content that is all there already. */
export function wholeContent(curriculum: Curriculum): ContentSource {
  return {
    units: [...new Set(curriculum.order.map((s) => s.unit))],
    current: () => curriculum,
    isLoaded: () => true,
    load: () => Promise.resolve(curriculum),
  };
}
