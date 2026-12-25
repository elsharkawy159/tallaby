/**
 * The one way the admin writes numbers, money and dates (docs/admin-design.md).
 * Pure, safe in client and server components. Dates are Africa/Cairo.
 */

type Amount = number | string | null | undefined;
type Moment = string | Date | null | undefined;

const EMPTY = "—";

const toNumber = (value: Amount): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** "1,234 EGP"; piastres only when they are not zero ("1,234.50 EGP"). Takes numeric text from Postgres too. */
export function money(amount: Amount, currency = "EGP"): string {
  const value = toNumber(amount);
  if (value === null) return EMPTY;
  // `|| 0` turns -0 into 0.
  const minor = Math.round(value * 100) || 0;
  const digits = minor % 100 === 0 ? 0 : 2;
  const text = (minor / 100).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${text} ${currency}`;
}

/** A name inside an English sentence that is plain text (a dialog title): Arabic keeps its own direction. In JSX use `<bdi>`. */
export function isolate(name: string): string {
  return `\u2068${name}\u2069`;
}

/** A whole number with separators: "1,234". */
export function number(value: Amount): string {
  const parsed = toNumber(value);
  return parsed === null ? EMPTY : (Math.round(parsed) || 0).toLocaleString("en-US");
}

/**
 * `percent(12.34)` → "12.3%". With a second argument, the whole-number share:
 * `percent(3, 7)` → "43%", and "—" when there is nothing to divide by.
 */
export function percent(value: Amount, of?: number): string {
  const parsed = toNumber(value);
  if (parsed === null) return EMPTY;
  if (of === undefined) return `${(Math.round(parsed * 10) / 10 || 0).toLocaleString("en-US")}%`;
  return of > 0 ? `${Math.round((parsed / of) * 100)}%` : EMPTY;
}

const DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "short",
  day: "numeric",
});
const DATE_TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Cairo",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function toDate(value: Moment): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** "Dec 25, 2026". */
export function date(value: Moment): string {
  const parsed = toDate(value);
  return parsed ? DATE.format(parsed) : EMPTY;
}

/** "Dec 25, 2026, 14:05". */
export function dateTime(value: Moment): string {
  const parsed = toDate(value);
  return parsed ? DATE_TIME.format(parsed) : EMPTY;
}

/** "14:05", for a second line under `date()`. */
export function time(value: Moment): string {
  const parsed = toDate(value);
  return parsed ? TIME.format(parsed) : EMPTY;
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];
const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "5 minutes ago", "yesterday", "just now". */
export function ago(value: Moment, now = Date.now()): string {
  const parsed = toDate(value);
  if (!parsed) return EMPTY;
  const seconds = Math.round((parsed.getTime() - now) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return RELATIVE.format(Math.trunc(seconds / size), unit);
  }
  return "just now";
}
