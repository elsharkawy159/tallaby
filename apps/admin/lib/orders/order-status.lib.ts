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

export const PAYMENT_STATUSES = [
  "pending",
  "authorized",
  "paid",
  "collected",
  "failed",
  "refunded",
  "partially_refunded",
] as const;
