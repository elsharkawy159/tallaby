/**
 * Links and request checks for Tallaby Souq's cart handoff (F-118e,
 * docs/plans/souq-marketplace.md §7). Pure and client-safe.
 *
 * Souq's buy buttons point at Souq's own `/go` route with the product's Souq
 * address (store subdomain + slug), the chosen variant, the quantity and Buy
 * now. `/go` looks the product up in the Souq catalog on the server (listed,
 * store eligible), signs a short-lived token and sends the shopper to the
 * store's `/souq/add?t=<token>`, whose page posts back and adds it to that
 * store's cart. The client never sends a store or seller id. Crawlers follow
 * these links (`nofollow` or not), so both routes refuse them.
 */

import { souqHref, type SouqLocale } from "./souq-links.lib";
import { SOUQ_STORE_LINK_PARAMS } from "./souq-store-link.lib";

export const SOUQ_GO_PATH = "/go";
/** The store route the token is spent on (`lib/storefront-routing.ts`). */
export const STORE_HANDOFF_PATH = "/souq/add";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUBDOMAIN_RE = /^[a-z0-9-]{1,63}$/;
const MAX_QUANTITY = 99;

export type SouqGoTarget = {
  subdomain: string;
  slug: string;
  /** The chosen variant; null = the product has none, or the seller's default (a card). */
  variantId: string | null;
  quantity: number;
  buyNow: boolean;
};

/** Souq's `/go` link for a buy button (Buy now, Add to cart, a card's add button). */
export function souqHandoffHref(locale: SouqLocale, target: SouqGoTarget): string {
  const params = new URLSearchParams({ s: target.subdomain, p: target.slug });
  if (target.variantId) params.set("v", target.variantId);
  params.set("q", String(clampQuantity(target.quantity)));
  if (target.buyNow) params.set("buy", "1");
  return souqHref(locale, SOUQ_GO_PATH, params);
}

function clampQuantity(value: number): number {
  return Number.isInteger(value) ? Math.min(Math.max(value, 1), MAX_QUANTITY) : 1;
}

/** `/go`'s query, or null when it can't name a product. A bad quantity becomes 1. */
export function parseSouqGoQuery(params: URLSearchParams): SouqGoTarget | null {
  const subdomain = (params.get("s") ?? "").trim().toLowerCase();
  const slug = (params.get("p") ?? "").trim();
  if (!SUBDOMAIN_RE.test(subdomain) || slug === "" || slug.length > 300) return null;
  const rawVariant = params.get("v");
  if (rawVariant !== null && !UUID_RE.test(rawVariant)) return null;
  const rawQuantity = params.get("q");
  const quantity = rawQuantity !== null && /^\d{1,3}$/.test(rawQuantity) ? clampQuantity(Number(rawQuantity)) : 1;
  return {
    subdomain,
    slug,
    variantId: rawVariant ? rawVariant.toLowerCase() : null,
    quantity,
    buyNow: params.get("buy") === "1",
  };
}

/** `ref=souq&utm_source=tallaby_souq&utm_medium=marketplace` (B4's attribution, captured by F-26a). */
export function souqAttributionQuery(): string {
  return new URLSearchParams(SOUQ_STORE_LINK_PARAMS).toString();
}

type HeaderReader = { get(name: string): string | null };

/** A browser prefetch or prerender, which must never spend a token or sign one. */
export function isPrefetchRequest(headers: HeaderReader): boolean {
  const purpose = `${headers.get("sec-purpose") ?? ""} ${headers.get("purpose") ?? ""} ${headers.get("x-moz") ?? ""}`.toLowerCase();
  return purpose.includes("prefetch") || purpose.includes("prerender");
}

/**
 * A navigation that started on another site (`Sec-Fetch-Site: cross-site`).
 * `/go` signs only for Souq's own pages, so a link on another site can't make
 * it fill a shopper's cart. Browsers without the header are let through.
 */
export function isCrossSiteRequest(headers: HeaderReader): boolean {
  const site = headers.get("sec-fetch-site");
  return site !== null && site !== "same-origin" && site !== "none";
}

/**
 * Crawlers, link previews and headless browsers by name, plus any user agent
 * with a contact address (`+https://…`), which only crawlers have. In-app
 * browsers (FBAN/FBAV, Instagram, TikTok) match none of these.
 */
const CRAWLER_RE =
  /bot|crawl|spider|slurp|meta-external|facebookexternalhit|facebookcatalog|mediapartners|googleother|google-inspectiontool|headless|phantomjs|puppeteer|playwright|\+https?:\/\//;
/** HTTP libraries and WhatsApp's link preview: the whole user agent starts with the name, never "Mozilla/5.0". */
const HTTP_CLIENT_RE =
  /^(?:whatsapp|curl|wget|python|aiohttp|httpx|go-http-client|okhttp|axios|node|undici|got|java|libwww|scrapy|ruby|apache-httpclient|guzzlehttp|postmanruntime|php)\b/;

/**
 * A crawler or script rather than a shopper's browser, by its user agent (none
 * at all counts). It must never create a guest or a cart: on 2026-12-04 Meta's
 * crawler followed the buy links and made ~1,800 carts in a day.
 */
export function isCrawlerRequest(headers: HeaderReader): boolean {
  // Cubot is a phone maker. (No lookbehind: this file also runs in older Safari.)
  const agent = (headers.get("user-agent") ?? "").trim().toLowerCase().replace(/cubot/g, "");
  return agent === "" || CRAWLER_RE.test(agent) || HTTP_CLIENT_RE.test(agent);
}

/** Headers on every handoff response: never cached, never indexed. */
export const HANDOFF_RESPONSE_HEADERS: Readonly<Record<string, string>> = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

/** A 303 to `location` (absolute, or a path on this host) with the handoff headers. */
export function handoffRedirect(location: string, extraHeaders?: Record<string, string>): Response {
  return new Response(null, { status: 303, headers: { ...HANDOFF_RESPONSE_HEADERS, Location: location, ...extraHeaders } });
}

/** A response with no body (prefetch 204, unknown host 404) and the handoff headers. */
export function handoffEmpty(status: 204 | 404): Response {
  return new Response(null, { status, headers: HANDOFF_RESPONSE_HEADERS });
}
