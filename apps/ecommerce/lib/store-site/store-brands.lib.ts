/**
 * The storefront's brand pages (owner, 2026-12-02): the /brands list and the
 * catalog filtered by one brand at `/products?brand=<id>`, the same shape as
 * the category filter (`/products?category=<key>`). Pure, so the routes, the
 * catalog and the product page agree on names, keys and links.
 */

import { taxonomyName } from "@workspace/lib/i18n/taxonomy-name";

export type StoreBrandRef = { id: string; name: string; nameAr: string | null; translations?: Record<string, string> | null };

/**
 * The brand's name in the page language, falling back to the other one; in
 * another store language (F-144a) its own name, then the store's default
 * language, English and Arabic.
 */
export function storeBrandName(brand: Pick<StoreBrandRef, "name" | "nameAr" | "translations">, locale: string, storeDefault?: string): string {
  return (taxonomyName(brand, locale, storeDefault) ?? "").trim();
}

/**
 * The brand a `?brand=` value names, only when it is one of this store's
 * brands (the list `getStorefrontBrands` read for the request host's store).
 * Anything else, a brand of another store included, is ignored: undefined,
 * never an error.
 */
export function pickStoreBrand<T extends Pick<StoreBrandRef, "id">>(brands: readonly T[], key: string | undefined): T | undefined {
  if (!key) return undefined;
  return brands.find((brand) => brand.id === key);
}

/** The catalog filtered to one brand, as the category lists link theirs. */
export function storeBrandHref(brandId: string): string {
  return `/products?brand=${encodeURIComponent(brandId)}`;
}

/** The brands page path: a store page the `pages/[pageSlug]` route answers when no builder page has this slug. */
export const STORE_BRANDS_SLUG = "brands";
