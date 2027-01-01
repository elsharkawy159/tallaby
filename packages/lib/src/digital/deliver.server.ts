import { and, db, digitalOrders, eq, notInArray, orderItems, orders, sql } from "@workspace/db";
import { scheduleAffiliateCommissionRelease } from "@workspace/db/affiliates";
import { creditSellerOnDelivery } from "@workspace/db/wallet";
import { sendDeliveredMetaPurchase } from "../integrations/meta-tracking.server";
import { releaseTallabyPayOrderOnDelivery } from "../tallaby-pay/release.server";
import { USABLE_DIGITAL_STATUSES } from "./access.lib";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const CLOSED_LINES = ["cancelled", "returned", "refunded"] as const;
const OPEN_ORDER: readonly string[] = ["pending", "payment_processing", "confirmed"];

/**
 * A paid order with only digital products is delivered once every line has its
 * link (ROADMAP.md F-108f; owner, 2027-01-01): the seller has nothing to ship.
 * While a line still waits (no license key left, manual delivery) the paid
 * order is `confirmed`. Mixed, unpaid, refunded, closed and test orders are
 * left alone. The order row is locked, so a cancel or refund committing
 * meanwhile is waited for and then seen.
 *
 * Returns whether this call delivered it; then call `afterDigitalOrderDelivered`
 * once the transaction is committed. The customer gets the link's email, never
 * a "delivered" message.
 */
export async function markDigitalOrderDelivered(tx: Tx, orderId: string): Promise<boolean> {
  const [order] = await tx
    .select({
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      isDigitalOnly: orders.isDigitalOnly,
      isTest: orders.isTest,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .for("update");
  if (!order?.isDigitalOnly || order.isTest) return false;
  if (order.paymentStatus !== "paid" && order.paymentStatus !== "collected") return false;
  const status = order.status ?? "pending";
  if (!OPEN_ORDER.includes(status)) return false;

  const openLines = and(eq(orderItems.orderId, orderId), notInArray(orderItems.status, [...CLOSED_LINES]));
  const lines = await tx
    .select({
      ready: sql<boolean>`exists (
        select 1 from ${digitalOrders} d
         where d.order_item_id = order_items.id
           and d.fulfillment_status in (${sql.join(USABLE_DIGITAL_STATUSES.map((s) => sql`${s}`), sql`, `)}))`,
    })
    .from(orderItems)
    .where(openLines);

  const now = new Date().toISOString();
  if (lines.length === 0 || lines.some((line) => !line.ready)) {
    if (status !== "confirmed") await tx.update(orders).set({ status: "confirmed", updatedAt: now }).where(eq(orders.id, orderId));
    return false;
  }

  await tx.update(orders).set({ status: "delivered", deliveredAt: now, updatedAt: now }).where(eq(orders.id, orderId));
  await tx.update(orderItems).set({ status: "delivered", deliveredAt: now, updatedAt: now }).where(openLines);
  await creditSellerOnDelivery(tx, orderId);
  await scheduleAffiliateCommissionRelease(tx, orderId);
  return true;
}

/** After the commit: the Tallaby Pay sale's money, and the store's Meta Purchase. Neither throws; the hourly cron retries the money. */
export async function afterDigitalOrderDelivered(orderId: string): Promise<void> {
  await releaseTallabyPayOrderOnDelivery(orderId);
  await sendDeliveredMetaPurchase(orderId);
}

/**
 * The same in its own transaction, for a link that is already saved. Never
 * throws: a failure is logged and must not take the link from the customer.
 */
export async function deliverDigitalOrderIfReady(orderId: string): Promise<void> {
  try {
    if (await db.transaction((tx) => markDigitalOrderDelivered(tx, orderId))) await afterDigitalOrderDelivered(orderId);
  } catch (error) {
    console.error("[digital] order not marked delivered", { orderId, error: (error as Error)?.name });
  }
}
