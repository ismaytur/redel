import { grade, type Grade, type Schedule } from "../srs/schedule.ts";
import { daysBetween, localDate } from "../srs/days.ts";

export const GRADES: readonly Grade[] = ["again", "good", "easy"];

/** A number of days as the learner reads it: today, 1 day, 5 days, 5 weeks, 2 months. */
export function intervalLabel(days: number): string {
  if (days <= 0) return "today";
  if (days === 1) return "1 day";
  if (days < 14) return `${String(days)} days`;
  if (days < 60) return `${String(Math.round(days / 7))} weeks`;
  return `${String(Math.floor(days / 30))} months`;
}

/** What each grade would schedule next for a sentence (undefined: a new one), as shown on the buttons. */
export function nextIntervals(previous: Schedule | undefined): Record<Grade, string> {
  const now = new Date();
  // Read from the due date the scheduler gives, so a change to its rule shows here too.
  const label = (answer: Grade) =>
    intervalLabel(daysBetween(localDate(now), grade(previous, answer, now).due));
  return { again: label("again"), good: label("good"), easy: label("easy") };
}
