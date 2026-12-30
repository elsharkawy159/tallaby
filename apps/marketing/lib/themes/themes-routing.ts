import { NextResponse, type NextRequest } from "next/server";
import { themesOrigin } from "@workspace/lib/storefront/platform-hosts";
import { replacementTheme } from "@workspace/store-sections/retired-themes";
import { routing } from "@/i18n/routing";
import type { IndustryCode } from "@/lib/marketing/templates.data";
import { THEME_INDUSTRIES, THEME_SORTS } from "./theme-filters.lib";
import { themesUrl } from "./themes-urls.lib";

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
 *   themes.tallaby.com/themes/sitara   → 307 /themes/riwaq (a theme that left the gallery)
 *   www.tallaby.com/en/templates/vella → 308 themes.tallaby.com/en/themes/vella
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

export type ThemesDecision = { action: "pass" } | { action: "redirect"; path: string; temporary?: true } | { action: "rewrite"; path: string };

/** What a themes-host path shows. */
export function themesDecision(pathname: string): ThemesDecision {
  // The readable sitemap page is the same file as tallaby.com's (app/sitemap.xsl).
  if (pathname === "/sitemap.xsl") return { action: "pass" };
  const { prefix, path } = splitLocale(pathname);
  if (prefix === routing.defaultLocale) return { action: "redirect", path };

  // Temporary: a flagship theme may take the place over later (docs/themes/roster.md).
  const replacement = path.startsWith("/themes/") ? replacementTheme(path.slice("/themes/".length)) : undefined;
  if (replacement) return { action: "redirect", path: `${prefix ? `/${prefix}` : ""}/themes/${replacement}`, temporary: true };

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
  if (decision.action === "redirect") return NextResponse.redirect(`${themesOrigin()}${decision.path}${search}`, decision.temporary ? 307 : 308);
  return NextResponse.rewrite(new URL(`${decision.path}${search}`, request.url));
}

/**
 * Templates deleted when each industry switched to one template per niche
 * (ROADMAP.md F-90, 2026-11-12). Their old pages go to their industry's themes.
 */
export const DELETED_TEMPLATES: Partial<Record<IndustryCode, readonly string[]>> = {
  fa: ["kettan", "nasig", "mawsem"],
  el: ["arcade", "tany", "electronics-bold", "electronics-warm"],
  be: ["bashra", "kohl", "perfumes-luxe", "perfumes-warm"],
  ho: ["sakan", "dar", "mobilia", "nour", "salon", "furniture-bold", "furniture-warm", "daily"],
  fo: ["harvest", "sabaho", "grocery-bold"],
  jw: ["lulu", "mahr", "jewelry-bold"],
  ki: ["mama"],
  sp: ["pace", "rep", "boxing", "nashat", "sports-warm"],
  au: ["drive", "pitstop", "tarik"],
  ge: ["gifts-bold"],
};

/** What the old gallery's address chose. The rest of its query (utm_*, ref) goes along. */
const GALLERY_PARAMS = ["category", "industry", "niche", "sort", "edition"];

/**
 * tallaby.com's old gallery, `/templates[/<key>]` and `/en/templates[/<key>]` →
 * the same theme or filtered list on the themes host, or null for any other
 * path. An unknown key goes to that theme's address, which is the themes 404.
 */
export function templatesRedirect(pathname: string, search: string): string | null {
  const { prefix, path } = splitLocale(pathname);
  if (path !== "/templates" && !path.startsWith("/templates/")) return null;

  const key = path.slice("/templates/".length);
  const old = new URLSearchParams(search);
  const query = new URLSearchParams();
  const deletedFrom = THEME_INDUSTRIES.find((code) => DELETED_TEMPLATES[code]?.includes(key));
  if (deletedFrom) query.set("industry", deletedFrom);
  if (!key) {
    const asked = [old.get("category"), ...(old.get("industry")?.split(",") ?? [])];
    const industries = THEME_INDUSTRIES.filter((code) => asked.includes(code));
    const niche = old.get("niche");
    const sort = THEME_SORTS.find((value) => value === old.get("sort"));
    if (industries.length) query.set("industry", industries.join(","));
    if (niche) query.set("niche", niche);
    if (sort && sort !== "newest") query.set("sort", sort);
  }
  for (const [name, value] of old) if (!GALLERY_PARAMS.includes(name)) query.append(name, value);

  const target = key && !deletedFrom ? `/themes/${key}` : "/themes";
  return themesUrl(prefix ?? routing.defaultLocale, query.size ? `${target}?${query}` : target);
}
