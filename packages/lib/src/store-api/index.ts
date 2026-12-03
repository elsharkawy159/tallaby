/**
 * The store service layer (ROADMAP.md F-17b): schemas, errors and shared values.
 * No database: safe for an OpenAPI build or a client. The operations are in
 * `@workspace/lib/store-api/server`.
 */
export * from "./errors.lib";
export { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "./common.dto";
export * from "./orders/orders.dto";
export * from "./customers/customers.dto";
export * from "./coupons/coupons.dto";
export * from "./inventory/inventory.dto";
export * from "./prices/prices.dto";
export * from "./store/store.dto";
