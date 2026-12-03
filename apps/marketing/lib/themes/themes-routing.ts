import { NextResponse, type NextRequest } from "next/server";
import { themesOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";

/**
 * Request routing for themes.tallaby.com (ROADMAP.md F-122), used by proxy.ts
 * and built like lib/docs/docs-routing.ts. The pages live under
 * `app/[locale]/themes-site` and are only reachable through the themes host:
 *
 *   themes.tallaby.com/                → /ar/themes-site
 *   themes.tallaby.com/en/themes       → /en/themes-site/themes
 *   themes.tallaby.com/themes/vella    → /ar/themes-site/themes/vella
 *   themes.tallaby.com/collections/new → /ar/themes-site/collections/new
 *   themes.tallaby.com/ar/themes       → 308 /themes
 */
const THEMES_SEGMENT = "themes-site";
/** No page has this name, so it renders the themes 404. */
const MISSING = "/_missing";

/** Files with one address, whatever the language. */
const HOST_FILES: Record<string, string> = {
  "/robots.txt": "robots",
  "/sitemap.xml": "sitemap",
};

/** The home page, all themes, one theme, one collection. */
const PAGE = /^\/(?:themes(?:\/[a-z0-9-]+)?|collections\/[a-z0-9-]+)?$/;

const LOCALE_PREFIX = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);

function splitLocale(pathname: string): { prefix: string | null; path: string } {
  const prefix = LOCALE_PREFIX.exec(pathname)?.[1] ?? null;
  return { prefix, path: (prefix ? pathname.slice(prefix.length + 1) : pathname) || "/" };
}

/** `/themes-site/...` with or without a locale prefix: internal-only paths. */
export function isInternalThemesPath(pathname: string): boolean {
  const { path } = splitLocale(pathname);
  return path === `/${THEMES_SEGMENT}` || path.startsWith(`/${THEMES_SEGMENT}/`);
}

export type ThemesDecision = { action: "pass" } | { action: "redirect"; path: string } | { action: "rewrite"; path: string };

/** What a themes-host path shows. */
export function themesDecision(pathname: string): ThemesDecision {
  // The readable sitemap page is the same file as tallaby.com's (app/sitemap.xsl).
  if (pathname === "/sitemap.xsl") return { action: "pass" };
  const { prefix, path } = splitLocale(pathname);
  if (prefix === routing.defaultLocale) return { action: "redirect", path };

  const rewrite = (target: string): ThemesDecision => ({
    action: "rewrite",
    path: `/${prefix ?? routing.defaultLocale}/${THEMES_SEGMENT}${target}`,
  });
  if (!prefix && HOST_FILES[path]) return rewrite(`/files/${HOST_FILES[path]}`);
  if (!PAGE.test(path)) return rewrite(MISSING);
  return rewrite(path === "/" ? "" : path);
}

/** Every themes-host request: no session, no language guess from the visitor's country. */
export function routeThemesRequest(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const decision = themesDecision(pathname);
  if (decision.action === "pass") return NextResponse.next();
  if (decision.action === "redirect") return NextResponse.redirect(`${themesOrigin()}${decision.path}${search}`, 308);
  return NextResponse.rewrite(new URL(`${decision.path}${search}`, request.url));
}
