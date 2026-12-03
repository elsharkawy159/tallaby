import { createHash } from "node:crypto";
import type { z } from "zod";
import { invalidateProduct, mergeInvalidations } from "@workspace/cache/invalidate";
import { and, db, desc, eq, inArray, isNull, or, products, productVariants, sellerProductCategories, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { planBulkEdit, priceDisplay, stableStringify, type BulkChange, type PlannedEdit } from "../../products/bulk-edit.lib";
import { bulkRowSnapshot, loadBulkRows, type LoadedBulkRow } from "../../products/bulk-edit.server";
import { loadStorePriceRounding } from "../../products/price-rounding.server";
import { taxonomyInStore } from "../../stores/store-scope.server";
import { apiProductScope, loadApiStore, requireScope, type StoreApiContext, type StoreApiOutcome } from "../context.server";
import { parseStoreApiInput, StoreApiError } from "../errors.lib";
import { money, moneyOrNull } from "../format.lib";
import {
  applyPriceChangeInputSchema,
  previewPriceChangeInputSchema,
  PRICE_CHANGE_MAX_PRODUCTS,
  type ApplyPriceChangeInput,
  type applyPriceChangeOutputSchema,
  type PreviewPriceChangeInput,
  type previewPriceChangeOutputSchema,
} from "./prices.dto";

/**
 * Bulk price changes for the API and the assistants (ROADMAP.md F-17b), planned
 * by the dashboard's bulk edit (bulk-edit.lib.ts), so prices, crossed-out
 * prices, variants and the store's rounding rule come out the same.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;
type Change = z.output<typeof applyPriceChangeInputSchema>;
type ChangePlan = Extract<PlannedEdit, { outcome: "change" }>;

/** Rows per `UPDATE … FROM (VALUES …)`. */
const UPDATE_CHUNK = 500;
const SKIPPED_LISTED = 100;

/** The products the change names, newest first, all of this store and not in Trash. */
async function targetIds(q: Queryable, ctx: StoreApiContext, v: Change, scope: { catalogSplit: boolean; inStore: SQL }): Promise<string[]> {
  if (v.productIds) return [...new Set(v.productIds.map((id) => id.toLowerCase()))];

  let category: SQL | undefined;
  if (v.storeCategoryId) {
    const [own] = await q
      .select({ id: sellerProductCategories.id })
      .from(sellerProductCategories)
      .where(
        and(
          eq(sellerProductCategories.id, v.storeCategoryId),
          taxonomyInStore(sellerProductCategories, { sellerId: ctx.sellerId, storeId: ctx.storeId, catalogSplit: scope.catalogSplit }),
        ),
      )
      .limit(1);
    if (!own) throw new StoreApiError("not_found", "Store category not found.");
    // A main category covers its sub-categories (0171).
    category = or(
      eq(products.sellerCategoryId, own.id),
      inArray(products.sellerCategoryId, q.select({ id: sellerProductCategories.id }).from(sellerProductCategories).where(eq(sellerProductCategories.parentId, own.id))),
    );
  }
  const rows = await q
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.sellerId, ctx.sellerId), isNull(products.deletedAt), scope.inStore, category))
    .orderBy(desc(products.createdAt), desc(products.id))
    .limit(PRICE_CHANGE_MAX_PRODUCTS + 1);
  if (rows.length > PRICE_CHANGE_MAX_PRODUCTS) {
    throw new StoreApiError("validation_failed", `That is more than ${PRICE_CHANGE_MAX_PRODUCTS} products. Change one category, or some products, at a time.`, { reason: "too_many" });
  }
  return rows.map((row) => row.id);
}

/** Reads the products (locked when they are about to change) and plans the new prices. */
async function plan(q: Queryable, ctx: StoreApiContext, v: Change, lock: boolean) {
  const scope = await apiProductScope(ctx.storeId, q);
  const rounding = await loadStorePriceRounding(ctx.sellerId, ctx.storeId, q);
  const ids = await targetIds(q, ctx, v, scope);
  const rows = await loadBulkRows(q, ctx.sellerId, scope.inStore, ids, lock, ctx.locale);
  const change: BulkChange = { kind: "price", mode: v.mode, direction: v.direction, value: Number(v.value), roundWhole: v.roundWhole };
  // `canPublish` only matters for status changes.
  const plans = planBulkEdit(rows, change, { canPublish: false, rounding });

  const changes: { row: LoadedBulkRow; plan: ChangePlan }[] = [];
  const skipped: z.infer<typeof applyPriceChangeOutputSchema>["skipped"] = [];
  let unchanged = 0;
  plans.forEach((edit, i) => {
    const row = rows[i]!;
    if (edit.outcome === "change") changes.push({ row, plan: edit });
    else if (edit.outcome === "skip") skipped.push({ productId: row.id, title: row.title, reason: edit.reason });
    else unchanged += 1;
  });
  const found = new Set(rows.map((row) => row.id));
  for (const id of ids) if (!found.has(id)) skipped.push({ productId: id, title: "", reason: "notFound" });

  // What would be written, whatever order the rows came in.
  const written = changes.map(({ row, plan: edit }) => [row.id, stableStringify(edit.before), stableStringify(edit.after)]).sort((a, b) => (a[0]! < b[0]! ? -1 : 1));
  return {
    inStore: scope.inStore,
    changes,
    counts: { matched: rows.length, changed: changes.length, unchanged, skipped: skipped.slice(0, SKIPPED_LISTED), skippedCount: skipped.length },
    hash: createHash("sha256").update(JSON.stringify(written)).digest("hex"),
  };
}

