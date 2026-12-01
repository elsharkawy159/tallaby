import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import {
  hostnameOf,
  isLocalHost,
  isMarketplaceHost,
  isPlatformHost,
  storeSubdomainFromHost,
} from "@workspace/lib/storefront";
import { isSouqAliasHost, isSouqHost, souqOrigin } from "@workspace/lib/storefront/platform-hosts";
import { STORE_PREVIEW_COOKIE } from "@workspace/lib/store-sites/preview";
import { REFERRAL_COOKIE, referralCookieOptions, referralCookieToSet } from "@workspace/lib/referrals";
import { LOCALE_COOKIE, routing } from "@/i18n/routing";
import { englishLandingRedirect, LOCALE_LANDING_REDIRECT_HEADERS } from "@/lib/marketing/locale-landing.lib";
import { LLMS_TXT_PATH } from "@/lib/marketing/llms-txt-path.lib";
import { SITE_URL } from "@/lib/marketing/site.lib";
import { accountOwnRoute, markPlatformSite, platformSiteOf, platformSiteRedirect } from "@/lib/platform-site-routing";
import { geoServerTiming, requestCountry } from "@/lib/marketing/visitor-country.lib";
import {
  isCrawlFilePath,
  isInternalStorefrontPath,
  routeStoreCrawlFile,
  routeStorefrontRequest,
  storeLocalesOf,
} from "@/lib/storefront-routing";
import { isInternalSouqPath, routeSouqRequest } from "@/lib/souq-routing";
import {
  storeHostForCustomDomain,
  storeHostForSubdomain,
} from "@/lib/custom-domain-lookup";
import { updateSession } from "./supabase/middleware";
import { getClientCountry } from "@workspace/lib/http/client-ip";
import { applyCsp, cspOriginOf, storefrontCsp } from "@workspace/lib/security/csp";

const handleI18nRouting = createMiddleware(routing);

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

export async function proxy(request: NextRequest) {
  // Tallaby Souq (F-118c): souk.<root> only redirects; souq.<root> has its own routing.
  const requestHost = request.headers.get("host");
  if (isSouqAliasHost(requestHost)) {
    const { pathname, search } = request.nextUrl;
    return NextResponse.redirect(`${souqOrigin()}${pathname}${search}`, 308);
  }
  if (isSouqHost(requestHost)) return routeSouqRequest(request);
  const site = platformSiteOf(request.headers.get("host"));
  if (!site) return withStorefrontCsp(request, await routeRequest(request));
  const own = accountOwnRoute(site, request.nextUrl.pathname);
  if (own === "download") return NextResponse.next();
  if (own === "robots") return markPlatformSite(NextResponse.next());
  const response = platformSiteRedirect(site, request.nextUrl, SITE_URL) ?? (await routeRequest(request));
  return markPlatformSite(response);
}

async function routeRequest(request: NextRequest) {
  const host = request.headers.get("host");

  // Seller storefronts: {subdomain}.tallaby.com
  const storeSubdomain = storeSubdomainFromHost(host);
  if (storeSubdomain) {
    // One cached lookup per store (custom-domain-lookup.ts): its own domain
    // and its languages, which decide what an unprefixed address shows.
    const storeHost = await storeHostForSubdomain(storeSubdomain);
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
    const storefront = routeStorefrontRequest(request, storeSubdomain, storeLocalesOf(storeHost));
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
    const storefront = routeStorefrontRequest(request, subdomain, storeLocalesOf(storeHost));
    if (storefront) return markStorePreview(request, await updateSession(request, storefront));
  } else if (isInternalStorefrontPath(request.nextUrl.pathname) || isInternalSouqPath(request.nextUrl.pathname)) {
    // Storefront pages only exist on their own subdomain, where the cart is
    // scoped to the store; on tallaby.com they would show the wrong cart.
    return new NextResponse(null, { status: 404 });
  } else if (isCrawlFilePath(request.nextUrl.pathname) || request.nextUrl.pathname === LLMS_TXT_PATH) {
    // The marketplace robots.txt / sitemap files, exactly as before this
    // proxy started matching them (no locale routing, no session), and
    // tallaby.com's /llms.txt (app/llms.txt). Store hosts never get here:
    // their /llms.txt is the store's 404.
    return NextResponse.next();
  }

  // tallaby.com only (never a storefront host, even when a storefront path
  // falls through to here): a visitor outside the Arab world (by IP country)
  // or, with no country, a browser that doesn't prefer Arabic, landing on an
  // Arabic marketing page with no language chosen yet, gets the English page.
  // The full rule and its exclusions are in locale-landing.lib.ts.
  const marketplace = isMarketplaceHost(host);
  const country = marketplace
    ? requestCountry({
        header: getClientCountry(request.headers),
        override: request.nextUrl.searchParams.get("country"),
        production: process.env.NODE_ENV === "production",
      })
    : null;
  if (marketplace) {
    const english = englishLandingRedirect({
      country,
      method: request.method,
      pathname: request.nextUrl.pathname,
      search: request.nextUrl.search,
      host,
      headers: request.headers,
      localeCookie: request.cookies.get(LOCALE_COOKIE)?.value ?? null,
    });
    if (english) {
      const redirect = NextResponse.redirect(new URL(english, request.url), 307);
      for (const [key, value] of Object.entries(LOCALE_LANDING_REDIRECT_HEADERS)) redirect.headers.set(key, value);
      return redirect;
    }
  }

  const response = handleI18nRouting(request);
  // Affiliate link on tallaby.com (F-37): remember ?ref= for 60 days; the first link wins.
  const referral = referralCookieToSet(request.nextUrl.searchParams.get("ref"), request.cookies.get(REFERRAL_COOKIE)?.value);
  if (referral) response.cookies.set(REFERRAL_COOKIE, referral, referralCookieOptions(process.env.REFERRAL_COOKIE_DOMAIN));
  const final = await updateSession(request, response);
  // The visitor's country for tallaby.com's prices, read by the page from its
  // navigation entry (visitor-currency.client.ts), so the right currency shows
  // at hydration with no /api/geo round trip. A response header added here
  // per request: the page itself stays static and cached.
  if (country) final.headers.append("Server-Timing", geoServerTiming(country));
  return final;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - api/ (route handlers under app/api/, including OAuth callback and
     *   server-to-server webhooks — locale routing must not intercept these
     *   or they 404 instead of running their handlers)
     * - manifest.webmanifest, store-sw.js
     *   (top-level files outside app/[locale]/ — locale routing must not
     *   intercept these or they 404 instead of returning their content)
     * robots.txt, sitemap.xml, sitemap.xsl and sitemaps/ DO run through the proxy: store
     * hosts get their own (P5-04); tallaby.com passes straight through to the
     * marketplace files (see isCrawlFilePath above).
     * Feel free to modify this pattern to include more paths.
     */
    "/((?!api/|_next/static|_next/image|favicon.ico|manifest.webmanifest|store-sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
