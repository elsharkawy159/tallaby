import { sql } from "@workspace/db";

/**
 * What an order gives its affiliate, read from the order itself (0237): nothing is stored that an
 * edit, a return or a refund would have to correct. Queries name the tables `o` (orders) and
 * `ao` (store_affiliate_orders).
 */

/** A digital-only order is never "delivered": it is done when it is paid. */
export const orderStateSql = sql`CASE
  WHEN o.status IN ('cancelled', 'returned', 'refunded') OR o.payment_status = 'refunded' THEN 'cancelled'
  WHEN o.status = 'delivered' OR (o.is_digital_only AND o.payment_status IN ('paid', 'collected')) THEN 'earned'
  ELSE 'pending' END`;

/** What the products cost after discounts, without delivery. */
const productsTotalSql = sql`greatest(o.subtotal - coalesce((
  SELECT sum((line->>'amount')::numeric)
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(o.discounts) = 'array' THEN o.discounts ELSE '[]'::jsonb END) line
   WHERE line->>'type' NOT IN ('free_shipping_coupon', 'threshold_free_shipping', 'seller_free_shipping')), 0), 0)`;

/** In piastres; never more than the products cost. */
export const commissionPiastresSql = sql`round(least(
  ${productsTotalSql},
  CASE ao.commission_type WHEN 'percent' THEN round(${productsTotalSql} * ao.commission_value / 100, 2) ELSE ao.commission_value END) * 100)::bigint`;
