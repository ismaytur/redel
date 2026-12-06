/** A calendar day in the learner's local time zone, written YYYY-MM-DD. */
export type LocalDate = string;

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** The local calendar date of an instant: a day ends at the learner's midnight, not UTC's. */
export function localDate(now: Date): LocalDate {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The date `days` after `date`, by the calendar (no clock time, so no daylight-saving jumps). */
export function addDays(date: LocalDate, days: number): LocalDate {
  const [y, m, d] = date.split("-").map(Number);
  if (y === undefined || m === undefined || d === undefined) throw new Error(`not a date: ${date}`);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Whole calendar days from one date to a later one. */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  const ms = (date: LocalDate): number => {
    const [y, m, d] = date.split("-").map(Number);
    if (y === undefined || m === undefined || d === undefined)
      throw new Error(`not a date: ${date}`);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ms(to) - ms(from)) / 86_400_000);
}

/** The date `months` after `date`, by the calendar; a day the month lacks becomes its last day. */
export function addMonths(date: LocalDate, months: number): LocalDate {
  const [y, m, d] = date.split("-").map(Number);
  if (y === undefined || m === undefined || d === undefined) throw new Error(`not a date: ${date}`);
  const index = y * 12 + (m - 1) + months;
  const year = Math.floor(index / 12);
  const month = index - year * 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${pad(year, 4)}-${pad(month + 1)}-${pad(Math.min(d, lastDay))}`;
}
