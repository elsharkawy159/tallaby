import type { z } from "zod";
import { invalidateProductInventory, type CacheInvalidation } from "@workspace/cache/invalidate";
import { and, asc, db, eq, inArray, isNull, products, productVariants, sql } from "@workspace/db";
import { decrementStock, restoreStock } from "@workspace/db/inventory";
import type { SQL } from "drizzle-orm";
import { apiProductScope, loadApiStore, requireScope, type StoreApiContext, type StoreApiOutcome } from "../context.server";
import { decodeCursor, encodeCursor, pageOf } from "../cursor.lib";
import { rowsOf } from "../days.server";
import { parseStoreApiInput } from "../errors.lib";
import { likePattern } from "../orders/order-sql.server";
import {
  INVENTORY_MAX_STOCK,
  listInventoryInputSchema,
  updateInventoryInputSchema,
  type InventoryLine,
  type ListInventoryInput,
  type listInventoryOutputSchema,
  type UpdateInventoryInput,
  type updateInventoryOutputSchema,
} from "./inventory.dto";
import { inventoryTracking, planInventory, type InventoryVariant } from "./inventory.lib";

/**
 * Stock of one store's products for the API and the assistants (ROADMAP.md
 * F-17b). The 0125 trigger writes the stock history from the context the stock
 * primitives set (reason, person, store).
 */

/** Same default as the store badge (0122), the low_stock bell (0125) and the Inventory page. */
const DEFAULT_LOW_STOCK_LEVEL = 5;
const NO_VARIANT = "00000000-0000-0000-0000-000000000000";

const ownProducts = (ctx: StoreApiContext, inStore: SQL) =>
  and(eq(products.sellerId, ctx.sellerId), isNull(products.deletedAt), isNull(products.purgedAt), inStore)!;

/** One row per product without variants, and per variant. `products` keeps its name: `inStore` is written on it. */
const linesFrom = (where: SQL) => sql`
  FROM ${products}
  LEFT JOIN ${productVariants} v ON v.product_id = ${products.id}
 WHERE ${where}`;

const counted = sql`(${products.trackStock} AND (v.id IS NULL OR v.stock IS NOT NULL))`;
const stockSql = sql`(CASE WHEN v.id IS NULL THEN trunc(coalesce(${products.quantity}, 0)) ELSE v.stock END)`;
const levelSql = sql`coalesce(${products.lowStockThreshold}, ${sql.raw(String(DEFAULT_LOW_STOCK_LEVEL))})`;
const isLowSql = sql`(${counted} AND ${stockSql} <= ${levelSql})`;
const variantKey = sql`coalesce(v.id, ${sql.raw(`'${NO_VARIANT}'`)}::uuid)`;

async function queryLines(locale: "ar" | "en", where: SQL, order: SQL, limit: number): Promise<InventoryLine[]> {
  const rows = rowsOf(
    await db.execute(sql`
      SELECT ${products.id} AS product_id, v.id AS variant_id, v.title AS variant_title,
             coalesce(nullif(btrim(v.sku), ''), ${products.sku}) AS sku,
             ${products.status}::text AS status, ${products.trackStock} AS track_stock,
             ${products.preorderEnabled} AS preorder, ${products.isBundle} AS bundle,
             (v.id IS NOT NULL AND v.stock IS NULL) AS variant_untracked,
             ${stockSql}::int AS stock, ${levelSql}::int AS level, ${isLowSql} AS is_low,
             (SELECT t.title FROM product_translations t WHERE t.product_id = ${products.id}
               ORDER BY (t.locale = ${locale}) DESC, t.created_at LIMIT 1) AS title
      ${linesFrom(where)}
      ORDER BY ${order}
      LIMIT ${limit}
    `),
  );
  return rows.map((r) => {
    const tracking = inventoryTracking(
      { trackStock: r.track_stock === true, preorderEnabled: r.preorder === true, isBundle: r.bundle === true },
      r.variant_untracked === true,
    );
    return {
      productId: String(r.product_id),
      variantId: r.variant_id == null ? null : String(r.variant_id),
      title: String(r.title ?? ""),
      variantTitle: r.variant_title == null ? null : String(r.variant_title),
      sku: r.sku == null ? null : String(r.sku),
      status: String(r.status) as InventoryLine["status"],
      tracking,
      stock: tracking === "tracked" ? Number(r.stock ?? 0) : null,
      lowStockLevel: Number(r.level),
      isLow: r.is_low === true,
    };
  });
}

