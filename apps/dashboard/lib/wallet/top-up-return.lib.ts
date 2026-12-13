import { safeDashboardPath } from "@/lib/navigation/safe-path.lib";

/**
 * "Back to where you were" after a top-up (docs/dashboard-ux-map.md §6 #21,
 * ROADMAP.md F-145g). The dashboard keeps the last page the seller opened
 * before the wallet in sessionStorage (LastPageTracker); the top-up form sends
 * it with the amount, the server checks it and adds it to Kashier's return URL
 * as `from`, and the return page checks it again before offering the button.
 * Navigation only: it never changes what is paid or credited. Pure.
 */

/** The query parameter on /wallet/top-up. */
export const TOP_UP_RETURN_PARAM = "from";
/** sessionStorage key of the last page opened before the wallet. */
export const LAST_PAGE_STORAGE_KEY = "tallaby:last-page";
/** Longest path kept. */
export const TOP_UP_RETURN_MAX = 300;

/** Pages that are never a place to go back to: the wallet itself, sign-in and signup, print views, OAuth. */
const NOT_A_RETURN = /^\/(?:wallet|financial|login|signup|auth|oauth|print|api)(?:[/?#]|$)/i;

/**
 * A dashboard path (no locale prefix) worth going back to, or null. Same
 * same-origin rules as `safeDashboardPath` (one leading slash, no backslash,
 * control character or scheme, no /api), at most TOP_UP_RETURN_MAX long, and
 * not one of the pages above. A leading /ar or /en is dropped, since the
 * dashboard's Link adds the current locale.
 */
export function safeTopUpReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > TOP_UP_RETURN_MAX) return null;
  if (safeDashboardPath(value) !== value) return null;
  const path = value.replace(/^\/(?:ar|en)(?=[/?#]|$)/, "") || "/";
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (NOT_A_RETURN.test(path)) return null;
  return path;
}

/** Whether LastPageTracker records this page (pathname without locale, plus its query). */
export function isReturnablePage(path: string): boolean {
  return safeTopUpReturnPath(path) !== null;
}
