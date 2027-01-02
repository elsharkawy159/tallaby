import { SELLER_SEARCH_MIN } from "@workspace/lib/admin";
import type { AdminRole } from "@/lib/auth/middleware-types";
import { menuPages, visibleSections } from "./sidebar.config";

export const PAGE_RESULTS_MAX = 8;

/** Menu pages whose title, link, group or keywords hold every typed word; titles that start with it come first. No text lists them all. Only pages the role may open. */
export function findPages(query: string, role: AdminRole) {
  const open = new Set(visibleSections(role).flatMap((section) => section.links.map((link) => link.key)));
  const pages = menuPages.filter((page) => open.has(page.link.key));
  const text = query.trim().toLowerCase();
  if (!text) return pages;
  const words = text.split(/\s+/);
  const starts = (title: string) => (title.toLowerCase().startsWith(text) ? 0 : 1);
  return pages
    .filter((page) => {
      const haystack = [page.title, page.tab, page.link.title, page.section.title, page.keywords].filter(Boolean).join(" ").toLowerCase();
      return words.every((word) => haystack.includes(word));
    })
    .sort((a, b) => starts(a.title) - starts(b.title))
    .slice(0, PAGE_RESULTS_MAX);
}

/** What to ask the server for, or null while there is too little to search. */
export function serverQuery(query: string): string | null {
  const text = query.trim();
  return text.length >= SELLER_SEARCH_MIN ? text : null;
}
