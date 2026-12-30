/** English digits in both languages, as everywhere in Tallaby. */
const intlLocale = (locale: string) => (locale.startsWith("ar") ? "ar-EG-u-nu-latn" : "en-GB");

export const formatNumber = (value: number, locale: string, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(intlLocale(locale), options).format(value);

/** The Cairo date of a moment. */
export const formatDate = (at: string, locale: string) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeZone: "Africa/Cairo" }).format(new Date(at));
