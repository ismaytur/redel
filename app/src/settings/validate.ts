import { z } from "zod";
import { MAX_NEW_PER_DAY } from "../srs/rules";
import type { LocalDate } from "../srs/days";

/** The new-sentences-per-day text as a whole number from 0 to the maximum, or undefined. */
export function parseNewPerDay(text: string): number | undefined {
  if (!/^\d+$/.test(text.trim())) return undefined;
  const parsed = z.int().min(0).max(MAX_NEW_PER_DAY).safeParse(Number(text));
  return parsed.success ? parsed.data : undefined;
}

/** The exam date field's text: empty means no date (null); a real date; undefined if neither. */
export function parseExamDate(text: string): LocalDate | null | undefined {
  if (text.trim() === "") return null;
  const parsed = z.iso.date().safeParse(text.trim());
  return parsed.success ? parsed.data : undefined;
}
