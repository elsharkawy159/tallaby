import { docsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";

/**
 * Addresses on the docs host. A docs path has no language: "/" or
 * "/sell/shipping", with an optional "#heading". Arabic is unprefixed and
 * English lives under /en, as on tallaby.com.
 */

/** Same-host link: "/sell/shipping", "/en/sell/shipping", "/en". */
export function docsPath(locale: string, path: string): string {
  if (locale === routing.defaultLocale) return path;
  return `/${locale}${path.replace(/^\/(?=#|$)/, "")}`;
}

/** Absolute address, without a trailing slash for the home page. */
export function docsUrl(locale: string, path: string): string {
  return `${docsOrigin()}${docsPath(locale, path)}`.replace(/\/$/, "");
}

/** hreflang map; x-default is Arabic, as on tallaby.com. */
export function docsHreflang(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(routing.locales.map((locale) => [locale, docsUrl(locale, path)])),
    "x-default": docsUrl(routing.defaultLocale, path),
  };
}
