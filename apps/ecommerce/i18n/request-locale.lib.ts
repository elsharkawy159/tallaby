import { hasLocale } from "next-intl";
import { isStoreLanguage } from "@workspace/lib/i18n/store-languages";
import { routing } from "./routing";

/**
 * next-intl formats dates and numbers with the request locale, so a code
 * `Intl` rejects would throw on every page. Registry codes are well-formed
 * ISO 639-1, so this only guards against a runtime without that tag.
 */
function isIntlLocale(code: string): boolean {
  try {
    new Intl.NumberFormat(code);
    new Intl.DateTimeFormat(code);
    return true;
  } catch {
    return false;
  }
}

/**
 * The request's locale for next-intl: Arabic or English as before; another
 * store language (ROADMAP.md F-144a) stays as it is (its messages are English
 * with that language's shared UI words on top, see messages.ts), or English
 * when `Intl` can't format it; anything else is the default (Arabic).
 */
export function resolveRequestLocale(resolved: string | undefined): string {
  if (hasLocale(routing.locales, resolved)) return resolved;
  if (isStoreLanguage(resolved)) return isIntlLocale(resolved) ? resolved : "en";
  return routing.defaultLocale;
}

/**
 * Whether the `[locale]` root segment may render at all: Arabic, English or
 * another store language (the proxy only routes a store's ready ones there).
 * Anything else is a 404 (app/[locale]/layout.tsx).
 */
export function isRenderableLocale(locale: string): boolean {
  return hasLocale(routing.locales, locale) || isStoreLanguage(locale);
}
