/**
 * Indexing rules for Tallaby Souq pages (F-118g; docs/plans/souq-seo-perf-audit.md
 * C3, C4, H2, H3, H5). Pure and client-safe: the robots decision, absolute
 * self-canonicals, hreflang and the header's language link all come from here.
 *
 * - Every page is `follow`; only `index` changes.
 * - Nothing is indexed while the `souq_indexable` switch is off.
 * - Home, and a category, store or deals listing with no filter or sort, are
 *   indexed (when not thin). Page 2 and later of such a listing are indexed too,
 *   with their own canonical, so every store and product stays reachable (H3).
 * - Filtered, sorted and search views, product pages and 404s are never indexed.
 */

import {
  isIndexableSouqQuery,
  parseSouqQuery,
  souqCategoryLinkTarget,
  souqQueryToSearchParams,
  type SouqCategoryNode,
  type SouqQuery,
} from "@workspace/lib/souq";
import { souqOrigin } from "@workspace/lib/storefront/platform-hosts";
import { souqHref, type SouqLocale } from "./souq-links.lib";
import { souqShouldIndex } from "./souq-page.lib";

export const SOUQ_LOCALES: readonly SouqLocale[] = ["ar", "en"];

export type SouqPageKind = "home" | "listing" | "search" | "product" | "missing";

export type SouqRobots = { index: boolean; follow: true };

/** The query with its page set to 1: what decides if a listing view is a clean one. */
const firstPage = (query: SouqQuery): SouqQuery => ({ ...query, page: 1 });

/** A listing view with no filter, sort or search (any page). */
export function isCleanSouqListing(query: SouqQuery): boolean {
  return isIndexableSouqQuery(firstPage(query));
}

/** The one robots decision of every Souq page. */
export function souqRobots(input: {
  indexable: boolean;
  kind: SouqPageKind;
  query?: SouqQuery;
  thin?: boolean;
}): SouqRobots {
  const follow = true as const;
  if (!input.indexable) return { index: false, follow };
  switch (input.kind) {
    case "home":
      return { index: true, follow };
    case "listing": {
      const query = input.query ?? parseSouqQuery({});
      return { index: souqShouldIndex({ query: firstPage(query), thin: input.thin ?? false }), follow };
    }
    default:
      return { index: false, follow };
  }
}

/**
 * The canonical query of a listing view: `?page=N` (N ≥ 2) of a clean listing,
 * nothing otherwise. utm_*, fbclid, gclid, page=1, filters and sort all drop
 * (a filtered view's canonical is the clean URL).
 */
export function souqCanonicalParams(query: SouqQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (isCleanSouqListing(query) && query.page > 1) params.set("page", String(query.page));
  return params;
}

/** `https://souq.tallaby.com/en/c/x?page=2`. */
export function souqAbsoluteUrl(locale: SouqLocale, path: string, params?: URLSearchParams): string {
  return `${souqOrigin()}${souqHref(locale, path, params)}`;
}

/** hreflang map: ar (unprefixed), en (/en) and x-default (Arabic). */
export function souqLanguageAlternates(path: string, params?: URLSearchParams): Record<string, string> {
  const ar = souqAbsoluteUrl("ar", path, params);
  return { ar, en: souqAbsoluteUrl("en", path, params), "x-default": ar };
}

/**
 * `robots` and `alternates` for a Souq page. `path` is the public path without
 * locale (`/`, `/c/x`, `/s/x`, `/deals`). A listing's canonical drops every
 * parameter but `page` (N ≥ 2 of a clean view); hreflang is given only where
 * the page is its own canonical (home and clean listings).
 */
export function souqPageMetadata(input: {
  indexable: boolean;
  kind: "home" | "listing";
  locale: SouqLocale;
  path: string;
  query?: SouqQuery;
  thin?: boolean;
}): { robots: SouqRobots; alternates: { canonical: string; languages?: Record<string, string> } } {
  const query = input.query ?? parseSouqQuery({});
  const robots = souqRobots({ indexable: input.indexable, kind: input.kind, query, thin: input.thin });
  const params = souqCanonicalParams(query);
  const canonical = souqAbsoluteUrl(input.locale, input.path, params);
  const selfCanonical = input.kind === "home" || isCleanSouqListing(query);
  return {
    robots,
    alternates: selfCanonical ? { canonical, languages: souqLanguageAlternates(input.path, params) } : { canonical },
  };
}

/** Robots only (search, product, not found): never indexed, links followed. */
export const SOUQ_NOINDEX: SouqRobots = { index: false, follow: true };

/**
 * A collapsed category (no direct products, exactly one shown child) is not a
 * page of its own: its URL answers 308 to this target (H5). Null for any other.
 */
export function souqCollapsedTarget(node: SouqCategoryNode): SouqCategoryNode | null {
  const target = souqCategoryLinkTarget(node);
  return target.id === node.id ? null : target;
}

/**
 * The public locale and path of a Souq page from a pathname, public
 * (`/en/c/x`) or internal (`/en/souq-site/cached/c/x`): a prerendered page may
 * see either, so both give the same answer (no hydration mismatch).
 */
export function souqPublicPath(pathname: string): { locale: SouqLocale; path: string } {
  const internal = /^\/(ar|en)\/souq-site(\/.*)?$/.exec(pathname);
  if (internal) {
    const rest = (internal[2] ?? "").replace(/^\/cached(?=\/|$)/, "");
    return { locale: internal[1] === "en" ? "en" : "ar", path: rest || "/" };
  }
  if (pathname === "/en" || pathname.startsWith("/en/")) return { locale: "en", path: pathname.slice(3) || "/" };
  return { locale: "ar", path: pathname || "/" };
}

/**
 * The same page in the other language, for the header's language link: same
 * path, the query Souq understands (filters, sort, page, search), nothing else.
 */
export function souqOtherLanguageHref(
  pathname: string,
  search: URLSearchParams | null,
): { locale: SouqLocale; href: string } {
  const { locale, path } = souqPublicPath(pathname);
  const other: SouqLocale = locale === "ar" ? "en" : "ar";
  const params = search ? souqQueryToSearchParams(parseSouqQuery(search)) : undefined;
  return { locale: other, href: souqHref(other, path, params) };
}
