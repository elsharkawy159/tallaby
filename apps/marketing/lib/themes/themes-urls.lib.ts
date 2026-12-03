import { themesOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";
import { DASHBOARD_URL } from "@/lib/marketing/site.lib";

/**
 * Addresses on the themes host, with the rules of lib/docs/docs-urls.lib.ts.
 * A themes path has no language: "/", "/themes/vella" or "/collections/new".
 * Arabic is unprefixed and English lives under /en.
 */

/** Same-host link: "/themes/vella", "/en/themes/vella", "/en". */
export function themesPath(locale: string, path: string): string {
  if (locale === routing.defaultLocale) return path;
  return `/${locale}${path.replace(/^\/(?=#|$)/, "")}`;
}

/** Absolute address, without a trailing slash for the home page. */
export function themesUrl(locale: string, path: string): string {
  return `${themesOrigin()}${themesPath(locale, path)}`.replace(/\/$/, "");
}

/** Is a path that tallaby.com's own lists link to ("/themes", "/collections/fashion") a page of the themes host? tallaby.com has none with these names. */
export const isThemesPath = (path: string): boolean => /^\/(themes|collections)(\/|\?|$)/.test(path);

/** hreflang map; x-default is Arabic, as on tallaby.com. */
export function themesHreflang(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(routing.locales.map((locale) => [locale, themesUrl(locale, path)])),
    "x-default": themesUrl(routing.defaultLocale, path),
  };
}

/** A dashboard page in the visitor's language: "login", "signup", "themes/use?theme=vella". */
export function dashboardUrl(locale: string, path: string): string {
  return `${DASHBOARD_URL}${locale === routing.defaultLocale ? "" : `${locale}/`}${path}`;
}

/** "Use this theme": the dashboard page that puts the theme, as its screenshot shows it, in the seller's store. */
export function useThemeHref(locale: string, entry: { id: string; edition: string | null }): string {
  const params = new URLSearchParams({ theme: entry.id, ...(entry.edition && { edition: entry.edition }) });
  return dashboardUrl(locale, `themes/use?${params}`);
}
