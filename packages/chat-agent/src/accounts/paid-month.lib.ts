import { cairoMidnight } from "@workspace/lib/billing";

/** Paid months run from the payment day to the same day next month, in Cairo. A day is "YYYY-MM-DD". */

const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);

export const cairoDay = (at: Date): string => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);

/** 31 January and one month is the last day of February. Always count from the first day: two months are 31 March again. */
export function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(date, last))).toISOString().slice(0, 10);
}

export const startOfDay = (day: string): Date => cairoMidnight(utc(day));

/** The paid month that holds `at`. */
export function paidMonth(paidFrom: string, at: Date): { from: string; until: Date } {
  const today = cairoDay(at);
  const [fromYear, fromMonth] = paidFrom.split("-").map(Number) as [number, number];
  const [year, month] = today.split("-").map(Number) as [number, number];
  let months = Math.max(0, (year - fromYear) * 12 + month - fromMonth);
  if (months > 0 && addMonths(paidFrom, months) > today) months--;
  return { from: addMonths(paidFrom, months), until: startOfDay(addMonths(paidFrom, months + 1)) };
}
