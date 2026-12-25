import { sql } from 'drizzle-orm'

/**
 * Which orders count as sales on Home, Analytics and Stores in Admin (owner, 2026-12-25): not a
 * test, not cancelled, refunded or returned, and an online order
 * (`payment_processing`) only once it is paid. A missing payment status is not
 * paid, so `IS NOT DISTINCT FROM` keeps the answer true or false.
 *
 * `o` is the orders table. "Order outcomes" is the one place that shows every order.
 */
export const COUNTED_ORDER = sql`(NOT o.is_test AND o.status NOT IN ('cancelled', 'refunded', 'returned')
  AND (o.status <> 'payment_processing' OR o.payment_status IS NOT DISTINCT FROM 'paid'))`

/** Money adds up EGP orders only, never two currencies (F-61). */
export const COUNTED_EGP_ORDER = sql`(${COUNTED_ORDER} AND coalesce(o.currency, 'EGP') = 'EGP')`

/** The rule in words, for the small text beside GMV. */
export const COUNTED_ORDER_NOTE = 'Online orders count once paid. Cancelled, refunded, returned and test orders never count.'
