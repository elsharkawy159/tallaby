/** English digits in both languages, as everywhere in Tallaby. */
const intlLocale = (locale: string) => (locale.startsWith("ar") ? "ar-EG-u-nu-latn" : "en-GB");

export const formatNumber = (value: number, locale: string, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(intlLocale(locale), options).format(value);

/** "A, B and C". */
export const formatList = (items: string[], locale: string) => new Intl.ListFormat(intlLocale(locale), { type: "conjunction" }).format(items);

/** A share from 0 to 1, or a dash when there is none. */
export const formatPercent = (share: number | null, locale: string) => (share === null ? "—" : formatNumber(share, locale, { style: "percent", maximumFractionDigits: 1 }));

/** "5 Mar" for a calendar day written as YYYY-MM-DD. */
export const formatDay = (day: string, locale: string) => new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

/** A month written as YYYY-MM: "Mar", or "March 2026" when `long`. */
export const formatMonth = (month: string, locale: string, length: "short" | "long" = "short") =>
  new Intl.DateTimeFormat(intlLocale(locale), { month: length, ...(length === "long" && { year: "numeric" }), timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

/** The Cairo date of a moment. */
export const formatDate = (at: string, locale: string) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeZone: "Africa/Cairo" }).format(new Date(at));

/** Piastres as "1,199 جنيه" or "EGP 239.80". */
export function formatEgp(piastres: number, locale: string): string {
  const amount = formatNumber(Math.abs(piastres) / 100, locale, { minimumFractionDigits: piastres % 100 ? 2 : 0 });
  const sign = piastres < 0 ? "-" : "";
  // The mark keeps the minus on the left of the number inside Arabic text.
  return locale.startsWith("ar") ? `${sign && `\u200e${sign}`}${amount} جنيه` : `${sign}EGP ${amount}`;
}

/** The Cairo date and time of a moment. */
export const formatMoment = (at: string, locale: string) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" }).format(new Date(at));

/** A partner's whole percentage, the same in both languages. */
export const formatRate = (percent: number) => `${percent}%`;
