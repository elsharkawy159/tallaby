import { DOCS_LINKS, docsUrl, type DocsPath } from "@workspace/lib/docs/docs-links";
import type { MateLink, MateLocale } from "./mate.dto";

/**
 * The buttons under a Tallaby Mate answer (docs/plans/tallaby-mate.md §4
 * step 5). The AI only names docs paths; this keeps the ones the code sent it
 * and builds every href itself: "Read the guide" from the docs path, and
 * "Open the page" from DOCS_LINKS read backwards. The AI never writes an href.
 * Pure.
 */

export const MATE_MAX_DOC_LINKS = 2;

const STORE_PARAM = "[storeId]";

/** "/ar/stores/<id>/coupons?x=1" → "/stores/[storeId]/coupons", as the DOCS_LINKS keys. */
export function mateDashboardRoute(pagePath: string): string {
  const path = pagePath.split(/[?#]/)[0]!.replace(/^\/(?:ar|en)(?=\/|$)/, "") || "/";
  const route = path.replace(/^\/stores\/[^/]+(?=\/|$)/, `/stores/${STORE_PARAM}`).replace(/\/+$/, "");
  return route || "/";
}

/** Dashboard routes (no `app:` keys, no `#section` keys) per docs page path, in DOCS_LINKS order. */
const ROUTES_BY_DOCS_PATH: ReadonlyMap<string, readonly string[]> = (() => {
  const map = new Map<string, string[]>();
  for (const [route, target] of Object.entries(DOCS_LINKS)) {
    if (!route.startsWith("/") || route.includes("#")) continue;
    const path = target.split("#")[0]!;
    map.set(path, [...(map.get(path) ?? []), route]);
  }
  return map;
})();

/** The docs paths the AI chose, kept only when they were sent to it, deduped, at most 2. */
export function pickDocPaths(chosen: readonly string[], sent: readonly string[]): string[] {
  const allowed = new Set(sent);
  const picked: string[] = [];
  for (const raw of chosen) {
    const path = typeof raw === "string" ? raw.trim().split("#")[0]! : "";
    if (allowed.has(path) && !picked.includes(path)) picked.push(path);
    if (picked.length >= MATE_MAX_DOC_LINKS) break;
  }
  return picked;
}

/** The dashboard page a docs page explains, with the real store id; null when there is none or it needs a store we don't have. */
export function pageHrefForDocsPath(docsPath: string, { currentRoute, storeId }: { currentRoute: string; storeId: string | null }): string | null {
  const routes = (ROUTES_BY_DOCS_PATH.get(docsPath) ?? []).filter((route) => storeId || !route.includes(STORE_PARAM));
  if (!routes.length) return null;
  const route = routes.includes(currentRoute) ? currentRoute : routes[0]!;
  return storeId ? route.replace(STORE_PARAM, encodeURIComponent(storeId)) : route;
}

/**
 * Links for the chosen docs paths: for each, the dashboard page (when one
 * exists) and the guide with its title. `storeId` must be the verified store,
 * never the client's. `titleFor` reads the docs page's title in `locale`
 * (the server passes `docsPageByPath`; this file stays free of the 1 MB
 * bundle, since the panel imports it).
 */
export function buildMateLinks({
  docPaths,
  locale,
  pagePath,
  storeId,
  titleFor,
}: {
  docPaths: readonly string[];
  locale: MateLocale;
  pagePath: string;
  storeId: string | null;
  titleFor: (docsPath: string) => string | null | undefined;
}): MateLink[] {
  const currentRoute = mateDashboardRoute(pagePath);
  const links: MateLink[] = [];
  for (const docsPath of docPaths.slice(0, MATE_MAX_DOC_LINKS)) {
    const href = pageHrefForDocsPath(docsPath, { currentRoute, storeId });
    if (href) links.push({ kind: "page", href, docsPath });
    const title = titleFor(docsPath)?.trim();
    links.push({ kind: "docs", href: docsUrl(docsPath as DocsPath, locale), ...(title && { title }) });
  }
  return links;
}