/** Every stock line of the store, in a fixed order. Scope: store.read. */
export async function listInventory(ctx: StoreApiContext, input: ListInventoryInput): Promise<z.infer<typeof listInventoryOutputSchema>> {
  requireScope(ctx, "store.read");
  const v = parseStoreApiInput(listInventoryInputSchema, input);
  const after = decodeCursor("inventory", ["uuid", "uuid"], v.cursor);
  await loadApiStore(ctx);
  const { inStore } = await apiProductScope(ctx.storeId);
  const pattern = v.search ? likePattern(v.search) : null;
  const where = and(
    ownProducts(ctx, inStore),
    v.productId ? eq(products.id, v.productId) : undefined,
    v.lowStock ? isLowSql : undefined,
    pattern
      ? sql`(${products.sku} ILIKE ${pattern} OR v.sku ILIKE ${pattern} OR EXISTS (
          SELECT 1 FROM product_translations t WHERE t.product_id = ${products.id} AND t.title ILIKE ${pattern}))`
      : undefined,
    after ? sql`(${products.id}, ${variantKey}) > (${after[0]}::uuid, ${after[1]}::uuid)` : undefined,
  )!;
  const found = await queryLines(ctx.locale, where, sql`${products.id}, ${variantKey}`, v.limit + 1);
  const { page, nextCursor } = pageOf(found, v.limit, (row) => encodeCursor("inventory", [row.productId, row.variantId ?? NO_VARIANT]));
  return { data: page, nextCursor };
}

/** How many live items are low, and the lowest of them, for the overview. The caller checked the store. */
export async function loadLowStock(ctx: StoreApiContext, limit: number): Promise<{ count: number; items: InventoryLine[] }> {
  const { inStore } = await apiProductScope(ctx.storeId);
  const where = and(ownProducts(ctx, inStore), eq(products.status, "active"), isLowSql)!;
  const [items, total] = await Promise.all([
    queryLines(ctx.locale, where, sql`${stockSql}, ${products.id}, ${variantKey}`, limit),
    db.execute(sql`SELECT count(*)::int AS n ${linesFrom(where)}`),
  ]);
  return { count: Number(rowsOf(total)[0]?.n ?? 0), items };
}

/**
 * Sets or adjusts the stock of up to 100 items, all or none. Pre-order,
 * unlimited and bundle products are refused with their own code. Scope:
 * products.write.
 */
export async function updateInventory(
  ctx: StoreApiContext,
  input: UpdateInventoryInput,
): Promise<StoreApiOutcome<z.infer<typeof updateInventoryOutputSchema>>> {
  requireScope(ctx, "products.write");
  const v = parseStoreApiInput(updateInventoryInputSchema, input);
  await loadApiStore(ctx, { forWrite: true });
  const { inStore } = await apiProductScope(ctx.storeId);
  const productIds = [...new Set(v.lines.map((line) => line.productId.toLowerCase()))];
  const context = { reason: v.reason, actorId: ctx.userId, storeId: ctx.storeId };

  const { lines, results, rows } = await db.transaction(async (tx) => {
    // Products first, then variants, each by id: the order checkout takes them in. NO KEY, because the
    // stock history a checkout writes points at the product and must not wait for this.
    const productRows = await tx
      .select({
        id: products.id,
        sellerId: products.sellerId,
        storeId: products.storeId,
        categoryId: products.categoryId,
        brandId: products.brandId,
        quantity: products.quantity,
        trackStock: products.trackStock,
        preorderEnabled: products.preorderEnabled,
        isBundle: products.isBundle,
      })
      .from(products)
      .where(and(ownProducts(ctx, inStore), inArray(products.id, productIds)))
      .orderBy(asc(products.id))
      .for("no key update");
    const variantRows: InventoryVariant[] = productRows.length
      ? await tx
          .select({ id: productVariants.id, productId: productVariants.productId, stock: productVariants.stock })
          .from(productVariants)
          .where(inArray(productVariants.productId, productRows.map((p) => p.id)))
          .orderBy(asc(productVariants.id))
          .for("no key update")
      : [];

    const plan = planInventory(v.lines, productRows, variantRows, INVENTORY_MAX_STOCK);
    const moved = [...(await decrementStock(tx, plan.take, context)), ...(await restoreStock(tx, plan.add, context))];
    return { lines: plan.lines, results: moved, rows: new Map(productRows.map((p) => [p.id, p])) };
  });

  const productOfVariant = new Map(lines.flatMap((line) => (line.variantId ? [[line.variantId, line.productId] as const] : [])));
  const purges = results.flatMap((result) => {
    const snapshot = rows.get(result.kind === "product" ? result.id : (productOfVariant.get(result.id) ?? ""));
    return snapshot ? [{ snapshot, stockBoundaryCrossed: result.stockBoundaryCrossed }] : [];
  });
  const invalidation: CacheInvalidation | undefined = purges.length ? invalidateProductInventory(purges) : undefined;
  return { data: { changed: results.length, lines }, invalidation };
}
