import type { Pattern } from "../content/schema";
import type { UnitTitle } from "../content/units";

export interface GlanceUnit extends UnitTitle {
  /** Its patterns in teaching order. */
  patterns: Pattern[];
}

/** The unit a ladder id belongs to: `u02-l03` is unit 2. */
export const unitOfLadder = (ladder: string): number => Number(ladder.slice(1, 3));

/** Patterns in teaching order, by ladder and then the order of patterns.json. */
export function inTeachingOrder(patterns: Iterable<Pattern>): Pattern[] {
  // Array.sort is stable: patterns of one ladder keep the order of patterns.json.
  return [...patterns].sort((a, b) => a.ladder.localeCompare(b.ladder));
}

/** The units in order, each with the patterns it introduces; units with none are left out. */
export function glanceUnits(
  patterns: Iterable<Pattern>,
  units: readonly UnitTitle[],
): GlanceUnit[] {
  const byUnit = new Map<number, Pattern[]>();
  for (const pattern of inTeachingOrder(patterns)) {
    const unit = unitOfLadder(pattern.ladder);
    byUnit.set(unit, [...(byUnit.get(unit) ?? []), pattern]);
  }
  return [...byUnit.keys()]
    .sort((a, b) => a - b)
    .map((unit) => ({
      ...(units.find((u) => u.unit === unit) ?? {
        unit,
        title: `Unit ${String(unit)}`,
        english: "",
      }),
      patterns: byUnit.get(unit) ?? [],
    }));
}
