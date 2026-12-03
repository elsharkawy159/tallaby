/**
 * The store's operations for REST and MCP (ROADMAP.md F-17b). Server only, no
 * `next/*`. Each takes a `StoreApiContext` built by the server, checks its
 * permission and that the store is the seller's, validates the input and throws
 * only `StoreApiError` for what the caller can fix. Reads answer the data;
 * writes answer `{ data, invalidation }` and the caller broadcasts the purge.
 */
export type { StoreApiContext, StoreApiOutcome, StoreApiRunOptions } from "./context.server";
export { StoreApiError, storeApiErrorStatus } from "./errors.lib";
export { getAllowedOrderActions, getOrder, listOrders, runOrderAction, runOrderActions } from "./orders/orders.server";
export { listCustomers } from "./customers/customers.server";
export { createCoupon, deleteCoupon, listCoupons, setCouponActive, updateCoupon } from "./coupons/coupons.server";
export { listInventory, updateInventory } from "./inventory/inventory.server";
export { applyPriceChange, previewPriceChange } from "./prices/prices.server";
export { getOverview, getStoreInfo } from "./store/store.server";
