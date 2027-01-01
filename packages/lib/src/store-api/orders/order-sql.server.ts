import { db, eq, ilike, inArray, or, orderItems, orders, shipments, sql, userAddresses, users } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import type { SellerOrderStage } from "./order-flow.lib";

/**
 * The orders list's SQL pieces, shared by the dashboard's /orders and the API
 * (ROADMAP.md F-43g, F-17b). They repeat in SQL what order-flow.lib.ts and the
 * row builders decide in code; the dashboard's orders-list.integration.test.ts
 * holds the two equal, so change them together.
 */

/** Escapes %, _ and backslash so search text is matched literally by ILIKE. */
export const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Only orders with at least one line of this seller. */
export const ownOrders = (sellerId: string) =>
  inArray(orders.id, db.select({ id: orderItems.orderId }).from(orderItems).where(eq(orderItems.sellerId, sellerId)));

/**
 * resolveSellerOrderStage() as SQL. An order has at most one shipment
 * (shipments_order_id_unique), and the seller doesn't change the stage.
 */
const stageCase = sql`CASE
  WHEN ${orders.status} = 'cancelled' THEN 'cancelled'
  WHEN ${orders.status} IN ('refund_requested', 'refunded') THEN 'refund'
  ELSE COALESCE(
    (SELECT CASE sh.status
              WHEN 'pending' THEN 'to_ship'
              WHEN 'assigned' THEN 'to_ship'
              WHEN 'out_for_delivery' THEN 'out_for_delivery'
              WHEN 'failed' THEN 'failed'
              WHEN 'delivered' THEN 'delivered'
              WHEN 'returned' THEN 'returned'
              WHEN 'cancelled' THEN 'cancelled'
            END
       FROM ${shipments} sh WHERE sh.order_id = ${orders.id}),
    CASE WHEN ${orders.depositStatus} IN ('awaiting', 'reported')
              AND COALESCE(${orders.status}::text, 'pending') IN ('pending', 'confirmed') THEN 'awaiting_deposit'
    ELSE CASE COALESCE(${orders.status}::text, 'pending')
      WHEN 'delivered' THEN 'delivered'
      WHEN 'returned' THEN 'returned'
      WHEN 'out_for_delivery' THEN CASE WHEN ${orders.isDigitalOnly} THEN 'new' ELSE 'out_for_delivery' END
      WHEN 'payment_processing' THEN 'awaiting_payment'
      WHEN 'pending' THEN CASE WHEN ${orders.paymentStatus} IN ('paid', 'collected') AND ${orders.isDigitalOnly} IS NOT TRUE THEN 'to_ship' ELSE 'new' END
      ELSE CASE WHEN ${orders.isDigitalOnly} THEN 'new' ELSE 'to_ship' END
    END END
  )
END`;
// Nested on purpose: in a one-table select, drizzle strips the table name from a
// field's top-level columns, and a bare "id" would mean the shipment's id in there.
export const orderStageSql = sql<SellerOrderStage>`${stageCase}`;

export const stagesCondition = (stages: readonly SellerOrderStage[]): SQL =>
  sql`${orderStageSql} IN (${sql.join(
    stages.map((stage) => sql`${stage}`),
    sql`, `,
  )})`;

const WS = sql.raw(String.raw`E' \t\n\r\f\u000B '`);
const trimmed = (column: SQL | typeof userAddresses.phone) => sql`NULLIF(btrim(${column}, ${WS}), '')`;

/** resolveCustomerName(): the shipping address, then the user's name, then a real email. */
const customerNameSql = sql`COALESCE(
  (SELECT ${trimmed(sql`a.full_name`)} FROM ${userAddresses} a WHERE a.id = ${orders.shippingAddressId}),
  (SELECT COALESCE(
            ${trimmed(sql`u.full_name`)},
            CASE WHEN u.email LIKE '%@temp.local%' THEN NULL ELSE ${trimmed(sql`u.email`)} END
          )
     FROM ${users} u WHERE u.id = ${orders.userId}),
  ''
)`;

/** resolveCustomerPhone(), digits only. */
const customerPhoneDigitsSql = sql`regexp_replace(COALESCE(
  (SELECT ${trimmed(sql`a.phone`)} FROM ${userAddresses} a WHERE a.id = ${orders.shippingAddressId}),
  (SELECT ${trimmed(sql`u.phone`)} FROM ${users} u WHERE u.id = ${orders.userId}),
  ''
), '[^0-9]', '', 'g')`;

/** matchesQuery(): order number, customer name or phone (digits only, from 3). */
export function orderSearchCondition(text: string): SQL | undefined {
  const q = text.trim();
  if (!q) return undefined;
  const digits = q.replace(/\D/g, "");
  return or(
    ilike(orders.orderNumber, likePattern(q.replace(/^#/, ""))),
    sql`${customerNameSql} ILIKE ${likePattern(q)}`,
    digits.length >= 3 ? sql`${customerPhoneDigitsSql} LIKE ${likePattern(digits)}` : undefined,
  );
}
