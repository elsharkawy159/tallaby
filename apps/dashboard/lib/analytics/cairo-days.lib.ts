/**
 * Calendar days as plain `YYYY-MM-DD` strings in Cairo time (the day the dashboard's
 * reports count in). Pure: no time zone database beyond `Intl`, no `Date` math in local time.
 */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

const toUtcMs = (day: string) => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
const fromUtcMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** A real calendar day in `YYYY-MM-DD` form ("2026-02-30" is not). */
export function isValidDay(value: string): boolean {
  return DAY.test(value) && fromUtcMs(toUtcMs(value)) === value;
}

/** The day `n` days after `day` (negative: before). */
export function addDays(day: string, n: number): string {
  return fromUtcMs(toUtcMs(day) + n * MS_PER_DAY);
}

/** Whole days from `from` to `to` (0 for the same day, negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}

/** Today in Cairo, as `YYYY-MM-DD`. */
export function cairoToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
