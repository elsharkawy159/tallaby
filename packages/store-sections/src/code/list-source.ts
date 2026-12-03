/**
 * Where a list setting of a code section gets its records (ROADMAP F-121):
 * picked ids (an array, as before) or a source, e.g.
 * `{ "source": "best-sellers", "limit": 4 }`. A source asks for the very
 * records a Drag & Drop list with the same choice shows: it becomes that
 * list's props (`sourceListNode`), and `elements/data.ts` answers them.
 *
 * Values are untrusted: `normalizeListSource` keeps known keys with checked
 * values only. A category id is resolved by the host in its own store (rule 5).
 * Pure and browser-safe (the editor's fields use it too).
 */
import type { ComponentNode } from "../config/schema";
import { PRODUCT_SORTS, PRODUCT_SOURCES, type ProductSort, type ProductSource } from "../core/types";

export const LIST_SETTING_TYPES = ["product_list", "collection_list", "article_list"] as const;
export type ListSettingType = (typeof LIST_SETTING_TYPES)[number];
export const isListSettingType = (type: string): type is ListSettingType => (LIST_SETTING_TYPES as readonly string[]).includes(type);

/** `selected` is the array of ids. */
export const PRODUCT_LIST_SOURCES = PRODUCT_SOURCES.filter((s): s is Exclude<ProductSource, "selected"> => s !== "selected");
/** `all` in the store's order, `top` the main categories, `children` the ones directly in `parent`, at any level (F-95, F-124). */
export const COLLECTION_LIST_SOURCES = ["all", "top", "children"] as const;
export const ARTICLE_LIST_SOURCES = ["newest"] as const;

/** Records a source can skip, and the Nth category it can name (as a Drag & Drop list). */
export const MAX_SOURCE_OFFSET = 10;
export const MAX_CATEGORY_INDEX = 8;
/** How many records a source shows when it doesn't say. */
export const SOURCE_LIMIT: Record<ListSettingType, number> = { product_list: 8, collection_list: 8, article_list: 3 };

export type ProductListSource = {
  source: Exclude<ProductSource, "selected">;
  limit: number;
  offset?: number;
  sort?: ProductSort;
  /** `source: "category"`: one of the store's categories… */
  category?: string;
  /** …or, without one, its Nth category (1–8). */
  category_index?: number;
};
export type CollectionListSource = { source: (typeof COLLECTION_LIST_SOURCES)[number]; limit: number; offset?: number; parent?: string };
export type ArticleListSource = { source: (typeof ARTICLE_LIST_SOURCES)[number]; limit: number; offset?: number };
export type ListSource = ProductListSource | CollectionListSource | ArticleListSource;

const ENTITY_ID = /^[A-Za-z0-9_-]{1,64}$/;
const whole = (value: unknown, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : undefined;
const idOf = (value: unknown) => (typeof value === "string" && ENTITY_ID.test(value) ? value : undefined);

/** The cleaned source of a list setting, or undefined when `value` isn't one. `max`: the most records the setting holds. */
export function normalizeListSource(type: ListSettingType, value: unknown, max: number): ListSource | undefined {
  if (value == null || typeof value !== "object" || Array.isArray(value)) return undefined;
  const own = (key: string) => (Object.hasOwn(value, key) ? (value as Record<string, unknown>)[key] : undefined);
  const limit = whole(own("limit"), 1, max) ?? Math.min(SOURCE_LIMIT[type], max);
  const offset = whole(own("offset"), 0, MAX_SOURCE_OFFSET);
  const common = { limit, ...(offset && { offset }) };
  if (type === "product_list") {
    const source = PRODUCT_LIST_SOURCES.find((s) => s === own("source"));
    if (!source) return undefined;
    const sort = PRODUCT_SORTS.find((s) => s === own("sort") && s !== "default");
    const category = source === "category" ? idOf(own("category")) : undefined;
    const index = source === "category" && !category ? own("category_index") : undefined;
    return {
      source,
      ...common,
      ...(sort && { sort }),
      ...(category && { category }),
      ...(typeof index === "number" && Number.isInteger(index) && index >= 1 && index <= MAX_CATEGORY_INDEX && { category_index: index }),
    };
  }
  if (type === "collection_list") {
    const source = COLLECTION_LIST_SOURCES.find((s) => s === own("source"));
    if (!source) return undefined;
    const parent = source === "children" ? idOf(own("parent")) : undefined;
    return { source, ...common, ...(parent && { parent }) };
  }
  return own("source") === "newest" ? { source: "newest", ...common } : undefined;
}

export const isListSource = (value: unknown): value is ListSource => value != null && typeof value === "object" && !Array.isArray(value);

/** The Drag & Drop list with the same records. */
export function sourceListNode(type: ListSettingType, value: ListSource): ComponentNode {
  const { source, limit, offset } = value;
  const props: Record<string, unknown> = { limit, ...(offset && { offset }) };
  if (type === "product_list") {
    const { sort, category, category_index } = value as ProductListSource;
    Object.assign(props, { source, sort, categoryId: category, categoryIndex: category_index });
  }
  if (type === "collection_list") Object.assign(props, { level: source, parentCategoryId: (value as CollectionListSource).parent });
  return { id: "source", type: type === "product_list" ? "productList" : type === "collection_list" ? "categoryList" : "postList", props, children: [] };
}

/** One key per different product query, so two settings with the same source load once. */
export function productSourceKey(nodeId: string, value: ProductListSource): string {
  return [nodeId, "s", value.source, value.category ?? (value.category_index ? `#${value.category_index}` : ""), value.sort ?? "", value.limit + (value.offset ?? 0)].join("~");
}
