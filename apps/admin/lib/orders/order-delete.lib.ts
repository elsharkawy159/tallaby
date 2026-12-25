/** Which orders an admin may delete, and the message for the ones they may not (F-156). */

/** Most orders one delete takes; the table selects a page at a time. */
export const ORDER_DELETE_MAX = 200;

/** Payment states in which no money has moved. */
const UNPAID_STATUSES = ["pending", "failed"];

export type OrderDeleteBlocker = "money" | "active";
export type BlockedOrder = { orderNumber: string; blocker: OrderDeleteBlocker };

export interface OrderDeleteFacts {
  status: string | null;
  isTest: boolean;
  paymentStatus: string | null;
  depositStatus: string | null;
  /** A wallet, payment, refund, payout, Tallaby Pay or credited commission row names the order. */
  hasMoneyRows: boolean;
}

/**
 * Why an order can't be deleted, or null when it can. Money wins over status, because
 * deleting the order would delete its payments and refunds with it (cascade).
 */
export function orderDeleteBlocker(facts: OrderDeleteFacts): OrderDeleteBlocker | null {
  const paid = !UNPAID_STATUSES.includes(facts.paymentStatus ?? "pending") || facts.depositStatus === "paid";
  if (paid || facts.hasMoneyRows) return "money";
  if (!facts.isTest && facts.status !== "cancelled") return "active";
  return null;
}

/** Names every blocked order, grouped by reason, and says what to do instead. */
export function orderDeleteMessage(blocked: readonly BlockedOrder[]): string {
  const numbers = (blocker: OrderDeleteBlocker) =>
    blocked.filter((order) => order.blocker === blocker).map((order) => order.orderNumber).join(", ");
  const money = numbers("money");
  const active = numbers("active");
  return [
    money && `Has payment or wallet records, so it must be kept. Cancel it instead: ${money}`,
    active && `Not cancelled yet. Cancel it first: ${active}`,
  ]
    .filter(Boolean)
    .join("\n");
}
