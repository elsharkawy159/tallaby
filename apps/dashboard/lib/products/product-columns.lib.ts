import type { products } from "@workspace/db";

type ProductRow = typeof products.$inferInsert;

/**
 * The `products` columns a seller's save may set. Server actions get whatever
 * the client sends, so createProduct and updateProduct keep only these.
 * Everything else is Admin's (platform choice, most selling, sponsored), counted
 * by the server (ratings, reviews), decided by it (status, owner, store, Trash),
 * or saved by its own checked action (pre-order, bundle, digital, customer
 * requirements, low-stock badge, minimum order).
 */
const SAVE_COLUMNS = [
  "categoryId",
  "brandId",
  "sellerCategoryId",
  "sellerBrandId",
  "sku",
  "quantity",
  "maxOrderQuantity",
  "images",
  "price",
  "condition",
  "conditionDescription",
  "fulfillmentType",
  "handlingTime",
  "isFeatured",
  "isTrending",
  "isSeasonal",
  "freeDelivery",
  "taxClass",
  "dimensions",
] as const satisfies readonly (keyof ProductRow)[];

/** "Add products from a file" also says whether stock is counted and that AI wrote the copy. */
const CREATE_COLUMNS = [...SAVE_COLUMNS, "trackStock", "aiSource", "aiAssistedAt"] as const satisfies readonly (keyof ProductRow)[];

function pick<K extends keyof ProductRow>(data: object, columns: readonly K[]): Partial<Pick<ProductRow, K>> {
  const source = data as Record<string, unknown>;
  return Object.fromEntries(columns.filter((key) => Object.hasOwn(source, key)).map((key) => [key, source[key]])) as Partial<Pick<ProductRow, K>>;
}

export const productCreateColumns = (data: object) => pick(data, CREATE_COLUMNS);
export const productUpdateColumns = (data: object) => pick(data, SAVE_COLUMNS);
