/**
 * Store languages on the render path (ROADMAP.md F-144a). A render context
 * keeps `locale` as Tallaby's app language (Arabic or English: number and date
 * formats, built-in words) and may carry `language`, the store content
 * language of the page; without it the page language is `locale`, as before.
 */
import {
  appLocaleFor,
  fallbackChain,
  isStoreLanguage,
  languageDir,
  type AppLocale,
  type StoreLanguage,
} from "../config/store-languages";

/** What reading a text in the page language needs of a render context. */
export type LanguageContext = { locale: AppLocale; language?: StoreLanguage; defaultLocale?: StoreLanguage };

/** The page's content language: `language`, else the app `locale`. */
export const languageOf = (ctx: LanguageContext): StoreLanguage => ctx.language ?? ctx.locale;

/** Where a missing text of the page is looked for: the page language, the store's default, English, Arabic. */
export function chainOf(ctx: LanguageContext): StoreLanguage[] {
  const language = languageOf(ctx);
  return fallbackChain(language, ctx.defaultLocale ?? language);
}

/** `locale`, `language` and `dir` of a render context for a store language. */
export function languageContext(language: StoreLanguage): { locale: AppLocale; language: StoreLanguage; dir: "rtl" | "ltr" } {
  return { locale: appLocaleFor(language), language, dir: languageDir(language) };
}

/**
 * The first non-empty string along `chain` (a plain string is the same in every
 * language). Unlike `pickLocalized` a blank-but-not-empty text is kept, so
 * Arabic and English read exactly as the `a || b` they replace.
 */
export function firstText(value: unknown, chain: readonly StoreLanguage[]): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const record = value as Record<string, unknown>;
  for (const language of chain) {
    const text = Object.hasOwn(record, language) ? record[language] : undefined;
    if (typeof text === "string" && text) return text;
  }
  return "";
}

/**
 * The texts of a stored `{ [language]: text }` map, each cleaned by `clean`
 * (empty results dropped): Arabic and English first, as before, then any
 * other store language in the stored order. Unknown keys are dropped.
 */
export function cleanLanguageTexts(value: unknown, clean: (text: unknown) => string): Partial<Record<StoreLanguage, string>> {
  const out: Partial<Record<StoreLanguage, string>> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  const raw = value as Record<string, unknown>;
  for (const language of ["ar", "en", ...Object.keys(raw)]) {
    if (!isStoreLanguage(language) || Object.hasOwn(out, language) || !Object.hasOwn(raw, language)) continue;
    const text = clean(raw[language]);
    if (text) out[language] = text;
  }
  return out;
}
