/**
 * Data nodes (tree-sections spec §5.3): element nodes that draw store records.
 * A list node (`productList`, `categoryList`, `postList`) holds an item
 * template — its children — that the renderer repeats once per record. Inside
 * the template, `text`, `heading`, `paragraph`, `badge`, `image`, `button`,
 * `linkBlock` and `textLink` nodes may carry `props.bind`, naming one field of
 * the record (`title`, `price`, `image`…); the authored props are what the
 * editor shows when the node sits outside a list.
 *
 * Queries are collected per data node, keyed by node id, through the same
 * host resolvers as before (`collectCatalogQueries`, `collectContentQueries`,
 * `collectFormIds`), so the storefront and the editor need no new plumbing.
 * Props are untrusted JSON: every value is checked or clamped here.
 */
import type { ComponentNode, SectionInstance, SitePage } from "../config/schema";
import {
  PRODUCT_SORTS,
  PRODUCT_SOURCES,
  type CatalogQuery,
  type CategorySummary,
  type ContentItemSummary,
  type ContentQuery,
  type DataNeed,
  type ProductSort,
  type ProductSource,
  type ProductDetail,
  type ProductSummary,
  type RenderContext,
} from "../core/types";
import { hotspotKind, hotspotProductIndex } from "./hotspot.lib";
import { codeNodeForms, codeNodeRefs, codeNodeSources, readCodeProps } from "../code/code-props";
import { productSourceKey, sourceListNode, type ProductListSource } from "../code/list-source";

export const DATA_LIST_TYPES = ["productList", "categoryList", "postList"] as const;
export type DataListType = (typeof DATA_LIST_TYPES)[number];

/** Fields a node inside each list's template can show. */
export const DATA_BINDINGS = {
  productList: ["title", "image", "href", "price", "compareAtPrice", "discount", "rating"],
  categoryList: ["name", "image", "href", "productCount"],
  postList: ["title", "excerpt", "image", "href", "date"],
  /** The product page's current product (`ctx.product`). */
  product: ["title", "image", "href", "price", "compareAtPrice", "discount", "rating", "description", "brand", "category", "reviewCount", "seller"],
} as const satisfies Record<DataListType | "product", readonly string[]>;

export type DataRecord =
  { kind: "product"; record: ProductDetail } | { kind: "productList"; record: ProductSummary; /** The list's "second photo on hover" switch (on unless turned off). */ hoverImage?: boolean } | { kind: "categoryList"; record: CategorySummary } | { kind: "postList"; record: ContentItemSummary };

/** What each data node type needs from the store (Add-panel chips, empty states). */
export const DATA_NODE_NEEDS: Record<string, DataNeed> = {
  productList: "products",
  categoryList: "categories",
  postList: "articles",
  storeForm: "forms",
};

export const MAX_LIST_LIMIT = 24;

export function isDataList(type: string): type is DataListType {
  return (DATA_LIST_TYPES as readonly string[]).includes(type);
}

const clampLimit = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(MAX_LIST_LIMIT, Math.max(1, Math.round(value))) : fallback;
const idOf = (value: unknown) => (typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value) ? value : null);
const idsOf = (value: unknown) =>
  Array.isArray(value)
    ? value
        .map(idOf)
        .filter((id): id is string => id !== null)
        .slice(0, MAX_LIST_LIMIT)
    : [];

/** Most brands one menu or footer column shows. */
const MAX_MENU_BRANDS = 100;

/** A list's "Nth category of the store" (1–8), or null. */
const categoryIndexOf = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 8 ? value : null);

/** A store's whole category list: the most one can have (F-125). */
const MAX_STORE_CATEGORIES = 1000;

/**
 * Which categories a category list shows (F-95): `all` (absent, the flat
 * store list as before), `top` (main categories only) or `children` (the
 * ones directly in `parentCategoryId`, which may sit at any level).
 */
export const CATEGORY_LIST_LEVELS = ["all", "top", "children"] as const;
export type CategoryListLevel = (typeof CATEGORY_LIST_LEVELS)[number];
export const categoryListLevel = (value: unknown): CategoryListLevel => CATEGORY_LIST_LEVELS.find((l) => l === value) ?? "all";

/** Records a list skips first (a "lead and list" design shows the first record once). */
const offsetOf = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.min(10, Math.max(0, Math.round(value))) : 0);

/** A product list split into pages with page links (`paginate`), e.g. the home page's main grid. */
export function isPaginated(node: ComponentNode): boolean {
  return node.type === "productList" && node.props?.paginate === true;
}

