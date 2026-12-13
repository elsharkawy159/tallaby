/**
 * A store category's or brand's name in a store language (ROADMAP.md F-144a).
 * `name` (English) and `nameAr` stay the Arabic and English source;
 * `translations` (0210) holds only the other languages ({ "fr": "..." }).
 * Arabic and English read exactly as before; another language reads its own
 * name, then the store's default, English and Arabic (`fallbackChain`).
 */
import { fallbackChain } from "./store-languages";

export type TaxonomyNames = {
  name: string | null | undefined;
  nameAr: string | null | undefined;
  translations?: Readonly<Record<string, unknown>> | null;
};

/**
 * Arabic and English return today's `nameAr || name` / `name || nameAr`
 * as is (an empty string stays empty, so callers' `?? fallback` behave as
 * before); another language returns null when no name in its chain has text.
 */
export function taxonomyName(names: TaxonomyNames, language: string, storeDefault: string = language): string | null | undefined {
  if (language === "ar") return names.nameAr || names.name;
  if (language === "en") return names.name || names.nameAr;
  for (const code of fallbackChain(language, storeDefault)) {
    const text = code === "ar" ? names.nameAr : code === "en" ? names.name : names.translations?.[code];
    if (typeof text === "string" && text.trim()) return text;
  }
  return null;
}
