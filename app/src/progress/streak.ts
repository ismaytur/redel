import { addDays, type LocalDate } from "../srs/days";
import { dayTotals } from "./record";
import type { Progress } from "./schema";

const studied = (progress: Progress, day: LocalDate): boolean => {
  const totals = dayTotals(progress, day);
  return totals.reviews + totals.new > 0;
};

/**
 * Days in a row, up to today, with at least one card answered on some device. A day not yet
 * studied does not break the streak until it is over: it counts from yesterday.
 */
export function streak(progress: Progress, today: LocalDate): number {
  let day = studied(progress, today) ? today : addDays(today, -1);
  let count = 0;
  while (studied(progress, day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}
