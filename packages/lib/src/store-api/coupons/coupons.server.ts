import type { z } from "zod";
import { invalidateSellerCoupons } from "@workspace/cache/invalidate";
import { and, coupons, couponUsage, db, desc, eq, ilike, inArray, or, orders, sql, stores } from "@workspace/db";
import { couponInStore } from "../../stores/store-scope.server";
import { apiProductScope, loadApiStore, requireScope, type StoreApiContext, type StoreApiOutcome } from "../context.server";
import { decodeCursor, encodeCursor, pageOf } from "../cursor.lib";
import { parseStoreApiInput, StoreApiError } from "../errors.lib";
import { likePattern } from "../orders/order-sql.server";
import {
  createCouponInputSchema,
  deleteCouponInputSchema,
  listCouponsInputSchema,
  setCouponActiveInputSchema,
  updateCouponInputSchema,
  type ApiCoupon,
  type CreateCouponInput,
  type deleteCouponOutputSchema,
  type ListCouponsInput,
  type listCouponsOutputSchema,
  type setCouponActiveOutputSchema,
  type UpdateCouponInput,
} from "./coupons.dto";
import { couponError, couponFormInput, toApiCoupon } from "./coupons.lib";
import { deleteCoupon as deleteSellerCoupon, saveCoupon, setCouponActive as setSellerCouponActive, toSellerCouponRow } from "./seller-coupons.server";

/**
 * Coupons of one store for the API and the assistants (ROADMAP.md F-17b), with
 * the dashboard's rules. A store sees its own coupons and the seller's "All
 * stores" ones. It changes its own; an "All stores" coupon only when it is the
 * seller's only store, because the change would reach the others.
 */

const visible = (ctx: StoreApiContext) => and(eq(coupons.sellerId, ctx.sellerId), couponInStore(ctx.storeId));

const changeable = (ctx: StoreApiContext) =>
  or(
    eq(coupons.storeId, ctx.storeId),
    sql`(${coupons.storeId} IS NULL AND NOT EXISTS (
      SELECT 1 FROM ${stores} other WHERE other.seller_id = ${ctx.sellerId} AND other.id <> ${ctx.storeId} AND other.deleted_at IS NULL))`,
  )!;

/** Why nothing was changed: the coupon isn't in this store, or it belongs to all of the seller's stores. */
async function notChangeable(ctx: StoreApiContext, couponId: string): Promise<StoreApiError> {
  const [row] = await db.select({ id: coupons.id }).from(coupons).where(and(eq(coupons.id, couponId), visible(ctx))).limit(1);
  if (!row) return couponError("not_found");
  return new StoreApiError("not_allowed", "This coupon works in all of the seller's stores, so it can only be changed in the Tallaby dashboard.", { reason: "all_stores" });
}

/** The store's coupons, newest first. Scope: store.read. */
export async function listCoupons(ctx: StoreApiContext, input: ListCouponsInput): Promise<z.infer<typeof listCouponsOutputSchema>> {
  requireScope(ctx, "store.read");
  const v = parseStoreApiInput(listCouponsInputSchema, input);
  const after = decodeCursor("coupons", ["timestamp", "uuid"], v.cursor);
  const store = await loadApiStore(ctx);

  const createdAt = sql`coalesce(${coupons.createdAt}, to_timestamp(0))`;
  const found = await db
    .select({ coupon: coupons, key: sql<string>`${sql`${createdAt}`}::text` })
    .from(coupons)
    .where(
      and(
        visible(ctx),
        v.isActive === undefined ? undefined : eq(sql`coalesce(${coupons.isActive}, false)`, v.isActive),
        v.search ? or(ilike(coupons.code, likePattern(v.search)), ilike(coupons.name, likePattern(v.search))) : undefined,
        after ? sql`(${createdAt}, ${coupons.id}) < (${after[0]}::timestamptz, ${after[1]}::uuid)` : undefined,
      ),
    )
    .orderBy(desc(createdAt), desc(coupons.id))
    .limit(v.limit + 1);
  const { page, nextCursor } = pageOf(found, v.limit, (row) => encodeCursor("coupons", [row.key, row.coupon.id]));

  // Only this store's orders: an "All stores" coupon also discounts other stores' ones.
  const given = page.length
    ? await db
        .select({ couponId: couponUsage.couponId, total: sql<string>`coalesce(sum(${couponUsage.discountAmount}), 0)` })
        .from(couponUsage)
        .innerJoin(orders, eq(orders.id, couponUsage.orderId))
        .where(and(inArray(couponUsage.couponId, page.map((row) => row.coupon.id)), eq(orders.storeId, ctx.storeId), eq(orders.isTest, false)))
        .groupBy(couponUsage.couponId)
    : [];
  const givenBy = new Map(given.map((row) => [row.couponId, row.total]));
  return { data: page.map(({ coupon }) => toApiCoupon(toSellerCouponRow(coupon, 0), store.currency, givenBy.get(coupon.id) ?? 0)), nextCursor };
}

const number = (value: string | null) => (value === null ? null : Number(value));

