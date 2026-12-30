import { and, db, eq, orders, sellers, sql, storeAffiliateClicks, storeAffiliateOrders, storeAffiliates, userAddresses, users } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { effectivePlanId } from "../billing/billing.lib";
import { hasFeature } from "../plans";
import { type AffiliateVisit, isVisitInTime, phoneKey } from "./store-affiliates.lib";

/** The storefront side of affiliates (0237, ROADMAP.md F-199): counting a visit and linking an order. */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** An active affiliate of this store, while its seller's plan has affiliates. */
async function activeAffiliate(q: typeof db | Tx, storeId: string, code: string) {
  const [row] = await q
    .select({
      id: storeAffiliates.id,
      email: storeAffiliates.email,
      phone: storeAffiliates.phone,
      commissionType: storeAffiliates.commissionType,
      commissionValue: storeAffiliates.commissionValue,
      currency: storeAffiliates.currency,
      cookieDays: storeAffiliates.cookieDays,
      plan: sellers.plan,
      planExpiresAt: sellers.planExpiresAt,
      planGraceUntil: sellers.planGraceUntil,
    })
    .from(storeAffiliates)
    .innerJoin(sellers, eq(sellers.id, storeAffiliates.sellerId))
    .where(and(eq(storeAffiliates.storeId, storeId), eq(storeAffiliates.code, code), eq(storeAffiliates.status, "active")))
    .limit(1);
  return row && hasFeature(effectivePlanId(row), "affiliates") ? row : null;
}

/** How long the shopper's browser remembers this link, or null when it is nobody's. `count` false: the same visit again. */
export async function openAffiliateLink(input: { storeId: string; code: string; count: boolean }): Promise<{ cookieDays: number } | null> {
  const affiliate = await activeAffiliate(db, input.storeId, input.code);
  if (!affiliate) return null;
  if (input.count) {
    await db
      .insert(storeAffiliateClicks)
      .values({ affiliateId: affiliate.id, day: sql`(now() AT TIME ZONE 'Africa/Cairo')::date` as unknown as string, clicks: 1 })
      .onConflictDoUpdate({ target: [storeAffiliateClicks.affiliateId, storeAffiliateClicks.day], set: { clicks: sql`${storeAffiliateClicks.clicks} + 1` } });
  }
  return { cookieDays: affiliate.cookieDays };
}

type PlacedOrder = Pick<typeof orders.$inferSelect, "id" | "storeId" | "userId" | "shippingAddressId" | "currency">;

/** An affiliate earns nothing on what they buy themselves. */
async function isOwnOrder(tx: Tx, order: PlacedOrder, affiliate: { email: string; phone: string | null }): Promise<boolean> {
  const [buyer] = await tx
    .select({ email: users.email, phone: users.phone, addressPhone: userAddresses.phone })
    .from(users)
    .leftJoin(userAddresses, order.shippingAddressId ? eq(userAddresses.id, order.shippingAddressId) : sql`false`)
    .where(eq(users.id, order.userId))
    .limit(1);
  if (buyer?.email?.trim().toLowerCase() === affiliate.email) return true;
  const phone = phoneKey(affiliate.phone);
  return phone !== null && [buyer?.phone, buyer?.addressPhone].some((p) => phoneKey(p) === phone);
}

/**
 * Links a new store order to the affiliate whose link the shopper last opened, inside the order's
 * transaction. It runs in a savepoint and never throws: whatever goes wrong here, the order is placed.
 */
export async function linkOrderToAffiliate(tx: Tx, order: PlacedOrder, visit: AffiliateVisit, now: number = Date.now()): Promise<void> {
  const { storeId } = order;
  if (!storeId) return;
  try {
    await tx.transaction(async (sp) => {
      const affiliate = await activeAffiliate(sp, storeId, visit.code);
      if (!affiliate || !isVisitInTime(visit, affiliate.cookieDays, now)) return;
      // A fixed amount typed in another currency than this order's means nothing here.
      if (affiliate.commissionType === "fixed" && affiliate.currency !== order.currency) return;
      if (await isOwnOrder(sp, order, affiliate)) return;
      await sp
        .insert(storeAffiliateOrders)
        .values({ orderId: order.id, affiliateId: affiliate.id, commissionType: affiliate.commissionType, commissionValue: affiliate.commissionValue })
        .onConflictDoNothing();
    });
  } catch (error) {
    logServerError("affiliates", "order not linked", { orderId: order.id }, error);
  }
}
