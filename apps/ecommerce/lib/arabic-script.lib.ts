import { normalizeLanguage } from "@workspace/lib/i18n/store-languages";

/**
 * Store languages written in the Arabic script (ROADMAP.md F-144a): they need
 * the Arabic font. Hebrew, Yiddish and Dhivehi are right to left too but not
 * Arabic script (direction only); Kurdish is mostly written in Latin here.
 */
const ARABIC_SCRIPT_LANGUAGES: ReadonlySet<string> = new Set(["ar", "fa", "ur", "ps", "sd", "ug", "ks"]);

export function usesArabicScript(locale: string): boolean {
  const language = normalizeLanguage(locale);
  return language !== null && ARABIC_SCRIPT_LANGUAGES.has(language);
}
