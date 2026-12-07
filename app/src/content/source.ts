import { z } from "zod";
import { placeOf, type Curriculum } from "./load";
import { laddersOf, Outline } from "./outline";
import { KeyForms, LadderFile, PatternsFile, SENTENCE_ID, type Sentence } from "./schema";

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
/**
 * A unit's chunk: its ladders, the words new in each sentence (worked out at build time), and the
 * key forms of its bases.
 */
export const UnitChunk = z.strictObject({
  ladders: z.array(LadderFile),
  marks: z.record(z.string().regex(SENTENCE_ID), z.array(z.int().nonnegative())),
  forms: z.record(z.string(), KeyForms),
});

export const unitOf = (sentenceId: string): number => placeOf(sentenceId).unit;

export function contentSource(
  patternsFile: unknown,
  sentenceIndex: unknown,
  loaders: UnitLoaders,
  outline: unknown = [],
): ContentSource {
  const patterns = new Map(
    patternsFile === undefined
      ? []
      : PatternsFile.parse(patternsFile).patterns.map((p) => [p.id, p]),
  );
  const order = Index.parse(sentenceIndex).map(([id, stopsAtListen]) => ({
    id,
    ...placeOf(id),
    stopsAtListen: stopsAtListen === 1,
  }));
  const units = Object.keys(loaders)
    .map(Number)
    .sort((a, b) => a - b);
  const ladders = laddersOf(Outline.parse(outline));
  const loaded = new Map<
    number,
    { sentences: Sentence[]; marks: [string, number[]][]; forms: [string, KeyForms][] }
  >();
  let curriculum: Curriculum = {
    order,
    patterns,
    ladders,
    sentences: new Map(),
    marks: new Map(),
    forms: new Map(),
  };

  const loadUnit = async (unit: number) => {
    const loader = loaders[unit];
    if (!loader || loaded.has(unit)) return;
    const chunk = UnitChunk.parse((await loader()).default);
    loaded.set(unit, {
      sentences: chunk.ladders.flatMap((l) => l.sentences),
      marks: Object.entries(chunk.marks),
      forms: Object.entries(chunk.forms),
    });
    // Rebuilt as each unit arrives, so a loaded unit is always in current(); in unit order,
    // so the order does not depend on which arrived first.
    const parts = units.flatMap((u) => loaded.get(u) ?? []);
    curriculum = {
      order,
      patterns,
      ladders,
      sentences: new Map(parts.flatMap((p) => p.sentences.map((s) => [s.id, s] as const))),
      marks: new Map(parts.flatMap((p) => p.marks)),
      forms: new Map(parts.flatMap((p) => p.forms)),
    };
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
