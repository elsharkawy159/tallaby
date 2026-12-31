import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import {
  hostnameOf,
  isLocalHost,
  isMarketplaceHost,
  isPlatformHost,
  legacyStoreSubdomainFromHost,
  storeSubdomainFromHost,
} from "@workspace/lib/storefront";
import { isAffiliateHost, isSouqAliasHost, isSouqHost, souqOrigin } from "@workspace/lib/storefront/platform-hosts";
import { LIVE_VIEW_PARAM, LIVE_VIEW_VALUE, STORE_PREVIEW_COOKIE } from "@workspace/lib/store-sites/preview";
import { themeDemoGate, themeDemoRequestOf } from "@workspace/lib/store-sites/theme-demo/server";
import { REFERRAL_COOKIE, referralCookieOptions, referralCookieToSet } from "@workspace/lib/referrals";
import { rememberOrigin } from "@workspace/lib/sales/origin";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/marketing/site.lib";
import { accountOwnRoute, markPlatformSite, noStoreResponse, platformSiteOf, platformSiteRedirect, strayPlatformResponse } from "@/lib/platform-site-routing";
import {
  hasExtraStoreLanguage,
  isCrawlFilePath,
  isInternalStorefrontPath,
  routeStoreCrawlFile,
  routeStorefrontRequest,
  storeLocalesOf,
  storeProductOf,
  type StoreLocales,
} from "@/lib/storefront-routing";
import { isInternalAffiliatePath, routeAffiliateRequest } from "@/lib/affiliate-routing";
import { isInternalSouqPath, routeSouqRequest } from "@/lib/souq-routing";
import {
  readyStoreLanguages,
  renamedStoreHost,
  storeHostForCustomDomain,
  storeHostForSubdomain,
  storeProductAt,
  type StoreHostInfo,
} from "@/lib/custom-domain-lookup";
import { isStoresIndexRequest, STORES_INDEX_ROUTE } from "@/lib/sitemap/stores-index.lib";
import { isApiPath, legacyRedirectHeaders, legacyRedirectStatus, legacyStoreRedirectTarget } from "@/lib/legacy-store-host.lib";
import { updateSession } from "./supabase/middleware";
import { applyCsp, cspOriginOf, storefrontCsp } from "@workspace/lib/security/csp";

const handleI18nRouting = createMiddleware(routing);

/**
 * A store host's languages as routed: its other languages (F-144a) count only
 * once their shared UI words are ready. The ready set is looked up only for a
 * store that lists such a language, so every other store costs nothing more.
 */
async function storeLocalesForHost(storeHost: StoreHostInfo | null) {
  return storeLocalesOf(storeHost, hasExtraStoreLanguage(storeHost) ? await readyStoreLanguages() : undefined);
}

/**
 * The storefront response for one store. A page load of a product the store
 * doesn't have (deleted, hidden, a wrong link) is sent whole, so everyone gets
 * a real 404 and not only search engines (F-185e; owner, 2026-12-29). Moving
 * between pages inside the store (`fetch`) shows no status, so it isn't looked up.
 */
async function routeStorePage(request: NextRequest, subdomain: string, locales: StoreLocales): Promise<NextResponse | null> {
  const pageLoad = (request.method === "GET" || request.method === "HEAD") && request.headers.get("sec-fetch-dest") !== "empty";
  const product = pageLoad ? storeProductOf(request.nextUrl.pathname, locales) : null;
  const wholePage = product !== null && !(await storeProductAt(`${subdomain}/${product.locale}/${product.slug}`));
  return routeStorefrontRequest(request, subdomain, locales, { wholePage });
}

/**
 * A browser in "Preview on my store" (P4-08) may be shown drafts: never let a
 * shared cache keep that response, and never let it be indexed. The draft
 * itself is only rendered after the token is verified for this host's store.
 */
