/** Which coupons a store can offer in a downsell or an email. The checkout checks the coupon again, with the cart. */
import { and, asc, coupons, db, eq, gt, inArray, isNull, lte, or, sql } from "@workspace/db";
import { couponInStore } from "../stores/store-scope.server";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

/** A coupon that can still be used at `at` (now, unless given). */
export const couponUsableAt = (at?: Date) => {
  const time = at ? sql`${at.toISOString()}::timestamptz` : sql`now()`;
  return and(
    eq(coupons.isActive, true),
    lte(coupons.startsAt, time),
    gt(coupons.expiresAt, time),
    or(isNull(coupons.usageLimit), sql`coalesce(${coupons.usageCount}, 0) < ${coupons.usageLimit}`),
  );
};

export type UsableCoupon = { id: string; code: string; name: string };

/** The seller's coupons that work in this store: all of them (up to 200), or only `ids`. */
export async function listUsableStoreCoupons(
  scope: { sellerId: string; storeId: string },
  options: { ids?: readonly string[]; at?: Date } = {},
  q: Queryable = db,
): Promise<UsableCoupon[]> {
  if (options.ids?.length === 0) return [];
  return q
    .select({ id: coupons.id, code: coupons.code, name: coupons.name })
    .from(coupons)
    .where(
      and(
        eq(coupons.sellerId, scope.sellerId),
        couponInStore(scope.storeId),
        couponUsableAt(options.at),
        options.ids ? inArray(coupons.id, [...options.ids]) : undefined,
      ),
    )
    .orderBy(asc(coupons.code))
    .limit(200);
}
