/**
 * souq.tallaby.com's robots.txt and sitemap.xml (F-118g; docs/plans/souq-marketplace.md
 * §9, souq-seo-perf-audit.md H1). Pure: the routes under `souq-site/` pass the
 * cached catalog in.
 */

import type { MetadataRoute } from "next";
import { isThinSouqCategory, type SouqCategoryNode } from "@workspace/lib/souq";
import { crawlRules } from "@/lib/sitemap/robots.lib";
import { serializeUrlset, type ChangeFrequency, type SitemapEntry, type SitemapPageType } from "@/lib/sitemap/sitemap.lib";
import { souqCollapsedTarget, souqAbsoluteUrl, souqLanguageAlternates, SOUQ_LOCALES } from "./souq-seo.lib";

/** Query parameters of filtered and sorted views (`lib/souq` parseSouqQuery), never paging. */
export const SOUQ_FILTER_PARAMS = ["q", "dept", "store", "min", "max", "rating", "sale", "stock", "sort"] as const;

/**
 * Search and filtered/sorted views are kept out of the crawl; `page=` stays
 * allowed (it is how crawlers reach every store and product, audit H1/H3).
 * The buy links (`/go?…`) are out too; `?` keeps a page named "go…" crawlable.
 * Each parameter as the first one (`?x=`) and as a later one (`&x=`).
 */
export const SOUQ_DISALLOW: readonly string[] = [
  "/search",
  "/en/search",
  "/go?",
  "/en/go?",
  ...SOUQ_FILTER_PARAMS.flatMap((p) => [`/*?${p}=`, `/*&${p}=`]),
];

/**
 * Allow all (but search and filters) whether `souq_indexable` is on or off:
 * crawlers must fetch the pages to see their noindex while it is off.
 */
export function souqRobotsFile(origin: string): MetadataRoute.Robots {
  return { rules: crawlRules("ar", SOUQ_DISALLOW), sitemap: `${origin}/sitemap.xml`, host: origin };
}

export type SouqSitemapInput = {
  tree: SouqCategoryNode[];
  stores: { subdomain: string }[];
  /** ISO time of the newest listed product (home), and of the newest deal. */
  newestProductAt: string | null;
  newestDealAt: string | null;
  hasDeals: boolean;
};

function entriesFor(
  path: string,
  type: SitemapPageType,
  meta: { lastModified: string | null; changeFrequency: ChangeFrequency; priority: number },
): SitemapEntry[] {
  const alternates = souqLanguageAlternates(path);
  return SOUQ_LOCALES.map((locale) => ({
    url: souqAbsoluteUrl(locale, path),
    locale,
    type,
    path,
    label: null,
    alternates,
    ...meta,
  }));
}

/** Category pages that are pages of their own: not collapsed into a child and not thin. */
export function souqSitemapCategories(tree: SouqCategoryNode[]): SouqCategoryNode[] {
  const out: SouqCategoryNode[] = [];
  const walk = (nodes: SouqCategoryNode[]) => {
    for (const node of nodes) {
      if (!souqCollapsedTarget(node) && !isThinSouqCategory(node)) out.push(node);
      walk(node.children);
    }
  };
  walk(tree);
  return out;
}

/**
 * Home, deals, the stores index, every non-thin category link target and every store with a
 * listed product, in Arabic and English with hreflang alternates. Product
 * pages are left out (noindex, canonical on the store).
 */
export function buildSouqSitemapEntries(input: SouqSitemapInput): SitemapEntry[] {
  const entries = entriesFor("/", "page", { lastModified: input.newestProductAt, changeFrequency: "daily", priority: 1 });
  if (input.hasDeals) {
    entries.push(...entriesFor("/deals", "page", { lastModified: input.newestDealAt, changeFrequency: "daily", priority: 0.8 }));
  }
  if (input.stores.length > 0) {
    entries.push(...entriesFor("/stores", "page", { lastModified: null, changeFrequency: "weekly", priority: 0.7 }));
  }
  const seen = new Set<string>();
  for (const node of souqSitemapCategories(input.tree)) {
    if (seen.has(node.slug)) continue;
    seen.add(node.slug);
    entries.push(
      ...entriesFor(`/c/${encodeURIComponent(node.slug)}`, "category", { lastModified: null, changeFrequency: "daily", priority: 0.7 }),
    );
  }
  for (const store of input.stores) {
    entries.push(
      ...entriesFor(`/s/${encodeURIComponent(store.subdomain)}`, "store", { lastModified: null, changeFrequency: "weekly", priority: 0.6 }),
    );
  }
  return entries;
}

/** The sitemap XML, without the `/sitemap.xsl` stylesheet line (that file lives on tallaby.com and store hosts only). */
export function serializeSouqSitemap(entries: SitemapEntry[]): string {
  return serializeUrlset(entries).replace(/<\?xml-stylesheet[^>]*\?>\n/, "");
}