function markStorePreview(request: NextRequest, response: NextResponse): NextResponse {
  if (request.cookies.has(STORE_PREVIEW_COOKIE)) {
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

/**
 * `www.faster-eg.com` with no row of its own → 308 to `https://faster-eg.com`,
 * same path and query, as Vercel's attached `www.` redirect does. Only to an
 * apex that is itself an active custom domain (one more cached lookup), so the
 * Host header can never pick the target. Null when there is nothing to send to.
 * A www-primary domain (Cloudflare, root not live) never gets here: its
 * `www.` host is found directly, and its root has no public host (404), so
 * `customDomain !== apex` keeps it from being sent to the dead root.
 */
async function wwwToApexRedirect(request: NextRequest, hostname: string): Promise<NextResponse | null> {
  if (!hostname.startsWith("www.")) return null;
  const apex = hostname.slice("www.".length);
  if (!apex) return null;
  const apexHost = await storeHostForCustomDomain(apex);
  if (apexHost?.customDomain !== apex) return null;
  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(`https://${apex}${pathname}${search}`, 308);
}

/**
 * account.<root> and preview.<root> (lib/platform-site-routing.ts): only their
 * own pages, routed exactly as on tallaby.com; any other path goes to the
 * same path on tallaby.com, except the account host's download page (/d/…)
 * and robots.txt (accountOwnRoute). Every response from them is noindex. Every other
 * host goes straight to routeRequest, unchanged.
 */
/**
 * Storefront CSP (F-101, lib/security/csp.lib.ts): enforced object-src/base-uri
 * plus a report-only frame-src/form-action. Set here, not in next.config
 * headers(), because a store host (subdomain or any custom domain) is only
 * known from the Host header at request time. Every store-host response gets
 * it, so checkout and sign-in (which fall through to the i18n routing on an
 * Arabic-default store) are covered too; tallaby.com is unchanged. The
 * matcher already skips api/, _next assets and images; crawl files are left out.
 * The Supabase storage host is framed by a video-file playlist.
 */
const STOREFRONT_CSP = storefrontCsp([cspOriginOf(process.env.NEXT_PUBLIC_SUPABASE_URL)].filter((o): o is string => o !== null));

function withStorefrontCsp(request: NextRequest, response: NextResponse): NextResponse {
  if (isMarketplaceHost(request.headers.get("host")) || isCrawlFilePath(request.nextUrl.pathname)) return response;
  applyCsp(response.headers, STOREFRONT_CSP);
  return response;
}

/**
 * An old store address (`faster.tallaby.com`, legacyStoreSubdomainFromHost)
 * → the same path and query on the store's current one (lib/legacy-store-host.lib.ts):
 * 301 for GET/HEAD, 308 otherwise. A page reuses the cached store lookup to
 * go straight to an active custom domain. Null for every other host.
 */
async function legacyStoreRedirect(request: NextRequest): Promise<NextResponse | null> {
  const subdomain = legacyStoreSubdomainFromHost(request.headers.get("host"));
  if (!subdomain) return null;
  const { pathname, search } = request.nextUrl;
  const customDomain = isApiPath(pathname) ? null : (await storeHostForSubdomain(subdomain))?.customDomain;
  return NextResponse.redirect(legacyStoreRedirectTarget(subdomain, `${pathname}${search}`, customDomain), {
    status: legacyRedirectStatus(request.method),
    headers: legacyRedirectHeaders(pathname),
  });
}

export async function proxy(request: NextRequest) {
  // Old store addresses first: platformSiteOf/strayPlatformResponse would send them to www.
  const legacy = await legacyStoreRedirect(request);
  if (legacy) return legacy;
  // The second matcher brings /api/* of legacy hosts here only for the redirect
  // above; any other request that reaches the proxy on /api/* runs untouched.
  if (isApiPath(request.nextUrl.pathname)) return NextResponse.next();

  const requestHost = request.headers.get("host");
  // One sitemap for every store (F-185), on a reserved name of the store domain.
  if (isStoresIndexRequest(requestHost, request.nextUrl.pathname)) {
    return NextResponse.rewrite(new URL(STORES_INDEX_ROUTE, request.url));
  }
  // The rest of the store domain that is no store, mytallaby.com itself included: 404 (F-185c).
  const noStore = noStoreResponse(requestHost);
  if (noStore) return noStore;
  // A store's /favicon.ico (crawlers ask for it whatever the page says) is the store's own icon, never Tallaby's.
  if (request.nextUrl.pathname === "/favicon.ico") {
    const onStore = Boolean(storeSubdomainFromHost(requestHost)) || !isPlatformHost(requestHost);
    return onStore ? NextResponse.rewrite(new URL("/app-icon/192.png", request.url)) : NextResponse.next();
  }

  // A theme's live demo opens only in a frame on one of our own pages (F-122j).
  const demo = themeDemoRequestOf(request.nextUrl.pathname);
  if (!demo) return routeByHost(request);
  const gate = themeDemoGate(request, demo, (name) => request.cookies.get(name)?.value);
  if (!gate.open) return new NextResponse(gate.response.body, gate.response);
  const response = await routeByHost(request);
  for (const [name, value] of Object.entries(gate.headers)) {
    if (name === "Set-Cookie") response.headers.append(name, value);
    else response.headers.set(name, value);
  }
  return response;
}

/** The page each host shows: Souq, affiliates, account., preview., tallaby.com itself (not here), then the stores. */
async function routeByHost(request: NextRequest): Promise<NextResponse> {
  const requestHost = request.headers.get("host");
  // Tallaby Souq (F-118c): souk.<root> only redirects; souq.<root> has its own routing.
  if (isSouqAliasHost(requestHost)) {
    const { pathname, search } = request.nextUrl;
    return NextResponse.redirect(`${souqOrigin()}${pathname}${search}`, 308);
  }
  if (isSouqHost(requestHost)) {
    const souq = routeSouqRequest(request);
    // The first page they open on our own hosts, and an employee's ?ref= (F-202d).
    if (!isCrawlFilePath(request.nextUrl.pathname)) rememberOrigin(request, souq);
    return souq;
  }
  // Where a store's affiliates see their earnings (F-199).
  if (isAffiliateHost(requestHost)) return routeAffiliateRequest(request);
  const site = platformSiteOf(requestHost);
  // tallaby.com is apps/marketing: no page of it is served here.
  const stray = site ? null : strayPlatformResponse(requestHost, SITE_URL);
  if (stray) return stray;
  if (!site) return withStorefrontCsp(request, await routeRequest(request));
  const own = accountOwnRoute(site, request.nextUrl.pathname);
  if (own === "download") return NextResponse.next();
  if (own === "robots") return markPlatformSite(NextResponse.next());
  const response = platformSiteRedirect(site, request.nextUrl, SITE_URL) ?? (await routeRequest(request));
  return markPlatformSite(response);
}

/**
 * `?tallaby_view=live` (LIVE_VIEW_PARAM): the published site, even in a browser
 * that holds a preview cookie. The dashboard's Website page shows the draft and
 * the published site in frames that share one cookie jar. It can only turn a
 * preview off, never on.
 */
function leavePreviewForLiveView(request: NextRequest): void {
  if (request.nextUrl.searchParams.get(LIVE_VIEW_PARAM) === LIVE_VIEW_VALUE) request.cookies.delete(STORE_PREVIEW_COOKIE);
}

async function routeRequest(request: NextRequest) {
  leavePreviewForLiveView(request);
  const host = request.headers.get("host");

  // Seller storefronts: {subdomain}.tallaby.com
  const storeSubdomain = storeSubdomainFromHost(host);
  if (storeSubdomain) {
    // One cached lookup per store (custom-domain-lookup.ts): its own domain
    // and its languages, which decide what an unprefixed address shows.
    const storeHost = await storeHostForSubdomain(storeSubdomain);
    // A renamed store: the same page on its new address, for good, so Google moves each page over.
    const renamed = storeHost ? null : await renamedStoreHost(storeSubdomain);
    if (renamed) {
      const { pathname, search } = request.nextUrl;
      return NextResponse.redirect(legacyStoreRedirectTarget(renamed.subdomain, `${pathname}${search}`, renamed.customDomain), {
        status: legacyRedirectStatus(request.method),
        headers: legacyRedirectHeaders(pathname),
      });
    }
    // A store that has its own domain lives there; the subdomain forwards
    // (not in local development: the custom domain is production).
    const customDomain = isLocalHost(host) ? null : storeHost?.customDomain;
    if (customDomain) {
      const { pathname, search } = request.nextUrl;
      return NextResponse.redirect(`https://${customDomain}${pathname}${search}`, 308);
    }
    // The store's own robots.txt / sitemap.xml (P5-04); no session needed.
    const crawlFile = routeStoreCrawlFile(request, storeSubdomain);
    if (crawlFile) return crawlFile;
    const storefront = await routeStorePage(request, storeSubdomain, await storeLocalesForHost(storeHost));
    if (storefront) return markStorePreview(request, await updateSession(request, storefront));
  } else if (!isPlatformHost(host)) {
    // A seller's own domain (faster-eg.com). Vercel only routes domains we
    // attached, but an inactive or removed one must not show anything.
    // The host as-is first, so an apex (or a store kept on www.) costs one
    // cached lookup.
    const hostname = hostnameOf(host);
    const storeHost = await storeHostForCustomDomain(hostname);
    if (!storeHost) {
      const redirect = await wwwToApexRedirect(request, hostname);
      return redirect ?? new NextResponse(null, { status: 404 });
    }
    const subdomain = storeHost.subdomain;
    const crawlFile = routeStoreCrawlFile(request, subdomain);
    if (crawlFile) return crawlFile;
    const storefront = await routeStorePage(request, subdomain, await storeLocalesForHost(storeHost));
    if (storefront) return markStorePreview(request, await updateSession(request, storefront));
  } else if (isInternalStorefrontPath(request.nextUrl.pathname) || isInternalSouqPath(request.nextUrl.pathname) || isInternalAffiliatePath(request.nextUrl.pathname)) {
    // Storefront pages only exist on their own subdomain, where the cart is
    // scoped to the store; on tallaby.com they would show the wrong cart.
    return new NextResponse(null, { status: 404 });
  } else if (isCrawlFilePath(request.nextUrl.pathname)) {
    // Crawl files outside a store host (local development): no locale routing, no session.
    return NextResponse.next();
  }

  const response = handleI18nRouting(request);
  // Affiliate link on tallaby.com (F-37): remember ?ref= for 60 days; the first link wins.
  const referral = referralCookieToSet(request.nextUrl.searchParams.get("ref"), request.cookies.get(REFERRAL_COOKIE)?.value, request.nextUrl.searchParams.get("l"));
  if (referral) response.cookies.set(REFERRAL_COOKIE, referral, referralCookieOptions(process.env.REFERRAL_COOKIE_DOMAIN));
  // The same for the first page they open and an employee's link (F-202d): never on a store, whose checkout and sign-in also come here.
  if (isPlatformHost(host) && !storeSubdomain) rememberOrigin(request, response);
  return updateSession(request, response);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - api/ (route handlers under app/api/, including OAuth callback and
     *   server-to-server webhooks — locale routing must not intercept these
     *   or they 404 instead of running their handlers)
     * - manifest.webmanifest, store-sw.js
     *   (top-level files outside app/[locale]/ — locale routing must not
     *   intercept these or they 404 instead of returning their content)
     * favicon.ico DOES run through the proxy: store hosts get their own icon.
     * robots.txt, sitemap.xml, sitemap.xsl and sitemaps/ DO run through the proxy: store
     * hosts get their own (P5-04, see isCrawlFilePath above).
     * Feel free to modify this pattern to include more paths.
     */
    "/((?!api/|_next/static|_next/image|manifest.webmanifest|store-sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    /*
     * /api/* of an old store address (`faster.tallaby.com`) only, so the proxy
     * can redirect it to the store's new one (legacyStoreRedirect): payment
     * returns, feeds, unsubscribe links. The host test is matched against the
     * hostname (no port, anchored) and must be a constant. It leaves out
     * tallaby.com itself and the platform hosts this app serves, so their
     * route handlers never pass through the proxy (which would buffer request
     * bodies). legacyStoreSubdomainFromHost still decides; anything else that
     * matches goes on untouched (NextResponse.next()).
     */
    {
      source: "/api/:path*",
      has: [{ type: "host", value: "(?!(?:www|account|preview|souq|souk|affiliate)\\.)[a-z0-9][a-z0-9-]*[a-z0-9]\\.tallaby\\.com" }],
    },
  ],
};
