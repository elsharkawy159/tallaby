/**
 * The store host's `/souq/add?t=<token>` route (F-118e,
 * docs/plans/souq-marketplace.md §7): spends a token signed by Souq's `/go`.
 *
 * Souq opens it with a GET, because the store's session cookies (the
 * shopper's cart) are only sent on a top-level navigation. The GET NEVER adds:
 * crawlers follow links, and each visit would make a guest and a cart. It
 * answers a small page (souq-handoff-page.lib.ts) that posts to the same
 * address, now from the store's own origin, so the cookies go along.
 *
 * Both check for a crawler, the token (signature, version, expiry) and that
 * its store is the one of the request HOST (rule 5, never the token alone).
 * The POST also refuses another site, checks that the store is online and that
 * the product is this seller's; then calls the store page's own `addToCart`, which adds to the
 * host's cart and checks the store shows the product, the variant is the
 * product's, stock, the minimum quantity, customer requirements and bundles.
 * Success: on to the store's cart, or checkout for Buy now, with the Souq
 * attribution (`ref=souq&utm_source=tallaby_souq&utm_medium=marketplace`),
 * which is also kept in the F-26a campaign cookie when the shopper has none,
 * so a Buy now order (checkout never loads the capture script) carries it in
 * `orders.metadata.utm`. Anything else: the store's product page (or its home
 * when the product can't be named), adding nothing. "On to" is JSON
 * `{ location }` for the page's script, a 303 for its form.
 */

import { verifySouqHandoff } from "@workspace/lib/souq/handoff";
import {
  CAMPAIGN_COOKIE,
  CAMPAIGN_COOKIE_MAX_AGE_SECONDS,
  encodeCampaignCookie,
  parseCampaignTouch,
} from "@workspace/lib/campaigns/utm";
import {
  handoffEmpty,
  handoffRedirect,
  HANDOFF_RESPONSE_HEADERS,
  isCrawlerRequest,
  isCrossSiteRequest,
  isPrefetchRequest,
  souqAttributionQuery,
} from "./souq-handoff.lib";
import { souqOrigin } from "@workspace/lib/storefront/platform-hosts";
import { souqHandoffPage, type SouqHandoffTexts } from "./souq-handoff-page.lib";
import type { SouqLocale } from "./souq-links.lib";

/** The token is in this route's URL: the next page is not told it (a store's analytics reads document.referrer). */
function redirect(location: string, extraHeaders?: Record<string, string>): Response {
  return handoffRedirect(location, { "Referrer-Policy": "no-referrer", ...extraHeaders });
}

export type HandoffStore = {
  storeId: string;
  /** The owning seller (`sellers.id`). */
  sellerId: string;
  subdomain: string;
  defaultLocale: SouqLocale;
  /** Not published, or offline for billing: takes no orders. */
  offline: boolean;
};

export type HandoffProduct = { slug: string; hasVariants: boolean };

export type CartHandoffDeps = {
  key: () => Buffer | null;
  /** The store of the request HOST, or null on an unknown host. */
  hostStore: () => Promise<HandoffStore | null>;
  /** The product when it is this seller's and not in Trash, with its slug in `locale`. */
  product: (store: HandoffStore, productId: string, locale: SouqLocale) => Promise<HandoffProduct | null>;
  /** The store page's `addToCart`, on the host's cart. */
  addToCart: (input: { productId: string; variantId?: string; quantity: number }) => Promise<{ success: boolean; error?: string }>;
  allow: (ip: string) => boolean;
  ip: (request: Request) => string | null;
  now: () => number;
  /** The waiting page's words, in the route's language. */
  texts: () => Promise<SouqHandoffTexts>;
};

function hasCookie(request: Request, name: string): boolean {
  return (request.headers.get("cookie") ?? "").split(";").some((part) => part.trim().startsWith(`${name}=`));
}

/**
 * A post that doesn't come from this store's own page. Browsers without
 * `Sec-Fetch-Site` are judged by `Origin`, which is "null" under no-referrer.
 */
function isForeignPost(headers: Headers): boolean {
  if (headers.get("sec-fetch-site")) return isCrossSiteRequest(headers);
  const origin = headers.get("origin");
  if (!origin || origin === "null") return false;
  return !URL.canParse(origin) || new URL(origin).host !== headers.get("host");
}

