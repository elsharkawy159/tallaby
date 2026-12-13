import { NextResponse, type NextRequest } from "next/server";
import { appsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";

/**
 * Request routing for apps.tallaby.com (ROADMAP.md F-124), used by proxy.ts and
 * built like lib/themes/themes-routing.ts. The pages live under
 * `app/[locale]/apps-site` and are only reachable through the apps host:
 *
 *   apps.tallaby.com/                    → /ar/apps-site
 *   apps.tallaby.com/en/all              → /en/apps-site/all
 *   apps.tallaby.com/bosta               → /ar/apps-site/bosta
 *   apps.tallaby.com/categories/shipping → /ar/apps-site/categories/shipping
 *   apps.tallaby.com/ar/bosta            → 308 /bosta
 *   apps.tallaby.com/llms.txt            → /ar/apps-site/files/llms
 */
const APPS_SEGMENT = "apps-site";
/** No page has this name, so it renders the apps 404. */
const MISSING = "/_missing";

/** Files with one address, whatever the language. */
const HOST_FILES: Record<string, string> = {
  "/robots.txt": "robots",
  "/sitemap.xml": "sitemap",
  "/llms.txt": "llms",
};

/** First segments that are not an app's page: no app may have one as its slug (apps-catalog.test.ts). */
export const RESERVED_APP_SLUGS: readonly string[] = ["all", "categories", "files", ...routing.locales];

/** The home page, all apps or one app, one category. `files` is only reached through HOST_FILES. */
const PAGE = /^\/(?:(?!(?:files|categories)$)[a-z0-9-]+|categories\/[a-z]+)?$/;

const LOCALE_PREFIX = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);

function splitLocale(pathname: string): { prefix: string | null; path: string } {
  const prefix = LOCALE_PREFIX.exec(pathname)?.[1] ?? null;
  return { prefix, path: (prefix ? pathname.slice(prefix.length + 1) : pathname) || "/" };
}

/** `/apps-site/...` with or without a locale prefix: internal-only paths. */
export function isInternalAppsPath(pathname: string): boolean {
  const { path } = splitLocale(pathname);
  return path === `/${APPS_SEGMENT}` || path.startsWith(`/${APPS_SEGMENT}/`);
}

export type AppsDecision = { action: "pass" } | { action: "redirect"; path: string } | { action: "rewrite"; path: string };

/** What an apps-host path shows. */
export function appsDecision(pathname: string): AppsDecision {
  // The readable sitemap page is the same file as tallaby.com's (app/sitemap.xsl).
  if (pathname === "/sitemap.xsl") return { action: "pass" };
  const { prefix, path } = splitLocale(pathname);
  if (prefix === routing.defaultLocale) return { action: "redirect", path };

  const rewrite = (target: string): AppsDecision => ({
    action: "rewrite",
    path: `/${prefix ?? routing.defaultLocale}/${APPS_SEGMENT}${target}`,
  });
  if (!prefix && HOST_FILES[path]) return rewrite(`/files/${HOST_FILES[path]}`);
  if (!PAGE.test(path)) return rewrite(MISSING);
  return rewrite(path === "/" ? "" : path);
}

/** Every apps-host request: no session, no language guess from the visitor's country. */
export function routeAppsRequest(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const decision = appsDecision(pathname);
  if (decision.action === "pass") return NextResponse.next();
  if (decision.action === "redirect") return NextResponse.redirect(`${appsOrigin()}${decision.path}${search}`, 308);
  return NextResponse.rewrite(new URL(`${decision.path}${search}`, request.url));
}
