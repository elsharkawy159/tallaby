import type { SiteConfig, SitePage } from "./schema";

/**
 * The shop's own pages that a theme draws (F-148): each is the layout of a
 * storefront route, not a page with an address of its own. A site has at most
 * one of each; without one, the route draws Tallaby's fixed page.
 */
export const TEMPLATE_PAGE_KINDS = ["product", "collection", "list-collections", "search", "cart", "blog", "article", "not-found", "login", "account"] as const;
export type TemplatePageKind = (typeof TEMPLATE_PAGE_KINDS)[number];

/** `kind` of a site page. Absent means "page". */
export const PAGE_KINDS = ["page", ...TEMPLATE_PAGE_KINDS] as const;
export type PageKind = (typeof PAGE_KINDS)[number];

/** The product page's slug. It is reserved for normal pages (it shadows the storefront route). */
export const PRODUCT_PAGE_SLUG = "product";

const TEMPLATE_SLUG_PREFIX = "template-";
/** The fixed slug of a template page. Prefixed, so it never meets a page a seller already has, like /collection. */
export const templatePageSlug = (kind: TemplatePageKind): string => (kind === "product" ? PRODUCT_PAGE_SLUG : `${TEMPLATE_SLUG_PREFIX}${kind}`);

/** A slug only a template page may take. */
export const isTemplatePageSlug = (slug: string): boolean => TEMPLATE_PAGE_KINDS.some((kind) => templatePageSlug(kind) === slug);

/** A stored kind (`store_pages.kind`); anything unknown is a normal page. */
export const pageKindOf = (value: unknown): PageKind => ((PAGE_KINDS as readonly unknown[]).includes(value) ? (value as PageKind) : "page");

/** A stored kind as a page config holds it: left out for a normal page. */
export const pageKindField = (value: unknown): { kind?: TemplatePageKind } => {
  const kind = pageKindOf(value);
  return kind === "page" ? {} : { kind };
};

/** The layout of a shop route (product, cart, blog…), never a page with its own address. */
export function isTemplatePage(page: { kind?: string | null }): boolean {
  return pageKindOf(page.kind) !== "page";
}

export function isProductPage(page: { kind?: string | null }): boolean {
  return page.kind === "product";
}

export function templatePageOf(config: Pick<SiteConfig, "pages">, kind: TemplatePageKind): SitePage | undefined {
  return config.pages.find((page) => page.kind === kind);
}

export function productPageOf(config: Pick<SiteConfig, "pages">): SitePage | undefined {
  return templatePageOf(config, "product");
}

/** Pages a visitor can navigate to as normal pages: everything but the template pages. */
export function navPages<T extends Pick<SitePage, "kind">>(config: { pages: T[] }): T[] {
  return config.pages.filter((p) => !isTemplatePage(p));
}
