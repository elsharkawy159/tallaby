import { docsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing, type AppLocale } from "@/i18n/routing";

/**
 * Addresses on the docs host. A docs path has no language: "/" or
 * "/sell/shipping", with an optional "#heading". English is unprefixed and
 * Arabic lives under /ar (owner, 2026-12-03): the opposite of tallaby.com.
 */
export const DOCS_DEFAULT_LOCALE = "en" satisfies AppLocale;

/** Same-host link: "/sell/shipping", "/ar/sell/shipping", "/ar". */
export function docsPath(locale: string, path: string): string {
  if (locale === DOCS_DEFAULT_LOCALE) return path;
  return `/${locale}${path.replace(/^\/(?=#|$)/, "")}`;
}

/** Absolute address, without a trailing slash for the home page. */
export function docsUrl(locale: string, path: string): string {
  return `${docsOrigin()}${docsPath(locale, path)}`.replace(/\/$/, "");
}

/**
 * The Markdown twin of a docs page. The home page's twin is the index at
 * /llms.txt (Arabic: /llms-ar.txt), always unprefixed: /ar/llms.txt is a 404.
 */
export function docsMarkdownUrl(locale: string, path: string): string {
  if (path === "/") return `${docsOrigin()}/${locale === DOCS_DEFAULT_LOCALE ? "llms" : `llms-${locale}`}.txt`;
  return `${docsUrl(locale, path)}.md`;
}

/** hreflang map; x-default is English. */
export function docsHreflang(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(routing.locales.map((locale) => [locale, docsUrl(locale, path)])),
    "x-default": docsUrl(DOCS_DEFAULT_LOCALE, path),
  };
}
