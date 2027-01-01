/** The `order_status` and `payment_status` enums in the order the admin lists them. Safe in client components. */

export const ORDER_STATUSES = [
  "pending",
  "payment_processing",
  "confirmed",
  "shipping_soon",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "refund_requested",
  "refunded",
  "returned",
] as const;

/** Steps of a parcel. An order with only digital products never has them (F-108f). */
export const SHIPPING_ORDER_STATUSES: readonly string[] = ["shipping_soon", "shipped", "out_for_delivery"];

/** The statuses an order can be given; its current one always stays in the list. */
export const orderStatusChoices = (order: { status: string; isDigitalOnly?: boolean | null }) =>
  ORDER_STATUSES.filter((status) => !order.isDigitalOnly || status === order.status || !SHIPPING_ORDER_STATUSES.includes(status));

export const PAYMENT_STATUSES = [
  "pending",
  "authorized",
  "paid",
  "collected",
  "failed",
  "refunded",
  "partially_refunded",
] as const;