/** The catalog query of a data node, or null (not a catalog node, or not set up yet). */
export function nodeCatalogQuery(node: ComponentNode, opts?: { product?: ProductDetail }): CatalogQuery | null {
  const props = node.props ?? {};
  if (node.type === "productList") {
    const source = PRODUCT_SOURCES.find((s) => s === props.source) ?? ("newest" satisfies ProductSource);
    const sort = PRODUCT_SORTS.find((s) => s === props.sort) ?? ("default" satisfies ProductSort);
    // A paginated list shows `limit` products per page (the host picks the page) and skips no lead record.
    const paginate = isPaginated(node);
    const limit = clampLimit(props.limit, 8) + (paginate ? 0 : offsetOf(props.offset));
    const extra = paginate ? { paginate: true } : {};
    if (source === "category") {
      const categoryId = idOf(props.categoryId);
      if (categoryId) return { kind: "products", source, categoryId, sort, limit, ...extra };
      const categoryIndex = categoryIndexOf(props.categoryIndex);
      return categoryIndex ? { kind: "products", source, categoryIndex, sort, limit, ...extra } : null;
    }
    if (source === "selected") {
      const productIds = idsOf(props.productIds);
      return productIds.length ? { kind: "products", source, productIds, sort, limit, ...extra } : null;
    }
    if (source === "related") {
      // Without a current product (any page but the product page) "related" is the newest.
      const product = opts?.product;
      if (!product) return { kind: "products", source: "newest", sort, limit, ...extra };
      return { kind: "products", source, relatedTo: { productId: product.id, categoryId: product.category?.id ?? null }, sort, limit, ...extra };
    }
    return { kind: "products", source, sort, limit, ...extra };
  }
  if (node.type === "hotspot") {
    // A product dot (`hotspot.tsx`): the product the seller picked, else the store's Nth newest product.
    if (hotspotKind(props.kind) !== "product") return null;
    const productId = idOf(props.productId);
    if (productId) return { kind: "products", source: "selected", productIds: [productId], sort: "default", limit: 1 };
    const index = hotspotProductIndex(props.productIndex);
    return index ? { kind: "products", source: "newest", sort: "default", limit: index } : null;
  }
  if (node.type === "categoryList") {
    // Picked categories, main categories or one's sub-categories may sit anywhere in the store's list: load them all.
    const wide = idsOf(props.categoryIds).length > 0 || categoryListLevel(props.level) !== "all";
    return { kind: "categories", limit: wide ? MAX_STORE_CATEGORIES : clampLimit(props.limit, 8) + offsetOf(props.offset) };
  }
  // The header's drop-downs and the footer's columns (F-134): a category may sit anywhere in the store's list.
  if (node.type === "navItem" || node.type === "navColumn") {
    const what = node.type === "navItem" ? props.kind : props.source;
    if (what === "category" || what === "categories") return { kind: "categories", limit: MAX_STORE_CATEGORIES };
    if (what === "brand" || what === "brands") return { kind: "brands", limit: MAX_MENU_BRANDS };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Code nodes (ROADMAP F-101, code-sections design §4.3)
// ---------------------------------------------------------------------------

/** Most products one code node's `product`/`product_list` settings load together (the host's page cap). */
export const MAX_CODE_PRODUCTS = 48;
/** Most categories one code node's `collection`/`collection_list` settings load, each with ≤ 24 products. */
export const MAX_CODE_COLLECTIONS = 6;
/** Most different product sources ("the newest 8") one code node's list settings load, each with ≤ 34 products. */
export const MAX_CODE_SOURCES = 8;

/**
 * Catalog keys of a code node's picks. Node ids match `[A-Za-z0-9_-]`, so a
 * `~` key never collides with another node's.
 */
export const codeProductsKey = (nodeId: string) => `${nodeId}~products`;
export const codeCollectionKey = (nodeId: string, categoryId: string) => `${nodeId}~c~${categoryId}`;
export const codeCategoriesKey = (nodeId: string) => `${nodeId}~categories`;
/** Content key of a code node's blog posts: one list, as long as its longest `article_list` needs. */
export const codeArticlesKey = (nodeId: string) => `${nodeId}~articles`;

/**
 * The catalog queries of a code node's picked products and categories and of
 * its lists' sources, joined to the page's up-front queries
 * (`collectCatalogQueries` with `codeSections`), so rendering never starts a
 * query. The host resolves them for its own store only (rule 5): an id of
 * another store comes back as nothing. `product`: the page's, for a `related` source.
 */
export function nodeCodeCatalogQueries(node: ComponentNode, opts?: { product?: ProductDetail }): Record<string, CatalogQuery> {
  if (node.type !== "code" || !idOf(node.id)) return {};
  const code = readCodeProps(node.props);
  if (!code) return {};
  const { productIds, collectionIds } = codeNodeRefs(code);
  const out: Record<string, CatalogQuery> = {};
  const products = productIds.filter((id) => idOf(id)).slice(0, MAX_CODE_PRODUCTS);
  if (products.length) out[codeProductsKey(node.id)] = { kind: "products", source: "selected", productIds: products, sort: "default", limit: products.length };
  const collections = collectionIds.filter((id) => idOf(id)).slice(0, MAX_CODE_COLLECTIONS);
  for (const categoryId of collections) {
    out[codeCollectionKey(node.id, categoryId)] = { kind: "products", source: "category", categoryId, sort: "default", limit: MAX_LIST_LIMIT };
  }
  // A picked category may sit anywhere in the store's list: load the whole list for its name and photo.
  let categories = collections.length ? MAX_STORE_CATEGORIES : 0;
  const sources = new Set<string>();
  for (const { type, value } of codeNodeSources(code)) {
    // The query of the Drag & Drop list with the same choice, so both show the same records.
    const query = nodeCatalogQuery(sourceListNode(type, value), opts);
    if (query?.kind === "categories") categories = Math.max(categories, query.limit);
    if (query?.kind !== "products") continue;
    const key = productSourceKey(node.id, value as ProductListSource);
    if (sources.size >= MAX_CODE_SOURCES && !sources.has(key)) continue;
    sources.add(key);
    out[key] = query;
  }
  if (categories) out[codeCategoriesKey(node.id)] = { kind: "categories", limit: categories };
  return out;
}

/** The blog posts a code node's `article_list` settings show, loaded once; empty when it has none. */
export function nodeCodeContentQueries(node: ComponentNode): Record<string, ContentQuery> {
  if (node.type !== "code" || !idOf(node.id)) return {};
  const code = readCodeProps(node.props);
  const limits = code ? codeNodeSources(code).map(({ type, value }) => nodeContentQuery(sourceListNode(type, value))?.limit ?? 0) : [];
  const limit = Math.max(0, ...limits);
  return limit ? { [codeArticlesKey(node.id)]: { collection: "blog", limit } } : {};
}

/** The blog query of a post list. */
export function nodeContentQuery(node: ComponentNode): ContentQuery | null {
  return node.type === "postList" ? { collection: "blog", limit: clampLimit(node.props?.limit, 3) + offsetOf(node.props?.offset) } : null;
}

/** The store form a form node shows. */
export function nodeFormId(node: ComponentNode): string | null {
  return node.type === "storeForm" ? idOf(node.props?.formId) : null;
}

/** The forms a code node shows (`form` settings, F-121); none for any other node. */
export function nodeCodeFormIds(node: ComponentNode): string[] {
  const code = node.type === "code" ? readCodeProps(node.props) : null;
  return code ? codeNodeForms(code) : [];
}

/** Every node of a tree, depth first. */
export function walkNodes(nodes: readonly ComponentNode[] | undefined, visit: (node: ComponentNode) => void): void {
  for (const node of nodes ?? []) {
    visit(node);
    walkNodes(node.children, visit);
  }
}

/** The id of the product list in `productCatalogSection`; its records go in `ctx.catalog.products[CATALOG_LIST_ID]`. */
export const CATALOG_LIST_ID = "catalog-products";

/** The list setting of the code node that draws the catalog (`liquidCatalogSection`, the node's id is `CATALOG_LIST_ID`); never queried. */
export const CATALOG_ROWS_SOURCE: ProductListSource = { source: "newest", limit: MAX_LIST_LIMIT };

/** A page of products already loaded, under the keys a tree or a Liquid catalog section reads. */
export const catalogRows = (rows: ProductSummary[]): Record<string, ProductSummary[]> => ({
  [CATALOG_LIST_ID]: rows,
  [productSourceKey(CATALOG_LIST_ID, CATALOG_ROWS_SOURCE)]: rows,
});

/** A one-column product list: its card is a wide row (photo beside the name and cart button), not a grid card. */
export const isRowList = (node: ComponentNode) => node.style?.columns === 1;

/**
 * The site's own product card on pages the builder does not lay out (the
 * /products catalog): the item template of the first grid product list on
 * the home page, else on any page, repeated in a plain catalog grid (4/3/2
 * columns, or `opts.columns` on desktop, and the list's own gaps). A site whose lists are all one-column rows
 * (e.g. "Campaign with products") keeps its row card in 2/2/1 columns, so a
 * row is never squeezed into a quarter of the page. Null when the site has
 * no product list.
 */
export function productCatalogSection(pages: readonly SitePage[], opts?: { columns?: 3 | 4 }): SectionInstance | null {
  const ordered = [...pages.filter((p) => p.isHome), ...pages.filter((p) => !p.isHome)];
  let grid: ComponentNode | undefined;
  let rows: ComponentNode | undefined;
  for (const page of ordered) {
    for (const instance of page.content.sections) {
      walkNodes(instance.componentTree, (node) => {
        if (node.type !== "productList" || !node.children.length) return;
        if (isRowList(node)) rows ??= node;
        else grid ??= node;
      });
      if (grid) break;
    }
    if (grid) break;
  }
  const list = grid ?? rows;
  if (!list) return null;
  const columns = grid ? { desktop: opts?.columns ?? 4, tablet: 3, mobile: 2 } : { desktop: 2, tablet: 2, mobile: 1 };
  const gap = list.style?.gap ?? 16;
  const tablet = list.breakpointStyles?.tablet?.gap;
  const mobile = list.breakpointStyles?.mobile?.gap;
  return {
    id: "products-catalog",
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [
      {
        id: "products-catalog-root",
        type: "section",
        props: {},
        children: [
          {
            id: CATALOG_LIST_ID,
            type: "productList",
            props: { source: "newest", limit: MAX_LIST_LIMIT },
            style: { columns: columns.desktop, gap },
            breakpointStyles: {
              tablet: { columns: columns.tablet, ...(tablet != null && { gap: tablet }) },
              mobile: { columns: columns.mobile, ...(mobile != null && { gap: mobile }) },
            },
            children: list.children,
          },
        ],
      },
    ],
  };
}

/**
 * Only the code nodes of a section, as a section of its own: what
 * `collectCatalogQueries` needs to load the products and categories a code
 * card picked (F-119b) when the section's own list is already loaded (the
 * /products catalog). Empty when it has none. The catalog's own Liquid grid
 * keeps its other picks but not its list: the page's rows are in `catalogRows`.
 */
export function codeNodesSection(instance: SectionInstance): SectionInstance[] {
  const nodes: ComponentNode[] = [];
  walkNodes(instance.componentTree, (node) => {
    if (node.type !== "code") return;
    nodes.push(node.id === CATALOG_LIST_ID ? { ...node, props: { ...node.props, settings: { ...(node.props.settings as Record<string, unknown>), items: [] } } } : node);
  });
  return nodes.length ? [{ id: `${instance.id}-code`, sectionId: "custom-section", version: 1, props: {}, componentTree: nodes }] : [];
}

/** A dot that shows a store product (`hotspot` with kind `product`). */
export function isProductHotspot(node: ComponentNode): boolean {
  return node.type === "hotspot" && hotspotKind(node.props?.kind) === "product";
}

/**
 * The product a product dot shows: the picked one, else the store's Nth
 * newest. Null when it is not set up, not resolved, or no longer in the store.
 */
export function hotspotProduct(node: ComponentNode, ctx: RenderContext): ProductSummary | null {
  if (!isProductHotspot(node) || !nodeCatalogQuery(node)) return null;
  const records = ctx.catalog.products[node.id] ?? [];
  const productId = idOf(node.props?.productId);
  if (productId) return records.find((record) => record.id === productId) ?? records[0] ?? null;
  const index = hotspotProductIndex(node.props?.productIndex);
  return index ? (records[index - 1] ?? null) : null;
}

/** The store data a tree draws (for presets and empty-state chips). */
export function treeDataNeeds(nodes: readonly ComponentNode[] | undefined): DataNeed[] {
  const out = new Set<DataNeed>();
  walkNodes(nodes, (node) => {
    const need = isProductHotspot(node) ? "products" : DATA_NODE_NEEDS[node.type];
    if (need) out.add(need);
  });
  return [...out];
}

/** The records a list node draws, in order. Unresolved means none. */
export function listRecords(node: ComponentNode, ctx: RenderContext): DataRecord[] {
  const props = node.props ?? {};
  if (node.type === "productList") {
    if (!nodeCatalogQuery(node)) return [];
    // The host already resolved the current page of a paginated list.
    const offset = isPaginated(node) ? 0 : offsetOf(props.offset);
    return (ctx.catalog.products[node.id] ?? []).slice(offset, offset + clampLimit(props.limit, 8)).map((record) => ({ kind: "productList", record, hoverImage: props.hoverSecondImage !== false }));
  }
  if (node.type === "categoryList") {
    return categoryListRecords(props, ctx.catalog.categories ?? []).map((record) => ({ kind: "categoryList", record }));
  }
  if (node.type === "postList") {
    const offset = offsetOf(props.offset);
    return (ctx.content?.items[node.id] ?? []).slice(offset, offset + clampLimit(props.limit, 3)).map((record) => ({ kind: "postList", record }));
  }
  return [];
}

/**
 * The categories a category list shows, in order: hand-picked ones (in the
 * seller's order) win; else the store's list filtered by `level` (F-95),
 * then `offset` and `limit`. Without `level` this is the flat list as before.
 */
export function categoryListRecords(props: Record<string, unknown>, all: readonly CategorySummary[]): CategorySummary[] {
  const picked = idsOf(props.categoryIds);
  if (picked.length) return picked.map((id) => all.find((c) => c.id === id)).filter((c): c is CategorySummary => Boolean(c));
  const level = categoryListLevel(props.level);
  const parentId = idOf(props.parentCategoryId);
  const shown =
    level === "top"
      ? all.filter((c) => !c.parentKey)
      : level === "children"
        ? parentId
          ? all.filter((c) => c.parentKey === parentId)
          : []
        : all;
  return shown.slice(offsetOf(props.offset), offsetOf(props.offset) + clampLimit(props.limit, 8));
}

/** An amount without its currency, in western digits like the host's prices (`formatPricePlain`). */
function plainAmount(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { maximumFractionDigits: 2, numberingSystem: "latn" }).format(amount);
}

/** The fields a product list card and the product page share. */
function productSummaryValue(p: ProductSummary, bind: string, ctx: RenderContext): string | null {
  switch (bind) {
    case "title":
      return p.title;
    case "image":
      return p.image;
    case "href":
      return p.href;
    case "price":
      return p.price == null ? null : ctx.formatPrice(p.price);
    case "compareAtPrice":
      // The price before the discount: the amount alone, struck through by the renderer (owner, 2026-10-29).
      return p.compareAtPrice != null && p.price != null && p.compareAtPrice > p.price ? plainAmount(p.compareAtPrice, ctx.locale) : null;
    case "discount": {
      if (p.compareAtPrice == null || p.price == null || p.compareAtPrice <= p.price) return null;
      const off = Math.round((1 - p.price / p.compareAtPrice) * 100);
      // "خصم 10%" / "10% Off", western digits like the prices: a minus read like a zero in Arabic (owner, 2026-10-29).
      return off > 0 ? (ctx.locale === "ar" ? `خصم ${off}%` : `${off}% Off`) : null;
    }
    case "rating":
      return p.rating ? new Intl.NumberFormat(ctx.locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 1 }).format(p.rating) : null;
  }
  return null;
}

