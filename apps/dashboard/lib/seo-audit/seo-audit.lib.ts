/**
 * Apps › SEO audit (ROADMAP.md F-211): what keeps a store and its products from
 * showing well in search. Pure and computed, never AI. It reads the texts the
 * storefront renders: the product's own search text, else its name and description.
 */
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from "@workspace/lib/stores";

/** The newest active products one audit reads. */
export const SEO_AUDIT_MAX_PRODUCTS = 2000;
/** How many products each problem lists. */
export const SEO_AUDIT_LIST_LIMIT = 20;

export type SeoAuditProduct = {
  id: string;
  /** Its name in the store's main language. */
  title: string;
  /** Its own search title, when the seller wrote one. */
  metaTitle: string | null;
  /** Length of the search description, else of the description. */
  descriptionLength: number;
  hasPhoto: boolean;
};

/** Most harmful first. */
export const SEO_PRODUCT_ISSUES = ["noPhoto", "noDescription", "sameTitle", "shortDescription", "longTitle"] as const;
export type SeoProductIssue = (typeof SEO_PRODUCT_ISSUES)[number];

export type SeoIssueGroup = { issue: SeoProductIssue; count: number; products: { id: string; title: string }[] };

const searchTitle = (product: SeoAuditProduct) => product.metaTitle?.trim() || product.title.trim();
const titleKey = (product: SeoAuditProduct) => searchTitle(product).toLocaleLowerCase().replace(/\s+/g, " ");

export function auditProducts(products: readonly SeoAuditProduct[]): { groups: SeoIssueGroup[]; healthy: number } {
  const titles = new Map<string, number>();
  for (const product of products) titles.set(titleKey(product), (titles.get(titleKey(product)) ?? 0) + 1);

  const has: Record<SeoProductIssue, (product: SeoAuditProduct) => boolean> = {
    noPhoto: (product) => !product.hasPhoto,
    noDescription: (product) => product.descriptionLength === 0,
    sameTitle: (product) => titleKey(product) !== "" && titles.get(titleKey(product))! > 1,
    shortDescription: (product) => product.descriptionLength > 0 && product.descriptionLength < SEO_DESCRIPTION_RANGE.min,
    longTitle: (product) => searchTitle(product).length > SEO_TITLE_RANGE.max,
  };
  const groups = SEO_PRODUCT_ISSUES.flatMap((issue) => {
    const found = products.filter(has[issue]);
    return found.length
      ? [{ issue, count: found.length, products: found.slice(0, SEO_AUDIT_LIST_LIMIT).map(({ id, title }) => ({ id, title })) }]
      : [];
  });
  return { groups, healthy: products.filter((product) => !SEO_PRODUCT_ISSUES.some((issue) => has[issue](product))).length };
}

export const SEO_STORE_CHECKS = ["live", "indexing", "products", "description", "searchConsole"] as const;
export type SeoStoreCheck = (typeof SEO_STORE_CHECKS)[number];

export function auditStore(
  storeId: string,
  facts: { live: boolean; billingOffline: boolean; searchConsoleHref: string; indexing: boolean; hasProducts: boolean; ownDescription: string | null; searchConsole: boolean },
): { check: SeoStoreCheck; ok: boolean; href: string }[] {
  const store = `/stores/${storeId}`;
  return [
    { check: "live", ok: facts.live && !facts.billingOffline, href: facts.billingOffline ? "/wallet" : `${store}/website` },
    { check: "indexing", ok: facts.indexing, href: `${store}/settings/seo` },
    { check: "products", ok: facts.hasProducts, href: `${store}/products` },
    { check: "description", ok: (facts.ownDescription?.trim().length ?? 0) >= SEO_DESCRIPTION_RANGE.min, href: `${store}/settings/seo` },
    { check: "searchConsole", ok: facts.searchConsole, href: facts.searchConsoleHref },
  ];
}
