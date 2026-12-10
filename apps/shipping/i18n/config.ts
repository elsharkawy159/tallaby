/** The shipping app's languages. Arabic is the default (CLAUDE.md rule 13). */
export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ar";

/** The cookie the language switcher writes; the proxy reads it on every request. */
export const LOCALE_COOKIE = "locale";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** The saved language, or Arabic for a missing or unknown cookie value. */
export function resolveLocale(value: string | undefined | null): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/**
 * The pathname the browser shows. Pages live under an internal `[locale]`
 * segment that the proxy adds by rewrite (the URL never shows it), so a
 * prerendered shell can see `/ar/orders` where the browser shows `/orders`.
 * Stripping the segment gives the same value on the server and the client.
 */
export function stripLocale(pathname: string): string {
  const [, first, ...rest] = pathname.split("/");
  if (!isLocale(first)) return pathname;
  return `/${rest.join("/")}`;
}
