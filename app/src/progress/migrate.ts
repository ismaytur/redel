import { z } from "zod";
import { PROGRESS_FORMAT, PROGRESS_VERSION, progressSchema, type Progress } from "./schema";

/** A stored copy that cannot be read: not progress, damaged, or from a newer build. */
export class ProgressError extends Error {
  override name = "ProgressError";
}

/** A value that is not Redel progress at all, as opposed to a damaged copy of it. */
export class ForeignProgressError extends ProgressError {}

/** Progress written by a newer build than this one. */
export class NewerProgressError extends ProgressError {}

type Doc = Record<string, unknown>;
/** Turns a version-n document into version n+1. */
export type Migration = (doc: Doc) => Doc;

/** MIGRATIONS[n] upgrades version n to n+1; a new version adds its step here, never edits one. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {};

const envelope = z.looseObject({ format: z.literal(PROGRESS_FORMAT), version: z.int().min(1) });

/** Upgrades a stored document step by step to `target`; refuses one newer than `target`. */
export function migrate(
  raw: unknown,
  target: number = PROGRESS_VERSION,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
): Doc {
  const head = envelope.safeParse(raw);
  if (!head.success) {
    const ours = z.looseObject({ format: z.literal(PROGRESS_FORMAT) }).safeParse(raw).success;
    if (ours) throw new ProgressError("progress is damaged: no version");
    throw new ForeignProgressError("not a Redel progress file");
  }
  if (head.data.version > target) {
    throw new NewerProgressError(
      `progress is from a newer version (${String(head.data.version)}); update the app`,
    );
  }
  let doc: Doc = head.data;
  for (let v = head.data.version; v < target; v++) {
    const step = migrations[v];
    if (!step) throw new ProgressError(`no migration from version ${String(v)}`);
    doc = { ...step(doc), version: v + 1 };
  }
  return doc;
}

/** Reads a stored or imported value into current progress, migrating and validating it. */
export function parseProgress(raw: unknown): Progress {
  const result = progressSchema.safeParse(migrate(raw));
  if (!result.success) throw new ProgressError(`progress is damaged: ${result.error.message}`);
  return result.data;
}

/** Current progress about to be saved or pushed, checked so that it will load back. */
export function checkProgress(progress: unknown): Progress {
  const result = progressSchema.safeParse(progress);
  if (!result.success) throw new ProgressError(`progress is invalid: ${result.error.message}`);
  return result.data;
}

/** Like parseProgress, from JSON text. */
export function parseProgressText(text: string): Progress {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ForeignProgressError("not a Redel progress file");
  }
  return parseProgress(raw);
}
