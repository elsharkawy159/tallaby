import { BULK_ORDER_ACTIONS, type BulkOrderAction } from "@workspace/lib/store-api/order-bulk";
import type { SellerOrderRow } from "./orders.types";

// Moved to packages/lib with the order actions (ROADMAP.md F-17b).
export { BULK_MAX_ORDERS, BULK_ORDER_ACTIONS, type BulkOrderAction } from "@workspace/lib/store-api/order-bulk";

type BulkOrder = Pick<SellerOrderRow, "id" | "flow">;

/** The selected orders this action applies to right now. */
export function bulkTargets<T extends BulkOrder>(orders: readonly T[], action: BulkOrderAction): T[] {
  return orders.filter((o) => o.flow.actions.includes(action));
}

/** Each bulk action with how many selected orders it applies to; actions that fit none are left out. */
export function bulkActionCounts(orders: readonly BulkOrder[]): { action: BulkOrderAction; count: number }[] {
  return BULK_ORDER_ACTIONS.map((action) => ({ action, count: bulkTargets(orders, action).length })).filter(
    (a) => a.count > 0,
  );
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
