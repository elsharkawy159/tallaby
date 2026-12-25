/** The filters of Admin's orders list as SQL. Pure: the action guards the caller and runs it. */
import { orderItems, orders, userAddresses, users } from "@workspace/db/schema";
import { and, eq, gte, ilike, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { isUuid } from "@workspace/lib/admin";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "./order-status.lib";

const ORDER_SOURCES = ["website", "external", "storefront"] as const;

export interface AdminOrdersFilters {
  search?: string;
  status?: string[];
  paymentStatus?: string[];
  paymentMethod?: string[];
  source?: string[];
  createdFrom?: string;
  createdTo?: string;
  /** Relation filters from entity pages: only valid UUIDs are applied. */
  sellerId?: string;
  storeId?: string;
  customerId?: string;
}

function allowed<T extends string>(values: string[] | undefined, list: readonly T[]) {
  return (values ?? []).filter((value): value is T => (list as readonly string[]).includes(value));
}

/** Needs `users` and the delivery address (`user_addresses`) joined to `orders`. */
export function ordersWhere(query: AdminOrdersFilters): SQL | undefined {
  const conditions: SQL[] = [];

  const statuses = allowed(query.status, ORDER_STATUSES);
  if (statuses.length) conditions.push(inArray(orders.status, statuses));

  const paymentStatuses = allowed(query.paymentStatus, PAYMENT_STATUSES);
  if (paymentStatuses.length) conditions.push(inArray(orders.paymentStatus, paymentStatuses));

  if (query.paymentMethod?.length) conditions.push(inArray(orders.paymentMethod, query.paymentMethod));

  const sources = allowed(query.source, ORDER_SOURCES);
  if (sources.length) conditions.push(inArray(orders.orderSource, sources));

  if (query.createdFrom) conditions.push(gte(orders.createdAt, query.createdFrom));
  if (query.createdTo) conditions.push(lt(orders.createdAt, query.createdTo));

  // Orders have no seller column: a seller is on the order when one of its lines is theirs.
  if (query.sellerId && isUuid(query.sellerId)) {
    conditions.push(
      sql`exists (select 1 from ${orderItems} where ${orderItems.orderId} = ${orders.id} and ${orderItems.sellerId} = ${query.sellerId})`,
    );
  }
  if (query.storeId && isUuid(query.storeId)) conditions.push(eq(orders.storeId, query.storeId));
  if (query.customerId && isUuid(query.customerId)) conditions.push(eq(orders.userId, query.customerId));

  const search = query.search?.trim();
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(
        ilike(orders.orderNumber, pattern),
        sql`${orders.id}::text = ${search}`,
        ilike(users.fullName, pattern),
        ilike(users.email, pattern),
        ilike(users.phone, pattern),
        // A guest's name and phone are only on the address.
        ilike(userAddresses.fullName, pattern),
        ilike(userAddresses.phone, pattern),
      )!,
    );
  }

  return conditions.length ? and(...conditions) : undefined;
}