/** Makes a coupon for this store, turned on. Scope: products.write. */
export async function createCoupon(ctx: StoreApiContext, input: CreateCouponInput): Promise<StoreApiOutcome<ApiCoupon>> {
  requireScope(ctx, "products.write");
  const v = parseStoreApiInput(createCouponInputSchema, input);
  const store = await loadApiStore(ctx, { forWrite: true });
  const { inStore } = await apiProductScope(ctx.storeId);
  const saved = await saveCoupon({
    sellerId: ctx.sellerId,
    storeId: ctx.storeId,
    input: {
      ...v,
      discountValue: Number(v.discountValue),
      minimumPurchase: number(v.minimumPurchase),
      maximumDiscount: number(v.maximumDiscount),
      startsAt: v.startsAt ?? new Date().toISOString(),
      channels: ["storefront"],
    },
    loadStore: async () => ({ storeId: ctx.storeId, inStore }),
  });
  if (!saved.success) throw couponError(saved.error);
  return { data: toApiCoupon(saved.data, store.currency, 0), invalidation: invalidateSellerCoupons(ctx.sellerId) };
}

/** Changes only the fields sent. Scope: products.write. */
export async function updateCoupon(ctx: StoreApiContext, input: UpdateCouponInput): Promise<StoreApiOutcome<ApiCoupon>> {
  requireScope(ctx, "products.write");
  const { couponId, isActive, discountValue, minimumPurchase, maximumDiscount, ...rest } = parseStoreApiInput(updateCouponInputSchema, input);
  const store = await loadApiStore(ctx, { forWrite: true });
  const { inStore } = await apiProductScope(ctx.storeId);

  const changes = Object.fromEntries(
    Object.entries({
      ...rest,
      discountValue: discountValue === undefined ? undefined : Number(discountValue),
      minimumPurchase: minimumPurchase === undefined ? undefined : number(minimumPurchase),
      maximumDiscount: maximumDiscount === undefined ? undefined : number(maximumDiscount),
    }).filter(([, value]) => value !== undefined),
  );

  const row = await db.transaction(async (tx) => {
    // Locked, so two changes at once can't undo each other's fields.
    const [current] = await tx
      .select()
      .from(coupons)
      .where(and(eq(coupons.id, couponId), eq(coupons.sellerId, ctx.sellerId), changeable(ctx)))
      .for("update");
    if (!current) return null;
    let result = toSellerCouponRow(current, 0);
    if (Object.keys(changes).length > 0) {
      const next = { ...couponFormInput(result), ...changes };
      const saved = await saveCoupon({
        sellerId: ctx.sellerId,
        // A coupon limited to products belongs to one store; any other keeps the stores it had.
        storeId: next.productIds?.length ? ctx.storeId : result.storeId,
        input: next,
        couponId,
        loadStore: async () => ({ storeId: ctx.storeId, inStore }),
        where: changeable(ctx),
        q: tx,
      });
      if (!saved.success) throw couponError(saved.error);
      result = saved.data;
    }
    if (isActive !== undefined && isActive !== result.isActive) {
      await setSellerCouponActive({ sellerId: ctx.sellerId, couponId, isActive, where: changeable(ctx), q: tx });
      result = { ...result, isActive };
    }
    return result;
  });
  if (!row) throw await notChangeable(ctx, couponId);
  return { data: toApiCoupon(row, store.currency, null), invalidation: invalidateSellerCoupons(ctx.sellerId) };
}

/** Turns a coupon on or off. Scope: products.write. */
export async function setCouponActive(
  ctx: StoreApiContext,
  input: z.input<typeof setCouponActiveInputSchema>,
): Promise<StoreApiOutcome<z.infer<typeof setCouponActiveOutputSchema>>> {
  requireScope(ctx, "products.write");
  const { couponId, isActive } = parseStoreApiInput(setCouponActiveInputSchema, input);
  await loadApiStore(ctx, { forWrite: true });
  if (!(await setSellerCouponActive({ sellerId: ctx.sellerId, couponId, isActive, where: changeable(ctx) }))) throw await notChangeable(ctx, couponId);
  return { data: { couponId, isActive }, invalidation: invalidateSellerCoupons(ctx.sellerId) };
}

/** Deletes a coupon no order used; turns off one that was used. Scope: products.write. */
export async function deleteCoupon(
  ctx: StoreApiContext,
  input: z.input<typeof deleteCouponInputSchema>,
): Promise<StoreApiOutcome<z.infer<typeof deleteCouponOutputSchema>>> {
  requireScope(ctx, "products.write");
  const { couponId } = parseStoreApiInput(deleteCouponInputSchema, input);
  await loadApiStore(ctx, { forWrite: true });
  const outcome = await deleteSellerCoupon({ sellerId: ctx.sellerId, couponId, where: changeable(ctx) });
  if (outcome === "not_found") throw await notChangeable(ctx, couponId);
  return { data: { couponId, result: outcome === "archived" ? "turned_off" : "deleted" }, invalidation: invalidateSellerCoupons(ctx.sellerId) };
}
