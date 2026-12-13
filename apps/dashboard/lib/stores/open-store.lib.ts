import { isUuid } from "@/lib/auth/access.lib";

/**
 * "Open an account-level page for store X" (docs/dashboard-ux-map.md §5.1 B1, B3).
 * Account-level pages (/orders, /coupons, /reviews, /marketing/…) show the store
 * selected in the sidebar (the `tallaby_store` cookie). A link that means another
 * store goes through GET /api/stores/<id>/open?next=<path>, which selects that
 * store (only one of the session seller's own) and then opens the page.
 */

/** Longest `next` accepted; anything longer opens the home page. */
export const OPEN_STORE_NEXT_MAX = 512;

/**
 * The page to open after selecting the store: a dashboard path only. It must
 * start with exactly one `/`, have no backslash, control character or scheme,
 * and not be an /api route; anything else becomes `/`.
 */
export function safeNextPath(value: string | null | undefined): string {
  if (typeof value !== "string" || value.length === 0 || value.length > OPEN_STORE_NEXT_MAX) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  // A backslash is read as `/` by browsers (`/\evil.com`); control characters can split headers.
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  if (/^\/api(?:[/?#]|$)/i.test(value)) return "/";
  // Belt and braces: it must still resolve on the same origin.
  try {
    const base = "http://dashboard.invalid";
    if (new URL(value, base).origin !== base) return "/";
  } catch {
    return "/";
  }
  return value;
}

/** The route that selects `storeId` and then opens `next` (already locale-prefixed). */
export function openStoreHref(storeId: string, next: string): string {
  return `/api/stores/${encodeURIComponent(storeId)}/open?next=${encodeURIComponent(next)}`;
}

/**
 * Where a link to an account-level page should point when it means `targetStoreId`:
 * the plain path when that store is already the selected one (or there is no
 * single store), else the open-store route with the locale-prefixed path.
 * `localize` turns a dashboard path into the current locale's URL.
 */
export function accountPageHref(
  path: string,
  targetStoreId: string | null | undefined,
  selectedStoreId: string | null | undefined,
  localize: (path: string) => string,
): string {
  if (!targetStoreId || !isUuid(targetStoreId) || targetStoreId === selectedStoreId) return path;
  return openStoreHref(targetStoreId, localize(path));
}

/**
 * A route handler href (under /api): render it as a plain `<a>`, never the
 * locale-aware Link, which would add `/en` and could prefetch it (a prefetch
 * would switch the selected store).
 */
export function isRouteHandlerHref(href: string): boolean {
  return href === "/api" || href.startsWith("/api/");
}
