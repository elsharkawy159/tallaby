/** Souq's phone navigation (design proposal §10). Pure. */

export type SouqBottomNavTab = "home" | "categories" | "deals" | "stores";

/**
 * Which tab a Souq path belongs to, or "hidden" on the product page (its buy
 * bar takes the bottom of the screen there, design proposal §10).
 */
export function souqBottomNavTab(path: string): SouqBottomNavTab | null | "hidden" {
  if (path.startsWith("/p/")) return "hidden";
  if (path === "/") return "home";
  if (path === "/deals" || path.startsWith("/deals/")) return "deals";
  if (path === "/stores" || path.startsWith("/stores/") || path.startsWith("/s/")) return "stores";
  if (path.startsWith("/c/")) return "categories";
  return null;
}
