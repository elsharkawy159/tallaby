/**
 * Product weight for shipping rules (ROADMAP.md F-150f, spec
 * docs/superpowers/specs/2026-12-16-shipping-rules-design.md §5.7).
 *
 * Weight lives in `products.dimensions` (`weight`, `weightUnit`); a variant's
 * `product_variants.weight_grams` overrides it. Every function first checks
 * that the store belongs to the seller (CLAUDE.md rule 5) and only touches
 * that store's products (`productInStore`, managed scope), never Trash and
 * never digital products, which have no weight.
 */
import { and, db, eq, inArray, isNull, products, sql, stores } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { storeRequiresWeight } from "../shipping/rules.lib";
import { listShippingRules } from "../stores/shipping-rules.server";
import { isSwitchOn } from "../stores/platform-switches.server";
import { productInStore } from "../stores/store-scope.server";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

export type ProductWeightOptions = { q?: Queryable };

/** Most product ids one "Set weight" call takes. */
export const MAX_SET_WEIGHT_PRODUCTS = 500;
/** Highest weight a product can have, as `product_variants.weight_grams` (0214). */
export const MAX_PRODUCT_WEIGHT_GRAMS = 1_000_000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * True when the product's own weight is a positive number (a JSON number, or
 * a numeric string as older imports wrote it). Read the same way as
 * `weightToGrams`: the unit doesn't matter, a positive weight is a weight.
 */
export const productHasWeight: SQL = sql`(CASE
  WHEN jsonb_typeof(${products.dimensions}) <> 'object' THEN false
  WHEN jsonb_typeof(${products.dimensions}->'weight') = 'number' THEN (${products.dimensions}->>'weight')::numeric > 0
  WHEN jsonb_typeof(${products.dimensions}->'weight') = 'string' AND btrim(${products.dimensions}->>'weight') ~ '^[0-9]+(\\.[0-9]+)?$'
    THEN btrim(${products.dimensions}->>'weight')::numeric > 0
  ELSE false
END)`;

/** A physical product with no weight of its own: what "No weight" lists and counts. */
export const productMissingWeight: SQL = sql`(COALESCE(${products.productType}, 'physical') <> 'digital' AND NOT ${productHasWeight})`;

async function ownStore(q: Queryable, sellerId: string, storeId: string): Promise<boolean> {
  if (!UUID_RE.test(sellerId) || !UUID_RE.test(storeId)) return false;
  const [row] = await q
    .select({ id: stores.id })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .limit(1);
  return Boolean(row);
}

async function storeProducts(q: Queryable, sellerId: string, storeId: string): Promise<SQL> {
  const catalogSplit = await isSwitchOn("stores_catalog_split", q);
  return and(
    eq(products.sellerId, sellerId),
    isNull(products.deletedAt),
    productInStore(storeId, { catalogSplit, scope: "managed" }),
  )!;
}

/** Physical products of this store, not in Trash, with no positive weight. 0 for a foreign store. */
export async function countProductsWithoutWeight(
  sellerId: string,
  storeId: string,
  { q = db }: ProductWeightOptions = {},
): Promise<number> {
  if (!(await ownStore(q, sellerId, storeId))) return 0;
  const [row] = await q
    .select({ n: sql<number>`count(*)::int` })
    .from(products)
    .where(and(await storeProducts(q, sellerId, storeId), productMissingWeight));
  return row?.n ?? 0;
}

/**
 * Sets the weight (grams) of the given products: `dimensions.weight` and
 * `weightUnit: "g"`, keeping every other `dimensions` key. Only this store's
 * physical products outside Trash change; other ids are ignored. At most 500
 * ids; `grams` is a whole number from 1 to 1,000,000. Returns the changed ids.
 */
export async function setProductsWeight(
  sellerId: string,
  storeId: string,
  productIds: string[],
  grams: number,
  { q = db }: ProductWeightOptions = {},
): Promise<{ updated: number; ids: string[] }> {
  if (!Number.isInteger(grams) || grams < 1 || grams > MAX_PRODUCT_WEIGHT_GRAMS) return { updated: 0, ids: [] };
  const ids = [...new Set((Array.isArray(productIds) ? productIds : []).filter((id) => typeof id === "string" && UUID_RE.test(id)))];
  if (ids.length === 0 || ids.length > MAX_SET_WEIGHT_PRODUCTS) return { updated: 0, ids: [] };
  if (!(await ownStore(q, sellerId, storeId))) return { updated: 0, ids: [] };

  const rows = await q
    .update(products)
    .set({
      dimensions: sql`(CASE WHEN jsonb_typeof(${products.dimensions}) = 'object' THEN ${products.dimensions} ELSE '{}'::jsonb END)
        || jsonb_build_object('weight', ${grams}::int, 'weightUnit', 'g')`,
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        inArray(products.id, ids),
        await storeProducts(q, sellerId, storeId),
        sql`COALESCE(${products.productType}, 'physical') <> 'digital'`,
      ),
    )
    .returning({ id: products.id });
  return { updated: rows.length, ids: rows.map((r) => r.id) };
}

/** True while the store has an enabled shipping rule that reads cart weight (then the product form asks for weight). */
export async function storeRequiresProductWeight(
  sellerId: string,
  storeId: string,
  { q = db }: ProductWeightOptions = {},
): Promise<boolean> {
  return storeRequiresWeight(await listShippingRules(sellerId, storeId, { q }));
}
