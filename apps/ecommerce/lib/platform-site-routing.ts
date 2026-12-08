import { NextResponse } from "next/server";
import { hostnameOf, isLocalStorefrontRoot, storefrontRootDomain, storeSubdomainFromHost } from "@workspace/lib/storefront";
import { isAccountHost, isTemplatePreviewHost } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";

/**
 * The two reserved subdomains this app serves for tallaby.com once the
 * marketing site runs on its own (apps/marketing; owner, 2026-11-19):
 * `account.<root>` (customer pages) and `preview.<root>` (template preview).
 * Only their own pages are shown there; any other page path is sent to the
 * same path on tallaby.com. API routes and static files (outside the proxy
 * matcher) answer on both hosts as on every other host.
 */
export type PlatformSite = "account" | "preview";

/** Never indexed: tallaby.com and the stores are the public addresses. */
export const PLATFORM_SITE_ROBOTS = "noindex, nofollow";

const LOCALE_PREFIX = `(?:/(?:${routing.locales.join("|")}))?`;
const pagesPattern = (roots: readonly string[]) => new RegExp(`^${LOCALE_PREFIX}/(?:${roots.join("|")})(?:/.*)?$`);

const SITE_PAGES: Record<PlatformSite, RegExp> = {
  // Shared customer pages (app/[locale]/(shop)/{auth,cart,(main)/…}).
  account: pagesPattern(["auth", "cart", "orders", "profile", "returns", "shipping", "payment", "cookies"]),
  // app/[locale]/(template-preview) and (dev-library): the section library and the WhatsApp messages.
  preview: pagesPattern(["template-preview", "dev-library", "whatsapp-messages"]),
};

/** Which reserved subdomain `host` is, or null for every other host. */
export function platformSiteOf(host: string | null | undefined): PlatformSite | null {
  if (isAccountHost(host)) return "account";
  if (isTemplatePreviewHost(host)) return "preview";
  return null;
}

/** True when `pathname` is one of `site`'s own pages (with or without a locale prefix). */
export function isPlatformSitePath(site: PlatformSite, pathname: string): boolean {
  return SITE_PAGES[site].test(pathname);
}

/** The one-time digital download page, `/d/<token>` (app/d/[token], F-108c). */
const DOWNLOAD_PAGE = /^\/d\/[^/]+\/?$/;

/**
 * Account-host routes outside the locale routing: the download page (its own
 * noindex/no-store headers, so it isn't marked here) and the host's own
 * robots.txt (app/robots.ts), which keeps crawlers off download links.
 * `null` for every other path.
 */
export function accountOwnRoute(site: PlatformSite, pathname: string): "download" | "robots" | null {
  if (site !== "account") return null;
  if (DOWNLOAD_PAGE.test(pathname)) return "download";
  if (pathname === "/robots.txt") return "robots";
  return null;
}

/**
 * A 308 to the same path on the marketing site (`marketingOrigin`, no
 * trailing slash) for a path that is not `site`'s own page, else null.
 */
export function platformSiteRedirect(
  site: PlatformSite,
  url: { pathname: string; search: string },
  marketingOrigin: string,
): NextResponse | null {
  if (isPlatformSitePath(site, url.pathname)) return null;
  return NextResponse.redirect(`${marketingOrigin}${url.pathname}${url.search}`, 308);
}

/**
 * Any other address of `<root>` that isn't a store: this app answers it only
 * because it is the server's catch-all (docs/plans/hetzner-migration.md). A
 * reserved name with no site (`shop.<root>`) goes to tallaby.com's home.
 * tallaby.com itself lands here only while apps/marketing is down: 503, never
 * a redirect to itself. Both are temporary, so nothing caches them once the
 * address has a site of its own. Null for stores, other hosts (a health check
 * by IP, a seller's domain) and local development.
 */
export function strayPlatformResponse(host: string | null | undefined, marketingOrigin: string): NextResponse | null {
  const hostname = hostnameOf(host);
  const root = hostnameOf(storefrontRootDomain());
  if (isLocalStorefrontRoot() || (hostname !== root && !hostname.endsWith(`.${root}`)) || storeSubdomainFromHost(host)) return null;
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": PLATFORM_SITE_ROBOTS };
  if (hostname === new URL(marketingOrigin).hostname) {
    return new NextResponse("طلبي يعود بعد لحظات. Tallaby will be back in a moment.", {
      status: 503,
      headers: { ...headers, "Content-Type": "text/plain; charset=utf-8", "Retry-After": "30" },
    });
  }
  return NextResponse.redirect(`${marketingOrigin}/`, { status: 307, headers });
}

/** Adds the noindex header to a response from a reserved subdomain. */
export function markPlatformSite(response: NextResponse): NextResponse {
  response.headers.set("X-Robots-Tag", PLATFORM_SITE_ROBOTS);
  return response;
}
