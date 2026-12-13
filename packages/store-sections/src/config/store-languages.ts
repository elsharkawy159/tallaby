/**
 * The languages a store's content can be in (ROADMAP.md F-144a): every
 * current ISO 639-1 code. Pure and edge-safe (only `Intl`). `AppLocale` is the
 * language of Tallaby's own apps and stays Arabic or English.
 */

/** All 183 current ISO 639-1 codes, sorted (withdrawn ones such as "bh", "iw", "in", "ji", "sh" are not here). */
export const STORE_LANGUAGE_CODES = [
  "aa", "ab", "ae", "af", "ak", "am", "an", "ar", "as", "av", "ay", "az",
  "ba", "be", "bg", "bi", "bm", "bn", "bo", "br", "bs",
  "ca", "ce", "ch", "co", "cr", "cs", "cu", "cv", "cy",
  "da", "de", "dv", "dz",
  "ee", "el", "en", "eo", "es", "et", "eu",
  "fa", "ff", "fi", "fj", "fo", "fr", "fy",
  "ga", "gd", "gl", "gn", "gu", "gv",
  "ha", "he", "hi", "ho", "hr", "ht", "hu", "hy", "hz",
  "ia", "id", "ie", "ig", "ii", "ik", "io", "is", "it", "iu",
  "ja", "jv",
  "ka", "kg", "ki", "kj", "kk", "kl", "km", "kn", "ko", "kr", "ks", "ku", "kv", "kw", "ky",
  "la", "lb", "lg", "li", "ln", "lo", "lt", "lu", "lv",
  "mg", "mh", "mi", "mk", "ml", "mn", "mr", "ms", "mt", "my",
  "na", "nb", "nd", "ne", "ng", "nl", "nn", "no", "nr", "nv", "ny",
  "oc", "oj", "om", "or", "os",
  "pa", "pi", "pl", "ps", "pt",
  "qu",
  "rm", "rn", "ro", "ru", "rw",
  "sa", "sc", "sd", "se", "sg", "si", "sk", "sl", "sm", "sn", "so", "sq", "sr", "ss", "st", "su", "sv", "sw",
  "ta", "te", "tg", "th", "ti", "tk", "tl", "tn", "to", "tr", "ts", "tt", "tw", "ty",
  "ug", "uk", "ur", "uz",
  "ve", "vi", "vo",
  "wa", "wo",
  "xh",
  "yi", "yo",
  "za", "zh", "zu",
] as const;

/** A store content language. */
export type StoreLanguage = (typeof STORE_LANGUAGE_CODES)[number];

/** The language of Tallaby's own apps (dashboard, emails, WhatsApp, push…). */
export type AppLocale = "ar" | "en";

/** Languages written right to left. */
const RTL_LANGUAGES: ReadonlySet<string> = /* @__PURE__ */ new Set(["ar", "fa", "he", "ur", "ps", "sd", "ug", "yi", "dv", "ks"]);

/** The languages a store's default can be, until F-144b. */
export const DEFAULT_CAPABLE_LANGUAGES = ["ar", "en"] as const satisfies readonly StoreLanguage[];

// Pure, so a client bundle that imports this module and uses none of it drops the list.
const CODES: ReadonlySet<string> = /* @__PURE__ */ new Set(STORE_LANGUAGE_CODES);

/** Withdrawn ISO 639-1 codes still sent by older systems. */
const LEGACY_ALIASES: Readonly<Record<string, StoreLanguage>> = { iw: "he", in: "id", ji: "yi" };

export function isStoreLanguage(value: unknown): value is StoreLanguage {
  return typeof value === "string" && CODES.has(value);
}

/** "FR", "fr-CA", "fr_CA" → "fr"; legacy "iw"/"in"/"ji" → "he"/"id"/"yi"; anything else → null. */
export function normalizeLanguage(value: unknown): StoreLanguage | null {
  if (typeof value !== "string") return null;
  const primary = value.trim().split(/[-_]/, 1)[0]!.toLowerCase();
  const code = LEGACY_ALIASES[primary] ?? primary;
  return isStoreLanguage(code) ? code : null;
}

export function languageDir(code: string): "rtl" | "ltr" {
  const language = normalizeLanguage(code);
  return language && RTL_LANGUAGES.has(language) ? "rtl" : "ltr";
}

/** The Intl tag for numbers and dates: Egypt's region for Arabic and English, as today. */
export function languageIntlTag(code: StoreLanguage): string {
  if (code === "ar") return "ar-EG";
  if (code === "en") return "en-EG";
  return code;
}

/** The language's name, written in `inLocale` (its own name by default); the code when the runtime can't tell. */
export function languageName(code: StoreLanguage, inLocale: string = code): string {
  if (typeof Intl === "undefined" || typeof Intl.DisplayNames !== "function") return code;
  try {
    return new Intl.DisplayNames([inLocale], { type: "language", fallback: "code" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Where a missing text is looked for: the language asked, the store's default, then English, then Arabic. */
export function fallbackChain(target: string, storeDefault: string): StoreLanguage[] {
  const chain: StoreLanguage[] = [];
  for (const candidate of [target, storeDefault, "en", "ar"]) {
    const language = normalizeLanguage(candidate);
    if (language && !chain.includes(language)) chain.push(language);
  }
  return chain;
}

/** The Tallaby app language for a store language: Arabic for Arabic, else English. */
export function appLocaleFor(code: string): AppLocale {
  return normalizeLanguage(code) === "ar" ? "ar" : "en";
}

/** A localized value: a plain string, or a partial map by language code. */
export type LocalizedValue = string | Partial<Record<StoreLanguage, string>> | null | undefined;

/** The first non-blank text along `chain`; a plain string is the same in every language; "" when none. */
export function pickLocalized(value: LocalizedValue, chain: readonly StoreLanguage[]): string {
  if (typeof value === "string") return value.trim() ? value : "";
  if (!value || typeof value !== "object") return "";
  for (const language of chain) {
    const text = Object.hasOwn(value, language) ? value[language] : undefined;
    if (typeof text === "string" && text.trim()) return text;
  }
  return "";
}
