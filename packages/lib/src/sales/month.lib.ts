/**
 * Months of the sales team in Cairo time (ROADMAP.md F-202d). A month is `YYYY-MM`,
 * a day `YYYY-MM-DD`. Egypt has summer time, so instants always come from the
 * Cairo clock, never from a fixed number of hours.
 */
import { cairoMidnight, cairoMonthKey } from "../billing/billing.lib";

function parseMonth(month: string): { year: number; index: number } {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new RangeError("A month must be YYYY-MM");
  return { year: Number(month.slice(0, 4)), index: Number(month.slice(5)) - 1 };
}

function assertDay(day: string): void {
  const at = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00Z`) : null;
  // "2027-02-30" would roll over to March.
  if (!at || Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== day) throw new RangeError("A day must be a real YYYY-MM-DD date");
}

/** The Cairo month holding an instant, e.g. "2026-12". */
export function cairoMonth(at: Date): string {
  return cairoMonthKey(at);
}

/** The month as UTC instants; `end` is the start of the next month. */
export function monthBounds(month: string): { start: Date; end: Date } {
  const { year, index } = parseMonth(month);
  return { start: cairoMidnight(Date.UTC(year, index, 1)), end: cairoMidnight(Date.UTC(year, index + 1, 1)) };
}

export function nextMonth(month: string): string {
  const { year, index } = parseMonth(month);
  return new Date(Date.UTC(year, index + 1, 1)).toISOString().slice(0, 7);
}

/** Calendar days of the month a person worked, counting both the joining day and the last day. `null`: no such date. */
export function monthShare(month: string, joinedOn: string | null, endedOn: string | null): { days: number; of: number } {
  const { year, index } = parseMonth(month);
  if (joinedOn !== null) assertDay(joinedOn);
  if (endedOn !== null) assertDay(endedOn);

  const of = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
  const monthStart = `${month}-01`;
  const monthEnd = `${month}-${of}`;
  const from = joinedOn !== null && joinedOn > monthStart ? joinedOn : monthStart;
  const to = endedOn !== null && endedOn < monthEnd ? endedOn : monthEnd;
  return { days: from > to ? 0 : Number(to.slice(8)) - Number(from.slice(8)) + 1, of };
}
