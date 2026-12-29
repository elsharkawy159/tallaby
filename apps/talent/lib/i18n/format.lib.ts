/** English digits in both languages, as everywhere in Tallaby. */
const intlLocale = (locale: string) => (locale.startsWith("ar") ? "ar-EG-u-nu-latn" : "en-GB");

export const formatNumber = (value: number, locale: string, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(intlLocale(locale), options).format(value);

/** A share from 0 to 1, or a dash when there is none. */
export const formatPercent = (share: number | null, locale: string) => (share === null ? "—" : formatNumber(share, locale, { style: "percent", maximumFractionDigits: 1 }));

/** "5 Mar" for a calendar day written as YYYY-MM-DD. */
export const formatDay = (day: string, locale: string) => new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

/** "March 2027" */
export const formatMonth = (at: string, locale: string) => new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric", timeZone: "Africa/Cairo" }).format(new Date(at));

/** The Cairo date of a moment. */
export const formatDate = (at: string, locale: string) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeZone: "Africa/Cairo" }).format(new Date(at));

/** "14:05" in Cairo. */
export const formatTime = (at: string, locale: string) => new Intl.DateTimeFormat(intlLocale(locale), { hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" }).format(new Date(at));
