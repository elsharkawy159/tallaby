"use server";

import { unstable_rethrow } from "next/navigation";
import { db } from "@workspace/db";
import { users, orders, userAddresses } from "@workspace/db";
import { and, eq, desc } from "drizzle-orm";
import { isSavedAddress } from "@workspace/lib/shipping/contact-address/server";
import { CUSTOMER_ORDER_TOTALS, averageSale, customerOrderRows } from "@/app/(dashboard)/customers/customers.query";
import { getAdminUser } from "./auth";

export async function getCustomerById(customerId: string) {
  try {
    if (!customerId) {
      return {
        success: false,
        error: "Customer ID is required",
      };
    }

    await getAdminUser(); // Verify admin access

    const customer = await db.query.users.findFirst({
      where: eq(users.id, customerId),
    });

    if (!customer) {
      throw new Error("Customer not found");
    }

    // Get customer's addresses
    const addresses = await db.query.userAddresses.findMany({
      where: and(eq(userAddresses.userId, customerId), isSavedAddress),
      orderBy: [desc(userAddresses.isDefault), desc(userAddresses.createdAt)],
    });

    // Get customer's orders
    const customerOrders = await db.query.orders.findMany({
      where: eq(orders.userId, customerId),
      orderBy: [desc(orders.createdAt)],
      with: { store: { columns: { id: true, name: true, logoUrl: true } } },
    });

    // Get order statistics
    const [totals] = await db
      .select(CUSTOMER_ORDER_TOTALS)
      .from(customerOrderRows)
      .where(eq(customerOrderRows.userId, customerId));

    return {
      success: true,
      data: {
        ...customer,
        addresses: addresses || [],
        orders: customerOrders,
        stats: {
          totalOrders: totals?.orders ?? 0,
          totalSpent: totals?.spent ?? 0,
          averageOrderValue: averageSale(totals?.spent ?? 0, totals?.sales ?? 0),
        },
      },
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching customer:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
