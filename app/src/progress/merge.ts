import type { Schedule } from "../srs/schedule";
import type { DayCounts, Flag, MockResult, Progress, Settings } from "./schema";

// Merging keeps, from two copies, the larger of each part under a fixed total order, so the
// result is the same whichever copy comes first, and merging a copy into itself changes nothing.

const cmp = (a: string | number, b: string | number) => (a < b ? -1 : a > b ? 1 : 0);

/** JSON with object keys sorted, so equal values compare equal whatever their key order. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => cmp(a, b)))
      : v,
  );
}

/** The later review wins; equal instants fall back to the other fields, so the choice is fixed. */
function laterSchedule(a: Schedule, b: Schedule): Schedule {
  const order =
    cmp(a.lastReviewed, b.lastReviewed) ||
    cmp(a.box, b.box) ||
    cmp(a.due, b.due) ||
    cmp(a.lapses, b.lapses) ||
    cmp(a.introduced ?? "", b.introduced ?? "");
  return order >= 0 ? a : b;
}

/** Each device's counter is only ever raised, so the larger of two copies is the newer. */
function largerCounts(a: DayCounts, b: DayCounts): DayCounts {
  return {
    reviews: Math.max(a.reviews, b.reviews),
    new: Math.max(a.new, b.new),
    seconds: Math.max(a.seconds, b.seconds),
  };
}

/** Joins two records key by key, with keys in sorted order. */
function joinRecords<T>(
  a: Readonly<Record<string, T>>,
  b: Readonly<Record<string, T>>,
  both: (x: T, y: T) => T,
): Record<string, T> {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort(cmp);
  return Object.fromEntries(
    keys.map((k) => {
      const x = a[k];
      const y = b[k];
      return [k, x !== undefined && y !== undefined ? both(x, y) : ((x ?? y) as T)];
    }),
  );
}

function laterSetting<V>(a: { value: V; at: string }, b: { value: V; at: string }) {
  const order = cmp(a.at, b.at) || cmp(canonical(a.value), canonical(b.value));
  return order >= 0 ? a : b;
}

function mergeSettings(a: Settings, b: Settings): Settings {
  return {
    newPerDay: laterSetting(a.newPerDay, b.newPerDay),
    examDate: laterSetting(a.examDate, b.examDate),
    audioSpeed: laterSetting(a.audioSpeed, b.audioSpeed),
  };
}

/** Every flag of both copies, each once, in time order. */
function joinFlags(a: readonly Flag[], b: readonly Flag[]): Flag[] {
  const byKey = new Map<string, Flag>();
  for (const f of [...a, ...b]) byKey.set(canonical([f.at, f.sentenceId, f.note]), f);
  return [...byKey.entries()].sort(([x], [y]) => cmp(x, y)).map(([, f]) => f);
}

/** Every mock result of both copies, one per id, in time order. */
function joinMocks(a: readonly MockResult[], b: readonly MockResult[]): MockResult[] {
  const byId = new Map<string, MockResult>();
  for (const m of [...a, ...b]) {
    const seen = byId.get(m.id);
    byId.set(m.id, seen && canonical(seen) > canonical(m) ? seen : m);
  }
  return [...byId.values()].sort((x, y) => cmp(x.at, y.at) || cmp(x.id, y.id));
}

/** One copy holding everything two copies (phone and desk) know. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  return {
    format: a.format,
    version: a.version,
    schedules: joinRecords(a.schedules, b.schedules, laterSchedule),
    log: joinRecords(a.log, b.log, (x, y) => joinRecords(x, y, largerCounts)),
    settings: mergeSettings(a.settings, b.settings),
    flags: joinFlags(a.flags, b.flags),
    mocks: joinMocks(a.mocks, b.mocks),
  };
}
