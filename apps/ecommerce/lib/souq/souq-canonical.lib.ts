/**
 * The canonical of a Souq product page (F-118g B4; audit (c), M3): exactly the
 * URL the store's own product page declares as its canonical for that product
 * and language, so there is never a canonical chain (an Arabic-only store's
 * `/en/p/...` names the store's Arabic URL, as the store's `/en/products/...`
 * does). Both come from `storeAlternates` (lib/store-seo/store-seo.lib.ts). Pure.
 */

import { storeAlternates, type StoreLocale, type StoreMetadataInput } from "@/lib/store-seo/store-seo.lib";
import type { SouqLocale } from "./souq-links.lib";

export type SouqCanonicalStore = Pick<StoreMetadataInput, "subdomain" | "customDomain" | "supportedLocales" | "defaultLocale">;

/**
 * The product's path per language, by the rule of the store product page's
 * `loadStoreProductPaths`: a language's own slug when it opens this very
 * product in the store (`opensThisProduct`), else no path for that language;
 * none at all → the slug the page was opened with, in the page's language.
 */
export function souqStoreProductPaths(
  slugs: Partial<Record<StoreLocale, { slug: string | null; opensThisProduct: boolean }>>,
  slug: string,
  locale: SouqLocale,
): Partial<Record<StoreLocale, string>> {
  const paths: Partial<Record<StoreLocale, string>> = {};
  for (const l of ["ar", "en"] as const) {
    const own = slugs[l];
    if (own?.slug && own.opensThisProduct) paths[l] = `/products/${encodeURIComponent(own.slug)}`;
  }
  return Object.keys(paths).length ? paths : { [locale]: `/products/${slug}` };
}

/** The store page's own canonical for these paths in this language. */
export function souqProductCanonical(
  store: SouqCanonicalStore,
  locale: SouqLocale,
  paths: Partial<Record<StoreLocale, string>>,
): string {
  return storeAlternates(store, locale, paths).canonical;
}