const variantsOf = (edit: ChangePlan) =>
  (edit.after.variants ?? []).filter((variant) => {
    const before = edit.before.variants?.find((old) => old.id === variant.id);
    return stableStringify(before?.price ?? null) !== stableStringify(variant.price ?? null);
  });

const shown = (price: unknown) => {
  const { final, list } = priceDisplay(price);
  return { price: money(final), compareAtPrice: moneyOrNull(list) };
};

/** What a price change would do; writes nothing. Scope: products.write. */
export async function previewPriceChange(ctx: StoreApiContext, input: PreviewPriceChangeInput): Promise<z.infer<typeof previewPriceChangeOutputSchema>> {
  requireScope(ctx, "products.write");
  const { sampleSize, ...v } = parseStoreApiInput(previewPriceChangeInputSchema, input);
  const store = await loadApiStore(ctx);
  const { changes, counts, hash } = await plan(db, ctx, v, false);
  return {
    ...counts,
    currency: store.currency,
    sample: changes.slice(0, sampleSize).map(({ row, plan: edit }) => ({
      productId: row.id,
      title: row.title,
      before: shown(edit.before.price),
      after: shown(edit.after.price),
      variantsChanged: variantsOf(edit).length,
    })),
    previewHash: hash,
  };
}

/** `UPDATE … FROM (VALUES (id, price) …)`: a few statements however many products. The product rows are locked. */
async function writePrices(tx: Tx, ctx: StoreApiContext, inStore: SQL, changes: readonly { row: LoadedBulkRow; plan: ChangePlan }[]): Promise<number> {
  const own = and(eq(products.sellerId, ctx.sellerId), isNull(products.deletedAt), inStore);
  const chunks = <T,>(list: T[]) => Array.from({ length: Math.ceil(list.length / UPDATE_CHUNK) }, (_, i) => list.slice(i * UPDATE_CHUNK, (i + 1) * UPDATE_CHUNK));
  const values = (list: { id: string; price: unknown }[]) =>
    sql.join(list.map(({ id, price }) => sql`(${id}::uuid, ${JSON.stringify(price)}::jsonb)`), sql`, `);

  for (const chunk of chunks(changes.map(({ row, plan: edit }) => ({ id: row.id, price: edit.after.price })))) {
    await tx.execute(sql`
      UPDATE ${products} SET price = new.price, updated_at = now()
      FROM (VALUES ${values(chunk)}) AS new(id, price)
      WHERE ${products.id} = new.id AND ${own}`);
  }
  const variants = changes.flatMap(({ plan: edit }) => variantsOf(edit).map((variant) => ({ id: variant.id, price: variant.price })));
  for (const chunk of chunks(variants)) {
    await tx.execute(sql`
      UPDATE ${productVariants} SET price = new.price, updated_at = now()
      FROM (VALUES ${values(chunk)}) AS new(id, price)
      WHERE ${productVariants.id} = new.id
        AND ${productVariants.productId} IN (SELECT ${products.id} FROM ${products} WHERE ${own})`);
  }
  return variants.length;
}

/**
 * Saves a price change in one transaction, from rows locked in it. With
 * `previewHash` it saves exactly the preview or nothing. Scope: products.write.
 */
export async function applyPriceChange(
  ctx: StoreApiContext,
  input: ApplyPriceChangeInput,
): Promise<StoreApiOutcome<z.infer<typeof applyPriceChangeOutputSchema>>> {
  requireScope(ctx, "products.write");
  const v = parseStoreApiInput(applyPriceChangeInputSchema, input);
  await loadApiStore(ctx, { forWrite: true });
  const { changes, counts, variantsChanged } = await db.transaction(async (tx) => {
    const planned = await plan(tx, ctx, v, true);
    if (v.previewHash && v.previewHash !== planned.hash) {
      throw new StoreApiError("conflict", "The products or their prices changed since the preview, so nothing was saved. Preview the change again.", { reason: "preview_changed" });
    }
    return { ...planned, variantsChanged: await writePrices(tx, ctx, planned.inStore, planned.changes) };
  });
  return {
    data: { ...counts, variantsChanged },
    invalidation: changes.length
      ? mergeInvalidations(...changes.map(({ row, plan: edit }) => invalidateProduct(bulkRowSnapshot(row, edit.before), bulkRowSnapshot(row, edit.after))))
      : undefined,
  };
}
