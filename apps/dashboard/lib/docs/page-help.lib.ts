import { DOCS_LINKS, type DocsPath } from "@workspace/lib/docs/docs-links";
import { mateDashboardRoute } from "@/lib/mate/mate-links.lib";

/**
 * The docs page that explains the dashboard page at `pathname` (with or
 * without the locale prefix, any query), for the page header's help button
 * (docs/dashboard-ux-map.md §6 #24, ROADMAP.md F-145g). Only an exact route
 * of DOCS_LINKS counts (`/stores/<id>/…` is matched as `/stores/[storeId]/…`);
 * a page without one gets null, so no button. Pure.
 */
export function pageDocsPath(pathname: string | null | undefined): DocsPath | null {
  if (typeof pathname !== "string" || !pathname.startsWith("/")) return null;
  const route = mateDashboardRoute(pathname);
  return Object.hasOwn(DOCS_LINKS, route) ? DOCS_LINKS[route]! : null;
}
