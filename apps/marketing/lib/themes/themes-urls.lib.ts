import { themesOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";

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

/** hreflang map; x-default is Arabic, as on tallaby.com. */
export function themesHreflang(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(routing.locales.map((locale) => [locale, themesUrl(locale, path)])),
    "x-default": themesUrl(routing.defaultLocale, path),
  };
}
