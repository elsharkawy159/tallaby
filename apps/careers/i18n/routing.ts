import { hasLocale } from "next-intl";
import { defineRouting } from "next-intl/routing";

/** Arabic without a prefix, English under /en. The address alone picks the language, as in the seller dashboard. */
export const routing = defineRouting({
  locales: ["ar", "en"],
  defaultLocale: "ar",
  localePrefix: "as-needed",
  localeDetection: false,
  localeCookie: false,
});

export type AppLocale = (typeof routing.locales)[number];

/** The language someone picked with the switch. Only `setLocale` writes it. */
export const LOCALE_COOKIE = "locale";

export const resolveLocale = (value: string | null | undefined): AppLocale => (hasLocale(routing.locales, value) ? value : routing.defaultLocale);

/** The same page's path with no language in it: /en/jobs is /jobs. */
export const withoutLocale = (path: string) => path.replace(/^\/(ar|en)(?=\/|$)/, "") || "/";

/** A path in a language, for redirects built outside the pages. */
export const localePath = (path: string, locale: AppLocale) => (locale === routing.defaultLocale ? path : `/${locale}${path === "/" ? "" : path}`);
