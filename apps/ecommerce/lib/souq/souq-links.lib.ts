/**
 * Links for Tallaby Souq pages (F-118d). Pure and client-safe: Souq links are
 * public paths (`/c/<slug>`, `/en/c/<slug>`), never `/souq-site/...`.
 */

import { storeLocalePath, storeUrl } from "@workspace/lib/storefront";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import { DASHBOARD_URL } from "@/lib/marketing/site.lib";
import { PRODUCT_IMAGE_FALLBACK } from "@/lib/utils";

export type SouqLocale = "ar" | "en";

/** Arabic is the unprefixed default; English lives under `/en`. */
export function souqHref(locale: SouqLocale, path: string, params?: URLSearchParams): string {
  const rest = path === "/" ? "" : path;
  const base = `${locale === "en" ? "/en" : ""}${rest}` || "/";
  const query = params?.toString();
  return query ? `${base}?${query}` : base;
}

export function souqCategoryHref(locale: SouqLocale, slug: string): string {
  return souqHref(locale, `/c/${encodeURIComponent(slug)}`);
}

export function souqStoreHref(locale: SouqLocale, subdomain: string): string {
  return souqHref(locale, `/s/${encodeURIComponent(subdomain)}`);
}

export function souqProductHref(locale: SouqLocale, subdomain: string, slug: string): string {
  return souqHref(locale, `/p/${encodeURIComponent(subdomain)}/${encodeURIComponent(slug)}`);
}

/** The product's own page on the seller's store (the canonical URL, D3). */
export function storeProductUrl(
  store: { subdomain: string; customDomain: string | null; defaultLocale: string },
  slug: string,
  locale: SouqLocale,
): string {
  const path = storeLocalePath(locale, `/products/${encodeURIComponent(slug)}`, store.defaultLocale);
  return `${storeUrl(store.subdomain, store.customDomain)}${path}`;
}

/** The same public URL and fallback the store product cards use. */
export function souqImageUrl(imageKey: string | null): string {
  if (!imageKey) return PRODUCT_IMAGE_FALLBACK;
  return getPublicUrl(imageKey, "products");
}

/** Seller sign-up, from the marketing site's dashboard URL constant. */
export const SELL_ON_TALLABY_URL = `${DASHBOARD_URL}signup`;
