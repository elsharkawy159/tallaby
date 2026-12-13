import { isStoreLanguage } from "@workspace/lib/i18n/store-languages";
import { loadStorefrontUiWords } from "@workspace/lib/i18n/storefront-ui/server";
import { deepMergeMessages, nestStorefrontWords, type Messages } from "./merge-messages.lib";

/**
 * This app's strings. tallaby.com's are in apps/marketing/messages/marketing.
 *
 * Arabic and English load their own file, as always. Any other store language
 * (ROADMAP.md F-144a) loads English with the shared storefront UI words of
 * that language on top (`msg.*` keys of `loadStorefrontUiWords`), so a string
 * with no translation, or a language that isn't ready, shows English.
 */
export async function loadBaseMessages(locale: string): Promise<Messages> {
  if (locale === "ar" || locale === "en") return (await import(`../messages/${locale}.json`)).default as Messages;
  // Same file and cast as the Arabic/English path (a literal path is typed, so go through unknown).
  const english = (await import("../messages/en.json")).default as unknown as Messages;
  if (!isStoreLanguage(locale)) return english;
  return deepMergeMessages(english, nestStorefrontWords(english, await loadStorefrontUiWords(locale)));
}
