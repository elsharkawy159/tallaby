"use server";

import {
  getProductIdBySlug,
  getProductIdBySlugInChain,
  getProductSlugForLocaleStrict,
} from "@/lib/product-translations";
import { getRequestStoreSubdomain, getStorefrontBySubdomain } from "@/lib/storefront.server";
import { isSwitchOn } from "@/lib/platform-switches.server";
import { fallbackChain, isStoreLanguage } from "@workspace/lib/i18n/store-languages";

const isAppLocale = (code: string): code is "ar" | "en" => code === "ar" || code === "en";

/**
 * Resolves the equivalent product slug in another locale, for the language
 * switcher on a product detail page (product slugs differ per locale, so a
 * plain locale-prefix swap doesn't work there). Returns null when the
 * product has no real translation in the target locale — callers should
 * fall back to a locale-appropriate listing page in that case.
 *
 * Arabic ↔ English works exactly as before. With another store language
 * (ROADMAP.md F-144a) on either side, the slug is looked up through the
 * language fallback chain: the current page's slug may be its default
 * language's, and a product with no row in the target language links to the
 * slug the target page would show (target → store default → en → ar).
 *
 * On a store host the slug is looked up in that store (its seller before the
 * catalog split), and the store comes from the request host, never from the client.
 */
export async function resolveProductSlugForLocale(
  slug: string,
  targetLocale: string,
  fromLocale?: string
): Promise<string | null> {
  if (!isStoreLanguage(targetLocale)) return null;
  // The slug belongs to the page being switched away from — the other locale
  // when not told (the Arabic/English toggle).
  const currentLocale = fromLocale && isStoreLanguage(fromLocale) ? fromLocale : targetLocale === "en" ? "ar" : "en";
  const subdomain = await getRequestStoreSubdomain();
  const store = subdomain ? await getStorefrontBySubdomain(subdomain) : null;
  if (subdomain && !store) return null;
  const scope = store
    ? { sellerId: store.id, storeId: store.storeId, catalogSplit: await isSwitchOn("stores_catalog_split") }
    : undefined;

  if (isAppLocale(targetLocale) && isAppLocale(currentLocale)) {
    const productId = await getProductIdBySlug(slug, currentLocale, scope);
    if (!productId) return null;

    const targetSlug = await getProductSlugForLocaleStrict(productId, targetLocale);
    if (!targetSlug) return null;

    // Slugs aren't unique: if another product owns targetSlug in that locale,
    // the link would open that product instead — fall back to the listing.
    const owner = await getProductIdBySlug(targetSlug, targetLocale, scope);
    return owner === productId ? targetSlug : null;
  }

  const storeDefault = store?.defaultLocale ?? "ar";
  const productId = await getProductIdBySlugInChain(slug, fallbackChain(currentLocale, storeDefault), scope);
  if (!productId) return null;
  const targetChain = fallbackChain(targetLocale, storeDefault);
  for (const locale of targetChain) {
    const targetSlug = await getProductSlugForLocaleStrict(productId, locale);
    if (!targetSlug) continue;
    // Same guard as above: the slug must open this product in the target language.
    const owner = await getProductIdBySlugInChain(targetSlug, targetChain, scope);
    return owner === productId ? targetSlug : null;
  }
  return null;
}
