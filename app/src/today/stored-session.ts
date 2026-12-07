import { z } from "zod";
import type { KeyValueStorage } from "../progress/store";
import type { LocalDate } from "../srs/days";
import type { Card } from "../srs/today";

/** Where an unfinished session is kept, beside progress, so leaving or reloading keeps it. */
export const SESSION_KEY = "redel.session";

const count = z.int().min(0);

const cardSchema = z.object({
  sentenceId: z.string().min(1),
  mode: z.enum(["read", "listen", "recall"]),
  isNew: z.boolean(),
  stopsAtListen: z.boolean(),
}) satisfies z.ZodType<Card>;

/** What a session has done so far, for its summary. */
export const tallySchema = z.object({
  fresh: count,
  reviews: count,
  again: count,
  seconds: z.number().min(0),
});
export type Tally = z.infer<typeof tallySchema>;

/** An unfinished session: the day it began, the cards left (the first is on screen), its tally. */
export const storedSessionSchema = z.object({
  day: z.iso.date(),
  queue: z.array(cardSchema).min(1),
  tally: tallySchema,
  /** The card on screen has its answer or text showing. */
  revealed: z.boolean(),
});
export type StoredSession = z.infer<typeof storedSessionSchema>;

/** Today's unfinished session; undefined when there is none, it is from another day, or it cannot be read. */
export function loadSession(storage: KeyValueStorage, today: LocalDate): StoredSession | undefined {
  const text = storage.getItem(SESSION_KEY);
  if (text === null) return undefined;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return undefined;
  }
  const session = storedSessionSchema.safeParse(raw).data;
  return session?.day === today ? session : undefined;
}

/** Keeps the unfinished session, or forgets it (undefined) once it is finished. */
export function saveSession(storage: KeyValueStorage, session: StoredSession | undefined): void {
  storage.setItem(SESSION_KEY, session === undefined ? "null" : JSON.stringify(session));
}
