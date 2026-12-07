import { units as indexUnits } from "virtual:redel-index";
import { z } from "zod";

/** A unit's number and titles: 1, "Mina ja minu pere", "me and my family". */
export interface UnitTitle {
  unit: number;
  title: string;
  english: string;
}

const UnitTitles = z.array(z.tuple([z.int().positive(), z.string(), z.string()]));

/** Reads the index's unit titles; throws on a bad list. */
export function readUnitTitles(list: unknown): UnitTitle[] {
  return UnitTitles.parse(list).map(([unit, title, english]) => ({ unit, title, english }));
}

/** The titles of the units the app ships with. */
export const bundledUnitTitles: readonly UnitTitle[] = readUnitTitles(indexUnits);
