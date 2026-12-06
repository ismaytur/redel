import { z } from "zod";
import { MAX_NEW_PER_DAY } from "../srs/rules";

/** The new-sentences-per-day text as a whole number from 0 to the maximum, or undefined. */
export function parseNewPerDay(text: string): number | undefined {
  if (!/^\d+$/.test(text.trim())) return undefined;
  const parsed = z.int().min(0).max(MAX_NEW_PER_DAY).safeParse(Number(text));
  return parsed.success ? parsed.data : undefined;
}