/** The F-26a first-touch cookie for a Souq visit, or null when the shopper already has one. */
function campaignCookie(request: Request, landingPath: string, now: number): string | null {
  if (hasCookie(request, CAMPAIGN_COOKIE)) return null;
  const url = new URL(request.url);
  const touch = parseCampaignTouch({
    search: `?${souqAttributionQuery()}`,
    pathname: landingPath,
    // The post comes from the store's own page; the visit itself always starts on Souq (`/go` signs for no one else).
    referrer: `${souqOrigin()}/`,
    ownHost: url.hostname,
    now: new Date(now),
  });
  const value = touch ? encodeCampaignCookie(touch) : null;
  if (!value) return null;
  const secure = url.protocol === "https:" ? "; Secure" : "";
  return `${CAMPAIGN_COOKIE}=${value}; Max-Age=${CAMPAIGN_COOKIE_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure}`;
}

export async function souqCartHandoff(
  request: Request,
  route: { subdomain: string; locale: SouqLocale },
  deps: CartHandoffDeps,
): Promise<Response> {
  if (isPrefetchRequest(request.headers)) return handoffEmpty(204);
  const store = await deps.hostStore();
  // The host must be this route's store (the proxy rewrites it from the host; never another path in).
  if (!store || store.subdomain !== route.subdomain) return handoffEmpty(404);

  // Paths in the language the shopper came in: unprefixed when it is the store's default.
  const prefix = route.locale === store.defaultLocale ? "" : `/${route.locale}`;
  const attribution = souqAttributionQuery();
  const home = `${prefix || "/"}?${attribution}`;
  if (isCrawlerRequest(request.headers)) return redirect(prefix || "/");

  const isPost = request.method === "POST";
  // `location` is always one of this store's own paths, built here.
  const goTo = (location: string, cookie?: string | null): Response => {
    const extra: Record<string, string> = cookie ? { "Set-Cookie": cookie } : {};
    if (!isPost || !request.headers.get("accept")?.includes("application/json")) return redirect(location, extra);
    return Response.json({ location }, { headers: { ...HANDOFF_RESPONSE_HEADERS, "Referrer-Policy": "no-referrer", ...extra } });
  };

  if (isPost && (isForeignPost(request.headers) || !deps.allow(deps.ip(request) ?? "unknown"))) return goTo(home);
  const key = deps.key();
  if (!key) return goTo(home);
  const check = verifySouqHandoff(new URL(request.url).searchParams.get("t"), key, deps.now());
  if (!check.ok || check.handoff.storeId !== store.storeId.toLowerCase()) return goTo(home);
  if (!isPost) {
    return new Response(souqHandoffPage(route.locale, await deps.texts()), {
      headers: { ...HANDOFF_RESPONSE_HEADERS, "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "no-referrer" },
    });
  }
  const handoff = check.handoff;

  let product: HandoffProduct | null;
  try {
    product = await deps.product(store, handoff.productId, route.locale);
  } catch (error) {
    console.error("[souq-handoff] product lookup failed:", error);
    product = null;
  }
  if (!product) return goTo(home);

  const productQuery = new URLSearchParams(attribution);
  if (handoff.variantId) productQuery.set("variant", handoff.variantId);
  const productPage = `${prefix}/products/${encodeURIComponent(product.slug)}?${productQuery.toString()}`;
  // Offline: the product page shows the store's offline page. A product with variants needs one named.
  if (store.offline || (product.hasVariants && !handoff.variantId)) return goTo(productPage);

  let added = false;
  try {
    const result = await deps.addToCart({
      productId: handoff.productId,
      ...(handoff.variantId ? { variantId: handoff.variantId } : {}),
      quantity: handoff.quantity,
    });
    added = result.success === true;
  } catch (error) {
    console.error("[souq-handoff] addToCart failed:", error);
  }
  // Out of stock, below the minimum, needs customer input, not in this store…: the store's page explains.
  if (!added) return goTo(productPage);

  const target = `${prefix}${handoff.buyNow ? "/cart/checkout" : "/cart"}`;
  return goTo(`${target}?${attribution}`, campaignCookie(request, target, deps.now()));
}
