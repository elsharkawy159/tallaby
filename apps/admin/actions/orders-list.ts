"use server";

import { unstable_rethrow } from "next/navigation";
import { db } from "@workspace/db";
import { orderItems, orders, stores, userAddresses, users } from "@workspace/db";
import { asc, desc, eq, sql } from "drizzle-orm";
import { ordersWhere, type AdminOrdersFilters } from "@/lib/orders/orders-list.lib";
import { getAdminUser } from "./auth";

export type AdminOrdersSortId = "createdAt" | "totalAmount" | "orderNumber";

export interface AdminOrdersQuery extends AdminOrdersFilters {
  limit?: number;
  offset?: number;
  sort?: { id: AdminOrdersSortId; desc: boolean } | null;
}

/** Server-side filtered, sorted and paginated orders list. */
export async function getAdminOrders(query: AdminOrdersQuery = {}) {
  try {
    await getAdminUser();

    const limit = Math.min(query.limit || 20, 100);
    const offset = query.offset || 0;
    const where = ordersWhere(query);
    const sortColumn = {
      createdAt: orders.createdAt,
      totalAmount: orders.totalAmount,
      orderNumber: orders.orderNumber,
    }[query.sort?.id ?? "createdAt"];
    const direction = query.sort?.desc === false ? asc : desc;

    const rows = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        totalAmount: orders.totalAmount,
        currency: orders.currency,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        paymentMethod: orders.paymentMethod,
        orderSource: orders.orderSource,
        isTest: orders.isTest,
        isDigitalOnly: orders.isDigitalOnly,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
        itemsCount: sql<number>`(
          select coalesce(sum(${orderItems.quantity}), 0)::int
          from ${orderItems} where ${orderItems.orderId} = ${orders.id}
        )`,
        user: {
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          isGuest: users.isGuest,
        },
        address: {
          id: userAddresses.id,
          fullName: userAddresses.fullName,
          phone: userAddresses.phone,
        },
        store: { id: stores.id, name: stores.name },
      })
      .from(orders)
      .leftJoin(users, eq(users.id, orders.userId))
      .leftJoin(userAddresses, eq(userAddresses.id, orders.shippingAddressId))
      .leftJoin(stores, eq(stores.id, orders.storeId))
      .where(where)
      .orderBy(sql`${direction(sortColumn)} nulls last`, desc(orders.id))
      .limit(limit)
      .offset(offset);

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .leftJoin(users, eq(users.id, orders.userId))
      .leftJoin(userAddresses, eq(userAddresses.id, orders.shippingAddressId))
      .where(where);

    return {
      success: true as const,
      data: rows.map((row) => ({
        ...row,
        totalAmount: Number(row.totalAmount ?? 0),
        itemsCount: Number(row.itemsCount ?? 0),
        user: row.user?.id ? row.user : undefined,
        address: row.address?.id ? row.address : undefined,
        store: row.store?.id ? row.store : undefined,
      })),
      totalCount: Number(countRow?.count ?? 0),
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching admin orders:", error);
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/** Distinct payment methods in use, for the filter dropdown. */
export async function getOrderPaymentMethods() {
  try {
    await getAdminUser();
    const rows = await db
      .selectDistinct({ method: orders.paymentMethod })
      .from(orders)
      .orderBy(asc(orders.paymentMethod));
    return { success: true as const, data: rows.map((row) => row.method) };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching order payment methods:", error);
    return { success: false as const, data: [] as string[] };
  }
}
