import { z } from "zod";
import type { CurriculumSentence } from "../srs/today.ts";
import { LadderPlan, UnitFile } from "./schema.ts";

/** Each unit's title and its ladders' titles and kinds: what the app shows of the plan. */
export const Outline = z.array(
  UnitFile.pick({ id: true, title: true }).extend({
    ladders: z.array(LadderPlan.pick({ id: true, title: true, kind: true })),
  }),
);
export type Outline = z.infer<typeof Outline>;

/** A ladder as the app shows it. */
export interface LadderInfo {
  id: string;
  unit: number;
  unitTitle: string;
  title: string;
  kind: "step" | "story";
}

/** The outline of the unit files: only the fields the app shows. */
export function outlineOf(unitFiles: readonly unknown[]): Outline {
  return unitFiles.map((file) => {
    const unit = UnitFile.parse(file);
    return {
      id: unit.id,
      title: unit.title,
      ladders: unit.ladders.map(({ id, title, kind }) => ({ id, title, kind })),
    };
  });
}

/** Ladders by id, in unit and ladder order. */
export function laddersOf(outline: Outline): Map<string, LadderInfo> {
  return new Map(
    outline.flatMap((unit) =>
      unit.ladders.map((ladder): [string, LadderInfo] => [
        ladder.id,
        { ...ladder, unit: Number(unit.id.slice(1)), unitTitle: unit.title },
      ]),
    ),
  );
}

/** The unit's Estonian title, from any of its ladders. */
export function unitTitleOf(
  ladders: ReadonlyMap<string, LadderInfo>,
  unit: number,
): string | undefined {
  return [...ladders.values()].find((l) => l.unit === unit)?.unitTitle;
}

/** `u06-l05-s03` is in ladder `u06-l05`. */
export const ladderIdOf = (sentenceId: string): string => sentenceId.slice(0, 7);

const ladderIdFor = (s: Pick<CurriculumSentence, "unit" | "ladder">) =>
  `u${String(s.unit).padStart(2, "0")}-l${String(s.ladder).padStart(2, "0")}`;

/** A ladder's sentences in curriculum order. */
export function sentencesOf(
  order: readonly CurriculumSentence[],
  ladderId: string,
): CurriculumSentence[] {
  return order.filter((s) => ladderIdFor(s) === ladderId);
}

/** Where a card's sentence sits, for its header. */
export interface Place {
  /** `Unit 6 · Toit · Restoranis`, as much as is known. */
  line: string;
  /** The ladder's title when this is the ladder's first sentence. */
  ladderStart?: string;
}

export function cardPlace(
  sentenceId: string,
  order: readonly CurriculumSentence[],
  ladders: ReadonlyMap<string, LadderInfo>,
): Place {
  const id = ladderIdOf(sentenceId);
  const ladder = ladders.get(id);
  const unit = Number(sentenceId.slice(1, 3));
  const line = [`Unit ${String(unit)}`, ladder?.unitTitle, ladder?.title]
    .filter((part) => part !== undefined)
    .join(" · ");
  const first = order.find((s) => ladderIdFor(s) === id);
  return first?.id === sentenceId && ladder ? { line, ladderStart: ladder.title } : { line };
}

/** A story ladder and how many of its sentences the learner has met. */
export interface StoryProgress {
  ladder: LadderInfo;
  met: number;
  total: number;
}

/** Every story ladder with sentences, in curriculum order, with how many are met. */
export function storyProgress(
  order: readonly CurriculumSentence[],
  ladders: ReadonlyMap<string, LadderInfo>,
  isMet: (sentenceId: string) => boolean,
): StoryProgress[] {
  return [...ladders.values()].flatMap((ladder) => {
    if (ladder.kind !== "story") return [];
    const sentences = sentencesOf(order, ladder.id);
    if (sentences.length === 0) return [];
    const met = sentences.filter((s) => isMet(s.id)).length;
    return [{ ladder, met, total: sentences.length }];
  });
}

/** The latest story whose every sentence is met: the one Today offers. */
export function storyToOffer(
  order: readonly CurriculumSentence[],
  ladders: ReadonlyMap<string, LadderInfo>,
  isMet: (sentenceId: string) => boolean,
): LadderInfo | undefined {
  return storyProgress(order, ladders, isMet)
    .filter((s) => s.met === s.total)
    .at(-1)?.ladder;
}
