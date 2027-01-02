import { NextResponse, type NextRequest } from "next/server";
import { docsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";
import { isDocsSectionId } from "./docs-sections";
import { DOCS_DEFAULT_LOCALE, docsPath } from "./docs-urls.lib";

/**
 * Request routing for docs.tallaby.com (ROADMAP.md F-123), used by proxy.ts.
 * The pages live under `app/[locale]/docs-site` and are only reachable through
 * the docs host:
 *
 *   docs.tallaby.com/                   → /en/docs-site
 *   docs.tallaby.com/ar/orders/shipping → /ar/docs-site/orders/shipping
 *   docs.tallaby.com/orders             → /en/docs-site/orders (the section's pages)
 *   docs.tallaby.com/orders/shipping.md → /en/docs-site/orders/shipping/md
 *   docs.tallaby.com/en/orders/shipping → 308 /orders/shipping
 *   www.tallaby.com/docs/...            → 308 docs.tallaby.com/... (English; /ar/docs: Arabic)
 */
const DOCS_SEGMENT = "docs-site";
/** No page has this name, so it renders the docs 404. */
const MISSING = "/_missing";

/** Files with one address, whatever the language. */
const HOST_FILES: Record<string, string> = {
  "/robots.txt": "robots",
  "/sitemap.xml": "sitemap",
  "/llms.txt": "llms",
  "/llms-ar.txt": "llms-ar",
  "/llms-full.txt": "llms-full",
  "/llms-full-ar.txt": "llms-full-ar",
};

/** Pages that were renamed: the old address goes to the new one for good. */
const RENAMED_PAGES: Record<string, string> = {
  "/marketing/media-buyers": "/marketing/freelancers",
};

const LOCALE_PREFIX = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);

function splitLocale(pathname: string): { prefix: string | null; path: string } {
  const prefix = LOCALE_PREFIX.exec(pathname)?.[1] ?? null;
  return { prefix, path: (prefix ? pathname.slice(prefix.length + 1) : pathname) || "/" };
}

/** `/docs-site/...` with or without a locale prefix: internal-only paths. */
export function isInternalDocsPath(pathname: string): boolean {
  const { path } = splitLocale(pathname);
  return path === `/${DOCS_SEGMENT}` || path.startsWith(`/${DOCS_SEGMENT}/`);
}

export type DocsDecision = { action: "pass" } | { action: "redirect"; path: string } | { action: "rewrite"; path: string };

/** What a docs-host path shows. */
export function docsDecision(pathname: string): DocsDecision {
  // The readable sitemap page is the same file as tallaby.com's (app/sitemap.xsl).
  if (pathname === "/sitemap.xsl") return { action: "pass" };
  const { prefix, path } = splitLocale(pathname);
  if (prefix === DOCS_DEFAULT_LOCALE) return { action: "redirect", path };
  const twin = path.endsWith(".md") ? ".md" : "";
  const renamed = RENAMED_PAGES[path.slice(0, path.length - twin.length)];
  if (renamed) return { action: "redirect", path: `${docsPath(prefix ?? DOCS_DEFAULT_LOCALE, renamed)}${twin}` };

  const rewrite = (target: string): DocsDecision => ({
    action: "rewrite",
    path: `/${prefix ?? DOCS_DEFAULT_LOCALE}/${DOCS_SEGMENT}${target}`,
  });
  if (path === "/") return rewrite("");
  if (path === "/search.json") return rewrite("/files/search");
  if (!prefix && HOST_FILES[path]) return rewrite(`/files/${HOST_FILES[path]}`);

  // A section or one of its pages. "md" is the folder of the Markdown twins, never a page.
  const page = /^\/([a-z]+)(\/(?!md$)[a-z0-9-]+)?(\.md)?$/.exec(path);
  if (!page || !isDocsSectionId(page[1]!)) return rewrite(MISSING);
  return rewrite(`/${page[1]}${page[2] ?? ""}${page[3] ? "/md" : ""}`);
}

/** Every docs-host request: no session, no language guess from the visitor's country. */
export function routeDocsRequest(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const decision = docsDecision(pathname);
  if (decision.action === "pass") return NextResponse.next();
  if (decision.action === "redirect") return NextResponse.redirect(`${docsOrigin()}${decision.path}${search}`, 308);
  // An AI assistant that asks for Markdown gets the page's twin at the page's own address.
  const twin = wantsMarkdown(request.headers.get("accept")) ? docsMarkdownRewrite(decision.path) : null;
  const response = NextResponse.rewrite(new URL(`${twin ?? decision.path}${search}`, request.url));
  if (twin) response.headers.set("Vary", "Accept");
  return response;
}

/** No browser or search engine names text/markdown, so they always get the page. */
const wantsMarkdown = (accept: string | null) => /\btext\/markdown\b(?!\s*;\s*q=0(?:\.0*)?(?:\s*[,;]|$))/i.test(accept ?? "");

/** "/en/docs-site/orders/shipping" → its Markdown, and the home → llms.txt. Null for files, twins and the 404. */
function docsMarkdownRewrite(path: string): string | null {
  const [, locale, page] = new RegExp(`^/([a-z]+)/${DOCS_SEGMENT}((?:/[a-z0-9-]+){0,2})$`).exec(path) ?? [];
  if (page === undefined) return null;
  if (!page) return `/${locale}/${DOCS_SEGMENT}/files/${locale === "ar" ? "llms-ar" : "llms"}`;
  return !isDocsSectionId(page.split("/")[1]!) || page.endsWith("/md") ? null : `${path}/md`;
}

/** tallaby.com's `/docs[/...]`, `/en/docs[/...]` and `/ar/docs[/...]` → the same page on the docs host, or null for any other path. */
export function docsHostRedirect(pathname: string, search: string): string | null {
  const { prefix, path } = splitLocale(pathname);
  if (path !== "/docs" && !path.startsWith("/docs/")) return null;
  return `${docsOrigin()}${docsPath(prefix ?? DOCS_DEFAULT_LOCALE, path.slice("/docs".length) || "/")}${search}`;
}
