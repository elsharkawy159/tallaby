import { addCalendarDays, cairoDate } from "../../emails/seller-insights.lib";
import { OVERVIEW_DEFAULT_DAYS } from "./store.dto";

/** The days an overview covers, with its defaults filled in and the same number of days before. */
export function overviewPeriod(input: { from?: string; to?: string }, now: Date = new Date()) {
  const to = input.to ?? cairoDate(now);
  const from = input.from ?? addCalendarDays(to, 1 - OVERVIEW_DEFAULT_DAYS);
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
  return { from, to, days, end: addCalendarDays(to, 1), previousStart: addCalendarDays(from, -days) };
}
