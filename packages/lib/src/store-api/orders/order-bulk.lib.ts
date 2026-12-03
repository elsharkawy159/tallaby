import type { SellerOrderAction } from "./order-flow.lib";

/**
 * Stage moves a seller can run on many orders at once (ROADMAP.md F-04c).
 * "fail" needs a reason per order and "return" is rare, so both stay on the
 * order itself. Each order is still checked against its own flow, here and
 * on the server.
 */
export const BULK_ORDER_ACTIONS = ["confirm", "ship", "deliver", "cancel"] as const satisfies readonly SellerOrderAction[];
export type BulkOrderAction = (typeof BULK_ORDER_ACTIONS)[number];

/** Orders one server call moves; the client sends bigger selections in chunks. */
export const BULK_MAX_ORDERS = 50;