/**
 * The value of `bind` for a record: text, a link or an image URL. `null`
 * means "nothing to show" (no sale price, no image), and the node is skipped.
 */
export function boundValue(scope: DataRecord, bind: unknown, ctx: RenderContext): string | null {
  if (typeof bind !== "string") return null;
  switch (scope.kind) {
    case "product": {
      const p = scope.record;
      switch (bind) {
        case "description":
          return p.description || null;
        case "brand":
          return p.brand || null;
        case "category":
          return p.category?.name ?? null;
        case "reviewCount":
          return p.reviewCount > 0 ? new Intl.NumberFormat(ctx.locale === "ar" ? "ar-EG" : "en-US").format(p.reviewCount) : null;
        case "seller":
          return p.seller.name || null;
      }
      return productSummaryValue(p, bind, ctx);
    }
    case "productList":
      return productSummaryValue(scope.record, bind, ctx);
    case "categoryList": {
      const c = scope.record;
      switch (bind) {
        case "name":
          return c.name;
        case "image":
          return c.image;
        case "href":
          return c.href;
        case "productCount":
          return c.productCount == null ? null : new Intl.NumberFormat(ctx.locale === "ar" ? "ar-EG" : "en-US").format(c.productCount);
      }
      return null;
    }
    case "postList": {
      const post = scope.record;
      switch (bind) {
        case "title":
          return post.title;
        case "excerpt":
          return post.excerpt ?? null;
        case "image":
          return post.image ?? null;
        case "href":
          return post.href;
        case "date":
          return post.publishedAt ? (ctx.formatDate?.(post.publishedAt) ?? post.publishedAt.slice(0, 10)) : null;
      }
      return null;
    }
  }
}
