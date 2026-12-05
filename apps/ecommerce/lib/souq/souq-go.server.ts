/**
 * Souq's `/go` route (F-118e, docs/plans/souq-marketplace.md §7): a buy
 * button's click, on the Souq host. Looks the product up in the Souq catalog
 * on the server (listed, store eligible, never an id from the client), picks
 * the variant, signs a short-lived handoff token and sends the shopper (303,
 * new tab) to the store's `/souq/add?t=<token>`.
 *
 * Signed here, at click time, rather than in the page: the product pages are
 * ISR (cached up to 5 minutes) and the shopper picks the variant and quantity
 * after load, so a token baked into the HTML could expire before the click or
 * miss the choice, and a server action that returns a URL can't open the
 * store in a new tab without the popup blocker stepping in. A plain link to
 * this route is a top-level navigation, so the store gets its own session
 * cookies on the next hop (spec §7).
 *
 * Every refusal falls back to what Souq did before the handoff: the store's
 * product page (with the attribution and the variant), or the Souq product
 * page when there is a choice to make.
 */

import type { SouqStore } from "@workspace/lib/souq/server";
import { signSouqHandoff } from "@workspace/lib/souq/handoff";
import { souqProductHref, storePageUrl, storeProductUrl, type SouqLocale } from "./souq-links.lib";
import { souqStoreLink, souqVariantLink } from "./souq-store-link.lib";
import {
  STORE_HANDOFF_PATH,
  handoffEmpty,
  handoffRedirect,
  isCrawlerRequest,
  isCrossSiteRequest,
  isPrefetchRequest,
  parseSouqGoQuery,
} from "./souq-handoff.lib";

/** The listed product as `/go` needs it. */
export type SouqGoProduct = {
  productId: string;
  store: Pick<SouqStore, "id" | "subdomain" | "customDomain" | "defaultLocale">;
  trackStock: boolean;
  variants: { id: string; isDefault: boolean; stock: number }[];
  /** The product has customer requirements (F-91), filled on the store's page. */
  hasCustomerFields: boolean;
};

export type SouqGoDeps = {
  /** The product listed on Souq at this address, or null. */
  findProduct: (subdomain: string, slug: string, locale: SouqLocale) => Promise<SouqGoProduct | null>;
  /** The HMAC key, or null when `SOUQ_HANDOFF_SECRET` is missing (handoff off). */
  key: () => Buffer | null;
  /** Per-IP rate limit: false when this IP is over it. */
  allow: (ip: string) => boolean;
  ip: (request: Request) => string | null;
  now: () => number;
};

export async function souqGo(request: Request, locale: SouqLocale, deps: SouqGoDeps): Promise<Response> {
  if (isPrefetchRequest(request.headers)) return handoffEmpty(204);
  const target = parseSouqGoQuery(new URL(request.url).searchParams);
  if (!target) return handoffRedirect(locale === "en" ? "/en" : "/");
  const souqPage = souqProductHref(locale, target.subdomain, target.slug);
  // A crawler following the buy link: nothing signed, so it never reaches a store's cart.
  if (isCrawlerRequest(request.headers)) return handoffRedirect(souqPage);
  // A link from another site, or too many clicks from one IP: the Souq page, nothing signed.
  if (isCrossSiteRequest(request.headers)) return handoffRedirect(souqPage);
  if (!deps.allow(deps.ip(request) ?? "unknown")) return handoffRedirect(souqPage);

  let product: SouqGoProduct | null;
  try {
    product = await deps.findProduct(target.subdomain, target.slug, locale);
  } catch (error) {
    console.error("[souq-go] product lookup failed:", error);
    product = null;
  }
  if (!product) return handoffRedirect(souqPage);

  // The chosen variant must be the product's; with none chosen (a card), the seller's default with stock.
  let variantId: string | null = null;
  if (product.variants.length > 0) {
    const variant = target.variantId
      ? product.variants.find((v) => v.id === target.variantId)
      : product.variants.find((v) => v.isDefault && (!product.trackStock || v.stock > 0));
    if (!variant) return handoffRedirect(souqPage);
    variantId = variant.id;
  } else if (target.variantId) {
    return handoffRedirect(souqPage);
  }

  const storeProductPage = souqVariantLink(souqStoreLink(storeProductUrl(product.store, target.slug, locale)), variantId);
  // Customer requirements are filled on the store's own page; so is everything when the handoff is off.
  if (product.hasCustomerFields) return handoffRedirect(storeProductPage);
  const key = deps.key();
  if (!key) return handoffRedirect(storeProductPage);

  const token = signSouqHandoff(
    { storeId: product.store.id, productId: product.productId, variantId, quantity: target.quantity, buyNow: target.buyNow },
    key,
    deps.now(),
  );
  return handoffRedirect(`${storePageUrl(product.store, STORE_HANDOFF_PATH, locale)}?t=${token}`);
}
