/** Query keys of a listing page that search engines may index (`storeCatalogSeo`). */
const INDEXED_KEYS = new Set(["category", "view", "brand", "page"]);

/**
 * `rel` of a link to a store's listing page. A search, a sort, a filter or a
 * category of one brand is never indexed (`storeCatalogSeo`), and their
 * combinations are endless: "nofollow" keeps Google's visits for the pages
 * that count (the products, categories and brands). Undefined for those.
 */
export function crawlRel(href: string): "nofollow" | undefined {
  const params = new URLSearchParams(href.split("?")[1] ?? "");
  const extra = [...params.keys()].some((key) => !INDEXED_KEYS.has(key));
  return extra || (params.has("category") && params.has("brand")) ? "nofollow" : undefined;
}
