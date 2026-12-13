import type { RenderContext } from "@workspace/store-sections/render";
import { appLocaleFor, isStoreLanguage, languageDir, type StoreLanguage } from "@workspace/lib/i18n/store-languages";

/** The language part of a builder render context. */
export type RenderLanguage = Pick<RenderContext, "locale" | "dir" | "language" | "defaultLocale" | "uiText">;

/** Whether `locale` is a store language other than Arabic and English (F-144a): only these get `language`, `defaultLocale` and `uiText`. */
export const isExtraStoreLanguage = (locale: string): locale is StoreLanguage => locale !== "ar" && locale !== "en" && isStoreLanguage(locale);

/** The words of `loadStorefrontUiWords` a render context reads (`section.*`, `liquid.*`); the app's own `msg.*` words stay out. */
export function renderUiText(words: Readonly<Record<string, string>> | null | undefined): Record<string, string> | undefined {
  if (!words) return undefined;
  const out: Record<string, string> = {};
  for (const [key, text] of Object.entries(words)) {
    if ((key.startsWith("section.") || key.startsWith("liquid.")) && typeof text === "string" && text) out[key] = text;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * A storefront page's render language (ROADMAP.md F-144a). Arabic and English
 * (and any other value) give exactly today's `{ locale, dir }`. Another store
 * language keeps `locale` as the app language (`appLocaleFor`: number and date
 * formats, built-in words), sets `language` and its `dir` (Persian and Urdu are
 * rtl), the store's default as the next language of every text, and that
 * language's shared UI words.
 */
export function storeRenderLanguage(locale: string, storeDefault: string, words?: Readonly<Record<string, string>> | null): RenderLanguage {
  if (!isExtraStoreLanguage(locale)) return { locale: locale === "en" ? "en" : "ar", dir: locale === "en" ? "ltr" : "rtl" };
  const uiText = renderUiText(words);
  return {
    locale: appLocaleFor(locale),
    language: locale,
    dir: languageDir(locale),
    ...(isStoreLanguage(storeDefault) && { defaultLocale: storeDefault }),
    ...(uiText && { uiText }),
  };
}
