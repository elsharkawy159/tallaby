"use server";

import { db } from "@workspace/db";
import {
  affiliateCommissions,
  orders,
  orderItems,
  payments,
  refunds,
  sellerPayoutItems,
  sellers,
  stores,
  tallabyPaySales,
  walletTransactions,
} from "@workspace/db";
import { eq, and, desc, sql, inArray, notInArray } from "drizzle-orm";
import { z } from "zod";
import { enqueueOutbox } from "@workspace/db/outbox";
import { SHIPPING_ORDER_STATUSES } from "@/lib/orders/order-status.lib";
import { toStatNumber } from "@/app/(dashboard)/orders/order-stats.lib";
import { creditSellerOnDelivery } from "@workspace/db/wallet";
import { fulfillDigitalOrderItems } from "@workspace/lib/digital";
import { notifyOrderWhatsApp, sendOrderEventEmail } from "@workspace/lib/orders";
import { orderStatusJobs } from "@workspace/lib/orders/follow-ups";
import { sendDeliveredMetaPurchase } from "@workspace/lib/integrations/server";
import {
  scheduleAffiliateCommissionRelease,
  reverseAffiliateCommission,
  cancelPendingAffiliateCommission,
} from "@workspace/db/affiliates";
import {
  PLATFORM_COMMISSION_RATE,
  computeOrderLineFees,
  formatDecimal,
  type OrderDiscountLine,
} from "@workspace/lib/orders";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { ADMIN_DEFAULT_REASON, changedFields } from "@workspace/lib/admin";
import { COUNTED_EGP_ORDER, assertAdminActor, writeAdminAudit, type Queryable } from "@workspace/lib/admin/server";
import { getAdminUser } from "./auth";
import { validateAdminAccess } from "@/lib/auth/admin-auth";
import {
  ORDER_DELETE_MAX,
  orderDeleteBlocker,
  orderDeleteMessage,
  type BlockedOrder,
} from "@/lib/orders/order-delete.lib";
import { isAdminEditablePaymentMethod, orderPieces } from "@/app/(dashboard)/orders/orders.lib";
import { orderPricingSchema } from "@/app/(dashboard)/orders/[id]/edit/order-edit.schema";

/** Where an order's audit row belongs: its store's seller, or a marketplace order's only seller (none when several sold in it). */
async function orderAuditScope(q: Queryable, order: { id: string; storeId: string | null }) {
  const target = { targetType: "order", targetId: order.id };
  if (order.storeId) {
    const [store] = await q.select({ sellerId: stores.sellerId }).from(stores).where(eq(stores.id, order.storeId));
    if (store) return { ...target, sellerId: store.sellerId, storeId: order.storeId };
  }
  const itemSellers = await q
    .selectDistinct({ sellerId: orderItems.sellerId })
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));
  return { ...target, sellerId: itemSellers.length === 1 ? itemSellers[0]!.sellerId : null, storeId: null };
}

export async function getOrderById(orderId: string) {
  try {
    await getAdminUser(); // Verify admin access

    const order = await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
      with: {
        user: true,
        userAddress_shippingAddressId: true,
        userAddress_billingAddressId: true,
        orderItems: {
          with: {
            product: true,
            productVariant: true,
            seller: true,
            reviews: true,
            shipmentItems: {
              with: {
                shipment: true,
              },
            },
          },
        },
        payments: true,
        shipments: true,
        store: { columns: { id: true, name: true, subdomain: true, logoUrl: true, siteStatus: true, status: true } },
      },
    });

    if (!order) {
      throw new Error("Order not found");
    }

    return { success: true, data: order };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching order:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function updateOrderStatus(
  orderId: string,
  status:
    | "pending"
    | "payment_processing"
    | "confirmed"
    | "shipping_soon"
    | "shipped"
    | "out_for_delivery"
    | "delivered"
    | "cancelled"
    | "refund_requested"
    | "refunded"
    | "returned"
) {
  try {
    const admin = await validateAdminAccess("canManageOrders");

    // Wrapped in a transaction so the order row and the affiliate-commission
    // side effect (earn/reverse/cancel) commit or roll back together — this
    // is the same status field the shipping app's applyShipmentStatus writes,
    // so it gets the same affiliate hooks, keeping "admin changes" from being
    // a path that can silently skip or duplicate a commission.
    const emailEvent =
      status === "shipped" || status === "out_for_delivery"
        ? "shipped"
        : status === "delivered" || status === "cancelled"
          ? status
          : null;
    const whatsAppEvent =
      status === "confirmed" || status === "shipped" || status === "out_for_delivery" || status === "delivered" || status === "cancelled"
        ? (`order_${status}` as const)
        : null;
    let messagesSaved = false;
    let quiet = false;
    const updatedOrder = await db.transaction(async (tx) => {
      const [previous] = await tx
        .select({ status: orders.status, isDigitalOnly: orders.isDigitalOnly })
        .from(orders)
        .where(eq(orders.id, orderId))
        .for("update");

      // Only digital products (F-108f): nothing is shipped, and its "delivered" is the file's own email.
      if (previous?.isDigitalOnly) {
        if (SHIPPING_ORDER_STATUSES.includes(status)) throw new Error("This order has only digital products, so it is never shipped.");
        if (status === "delivered") quiet = true;
      }

      const [row] = await tx
        .update(orders)
        .set({
          status,
          updatedAt: new Date().toISOString(),
          ...(status === "cancelled"
            ? { cancelledAt: new Date().toISOString() }
            : {}),
          ...(status === "delivered"
            ? { deliveredAt: new Date().toISOString() }
            : {}),
          ...(status === "shipped"
            ? { shippedAt: new Date().toISOString() }
            : {}),
        })
        .where(eq(orders.id, orderId))
        .returning();

      if (!row) {
        throw new Error("Order not found");
      }

      if (status === "delivered") {
        // Same effect as the shipping app's delivered event: open lines are
        // delivered and the sellers' store wallets get their entries
        // (PLAN.md P6-05). Both are idempotent.
        const deliveredAt = new Date().toISOString();
        await tx
          .update(orderItems)
          .set({ status: "delivered", deliveredAt, updatedAt: deliveredAt })
          .where(
            and(
              eq(orderItems.orderId, orderId),
              notInArray(orderItems.status, ["cancelled", "returned", "refunded", "delivered"])
            )
          );
        await creditSellerOnDelivery(tx, orderId);
        await scheduleAffiliateCommissionRelease(tx, orderId);
      } else if (status === "returned" || status === "refunded") {
        await reverseAffiliateCommission(tx, orderId);
        await cancelPendingAffiliateCommission(tx, orderId);
      } else if (status === "cancelled") {
        await cancelPendingAffiliateCommission(tx, orderId);
      }

      const change = previous && changedFields(previous, row, ["status"]);
      if (change) {
        await writeAdminAudit(tx, {
          actorId: admin.id,
          ...(await orderAuditScope(tx, row)),
          action: "set_order_status",
          ...change,
          reason: ADMIN_DEFAULT_REASON,
        });
      }

      messagesSaved = quiet || await enqueueOutbox(
        tx,
        orderStatusJobs({ orderId, storeId: row.storeId ?? null }, { email: emailEvent, cancelledBy: "system", whatsApp: whatsAppEvent }),
      );
      return row;
    });

    // Messages not saved with the status (0219): the customer's (and, on cancel, the seller's) mail after commit; best-effort, once per order.
    if (emailEvent && !messagesSaved) await sendOrderEventEmail(orderId, emailEvent, "system");
    // The shopper's WhatsApp update (F-109); a no-op while WhatsApp is off, never throws.
    if (whatsAppEvent && !messagesSaved) await notifyOrderWhatsApp(orderId, whatsAppEvent);
    // The store's Meta Purchase on delivery (F-30a); a no-op unless deferred, never throws.
    if (status === "delivered") await sendDeliveredMetaPurchase(orderId);

    return { success: true, data: updatedOrder };
  } catch (error) {
    console.error("Error updating order status:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function updateOrderPaymentStatus(
  orderId: string,
  paymentStatus:
    | "pending"
    | "authorized"
    | "paid"
    | "failed"
    | "refunded"
    | "partially_refunded"
) {
  try {
    const admin = await validateAdminAccess("canManageOrders");

    const previousOrder = await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
      columns: { paymentStatus: true, paymentMethod: true },
    });

    if (!previousOrder) {
      throw new Error("Order not found");
    }

    if (!isAdminEditablePaymentMethod(previousOrder.paymentMethod)) {
      return {
        success: false,
        error:
          "Payment status can only be changed for online / transfer payments",
      };
    }

    const updatedOrder = await db.transaction(async (tx) => {
      const [previous] = await tx
        .select({ paymentStatus: orders.paymentStatus })
        .from(orders)
        .where(eq(orders.id, orderId))
        .for("update");

      const rows = await tx
        .update(orders)
        .set({
          paymentStatus,
          updatedAt: new Date().toISOString(),
          ...(paymentStatus === "paid"
            ? { paidAt: new Date().toISOString() }
            : {}),
        })
        .where(eq(orders.id, orderId))
        .returning();

      const change = previous && rows[0] && changedFields(previous, rows[0], ["paymentStatus"]);
      if (change) {
        await writeAdminAudit(tx, {
          actorId: admin.id,
          ...(await orderAuditScope(tx, rows[0]!)),
          action: "set_order_payment_status",
          ...change,
          reason: ADMIN_DEFAULT_REASON,
        });
      }
      return rows;
    });

    if (!updatedOrder.length) {
      throw new Error("Order not found");
    }

    // Grant digital access the moment payment is confirmed. Idempotent, so a
    // re-save of an already-paid order never double-fulfills.
    if (paymentStatus === "paid" && previousOrder.paymentStatus !== "paid") {
      const fulfillment = await fulfillDigitalOrderItems(orderId, {
        actorUserId: admin.id,
      });
      if (!fulfillment.success) {
        console.error(
          "updateOrderPaymentStatus: digital fulfillment failed:",
          fulfillment.error
        );
      }
    }

    return { success: true, data: updatedOrder[0] };
  } catch (error) {
    console.error("Error updating payment status:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Rewrites the money on an existing order: per-item unit prices, shipping, tax,
 * discount and — when the admin insists on a figure of their own — the final
 * total.
 *
 * Quantities are deliberately NOT editable here: they are tied to the stock
 * already decremented at checkout, so changing them would need an inventory
 * movement this action does not perform. Recorded payment rows are likewise
 * left alone; adjusting an order that has already been collected is a
 * bookkeeping decision the admin makes outside this screen.
 */
export async function updateOrderPricing(orderId: string, input: unknown) {
  try {
    const admin = await validateAdminAccess("canManageOrders");

    const parsed = orderPricingSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Invalid pricing data",
      };
    }

    const existing = await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
      with: { orderItems: true },
    });

    if (!existing) {
      return { success: false, error: "Order not found" };
    }

    const priceByItemId = new Map(
      parsed.data.items.map((item) => [item.id, item.price])
    );

    const unknownItem = parsed.data.items.find(
      (item) => !existing.orderItems.some((row) => row.id === item.id)
    );
    if (unknownItem) {
      return { success: false, error: "Order item does not belong to this order" };
    }

    const lineSubtotals = existing.orderItems.map(
      (item) => (priceByItemId.get(item.id) ?? Number(item.price)) * item.quantity
    );

    // Orders placed with the platform fee (PLAN.md P6-04) are charged again
    // with the same rules, as of the order date (trial included). Older orders
    // keep scaling their stored 5% rate.
    const hasFeeSnapshot = existing.orderItems.some(
      (item) => (item.metadata as { platformFee?: unknown } | null)?.platformFee != null
    );
    let lineFees: ReturnType<typeof computeOrderLineFees> | null = null;
    if (hasFeeSnapshot) {
      const sellerIds = [...new Set(existing.orderItems.map((item) => item.sellerId))];
      const profiles = await db
        .select({
          id: sellers.id,
          feePlan: sellers.feePlan,
          feeTrialStartedAt: sellers.feeTrialStartedAt,
          feeTrialEndsAt: sellers.feeTrialEndsAt,
          isCommissionExempt: sellers.isCommissionExempt,
          plan: sellers.plan,
          planExpiresAt: sellers.planExpiresAt,
          planGraceUntil: sellers.planGraceUntil,
        })
        .from(sellers)
        .where(inArray(sellers.id, sellerIds));
      // The fee is EGP only now (0217): an order still holding a USD-era snapshot is recomputed as EGP
      // (a fee already charged under its claim stays charged; the claim is per order and seller).
      lineFees = computeOrderLineFees(
        existing.orderItems.map((item, index) => ({
          sellerId: item.sellerId,
          total: lineSubtotals[index]!,
        })),
        new Map(profiles.map((profile) => [profile.id, profile])),
        existing.createdAt ? new Date(existing.createdAt) : new Date(),
      );
    }

    const itemUpdates = existing.orderItems.map((item, index) => {
      const price = priceByItemId.get(item.id) ?? Number(item.price);
      const lineSubtotal = lineSubtotals[index]!;
      const fee = lineFees?.[index];
      const commissionRate = Number(item.commissionRate ?? PLATFORM_COMMISSION_RATE);

      return {
        id: item.id,
        price: formatDecimal(price),
        subtotal: formatDecimal(lineSubtotal),
        total: formatDecimal(lineSubtotal),
        ...(fee
          ? {
              commissionRate: fee.commissionRate,
              commissionAmount: fee.commissionAmount,
              sellerEarning: fee.sellerEarning,
              metadata: {
                ...((item.metadata as Record<string, unknown> | null) ?? {}),
                platformFee: fee.platformFee,
              },
            }
          : {
              commissionAmount: formatDecimal(lineSubtotal * commissionRate),
              sellerEarning: formatDecimal(lineSubtotal * (1 - commissionRate)),
            }),
      };
    });

    const subtotal = itemUpdates.reduce(
      (sum, item) => sum + Number(item.subtotal),
      0
    );
    const { shippingCost, tax, discountAmount } = parsed.data;

    // Coupon lines set a floor the admin cannot discount below, so the stored
    // discount is what the rebuilt lines actually add up to.
    const { lines: discounts, total: effectiveDiscount } = rebuildDiscountLines(
      existing.discounts,
      discountAmount
    );

    // A Tallaby Pay fee the customer pays on top (0178, F-100j) stays in the
    // total: settlement credits the seller total − payment_fee_amount.
    const computedTotal =
      subtotal + shippingCost + tax - effectiveDiscount + Number(existing.paymentFeeAmount ?? 0);
    const totalAmount = parsed.data.totalAmount ?? computedTotal;

    if (totalAmount < 0) {
      return { success: false, error: "Order total cannot be negative" };
    }

    const now = new Date().toISOString();
    const previousMetadata =
      existing.metadata && typeof existing.metadata === "object"
        ? (existing.metadata as Record<string, unknown>)
        : {};
    const previousEdits = Array.isArray(previousMetadata.priceEdits)
      ? (previousMetadata.priceEdits as unknown[])
      : [];

    const updated = await db.transaction(async (tx) => {
      const [previous] = await tx
        .select({
          subtotal: orders.subtotal,
          shippingCost: orders.shippingCost,
          tax: orders.tax,
          discountAmount: orders.discountAmount,
          totalAmount: orders.totalAmount,
          notes: orders.notes,
        })
        .from(orders)
        .where(eq(orders.id, orderId))
        .for("update");

      for (const item of itemUpdates) {
        await tx
          .update(orderItems)
          .set({
            price: item.price,
            subtotal: item.subtotal,
            total: item.total,
            ...("commissionRate" in item ? { commissionRate: item.commissionRate } : {}),
            commissionAmount: item.commissionAmount,
            sellerEarning: item.sellerEarning,
            ...("metadata" in item ? { metadata: item.metadata } : {}),
            updatedAt: now,
          })
          .where(eq(orderItems.id, item.id));
      }

      const [row] = await tx
        .update(orders)
        .set({
          subtotal: formatDecimal(subtotal),
          shippingCost: formatDecimal(shippingCost),
          tax: formatDecimal(tax),
          discountAmount: formatDecimal(effectiveDiscount),
          discounts,
          totalAmount: formatDecimal(totalAmount),
          ...(parsed.data.notes !== undefined
            ? { notes: parsed.data.notes || null }
            : {}),
          metadata: {
            ...previousMetadata,
            priceEdits: [
              ...previousEdits,
              {
                at: now,
                by: admin.id,
                previousTotal: existing.totalAmount,
                newTotal: formatDecimal(totalAmount),
                manualTotal: parsed.data.totalAmount != null,
              },
            ],
          },
          updatedAt: now,
        })
        .where(eq(orders.id, orderId))
        .returning();

      const change =
        previous &&
        row &&
        changedFields(previous, row, ["subtotal", "shippingCost", "tax", "discountAmount", "totalAmount"]);
      const itemPrices = itemUpdates.flatMap((item, index) => {
        const before = existing.orderItems[index]!.price;
        return Number(before) === Number(item.price) ? [] : [{ id: item.id, before, after: item.price }];
      });
      // The notes can hold a customer's phone or address, so only the fact that they changed is kept.
      const notesChanged = previous && row && (previous.notes ?? "") !== (row.notes ?? "");
      if (row && (change || itemPrices.length > 0 || notesChanged)) {
        const prices = (side: "before" | "after") =>
          itemPrices.length > 0
            ? { itemPrices: Object.fromEntries(itemPrices.map((item) => [item.id, item[side]])) }
            : {};
        await writeAdminAudit(tx, {
          actorId: admin.id,
          ...(await orderAuditScope(tx, row)),
          action: "update_order_pricing",
          before: { ...change?.before, ...prices("before") },
          after: { ...change?.after, ...prices("after"), ...(notesChanged ? { notes: "changed" } : {}) },
          reason: ADMIN_DEFAULT_REASON,
        });
      }

      return row;
    });

    revalidatePath("/orders");
    revalidatePath(`/orders/${orderId}`);
    revalidatePath(`/orders/${orderId}/edit`);

    return { success: true, data: updated };
  } catch (error) {
    console.error("Error updating order pricing:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Keeps coupon-attributed discount lines (coupon_usage and affiliate records
 * point at them) and carries any difference on a single manual line, so the
 * stored invariant "sum of discounts.amount == discount_amount" survives an
 * admin typing a total of their own.
 */
function rebuildDiscountLines(
  existing: unknown,
  discountAmount: number
): { lines: OrderDiscountLine[]; total: number } {
  const lines = Array.isArray(existing)
    ? (existing as OrderDiscountLine[])
    : [];

  const couponLines = lines.filter(
    (line) => line.type === "coupon" || line.type === "free_shipping_coupon"
  );
  const couponTotal = couponLines.reduce(
    (sum, line) => sum + Number(line.amount),
    0
  );

  const manualAmount = discountAmount - couponTotal;
  if (manualAmount <= 0.004) {
    return { lines: couponLines, total: couponTotal };
  }

  return {
    lines: [
      ...couponLines,
      {
        type: "manual_adjustment",
        label: "Discount (set by admin)",
        amount: formatDecimal(manualAmount),
      },
    ],
    total: couponTotal + manualAmount,
  };
}

/**
 * How many orders are in each status (every order, tests too) and what the sales are worth, all
 * time: only EGP orders that count as sales, as on Home and Analytics (counted-order.server.ts).
 */
export async function getOrderStats() {
  try {
    await getAdminUser(); // Verify admin access

    const rows = (await db.execute(sql`
      SELECT o.status::text AS status, count(*) AS count,
             sum(o.total_amount) FILTER (WHERE ${COUNTED_EGP_ORDER}) AS revenue
      FROM orders o
      GROUP BY o.status
    `)) as unknown as Iterable<Record<string, unknown>>;
    const groups = [...rows].map((row) => ({
      status: (row.status as string | null) ?? null,
      count: toStatNumber(row.count),
      revenue: toStatNumber(row.revenue),
    }));

    return {
      success: true as const,
      data: {
        byStatus: groups.map(({ status, count }) => ({ status, count })),
        revenue: groups.reduce((sum, group) => sum + group.revenue, 0),
      },
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching order stats:", error);
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Deletes cancelled or test orders that no money row points at (order-delete.lib.ts).
 * All or nothing: one blocked order and none are deleted. The row lock also stops a
 * payment, refund or wallet entry from being added to an order while it is checked.
 */
export async function deleteOrders(
  orderIds: string[],
): Promise<{ success: true; data: { count: number } } | { success: false; error: string; blocked?: BlockedOrder[] }> {
  try {
    const admin = await validateAdminAccess("canManageUsers");

    const parsed = z.array(z.string().uuid()).min(1).max(ORDER_DELETE_MAX).safeParse(orderIds);
    if (!parsed.success) {
      return { success: false, error: `Select between 1 and ${ORDER_DELETE_MAX} orders to delete.` };
    }
    const ids = [...new Set(parsed.data)];

    return await db.transaction(async (tx) => {
      await assertAdminActor(tx, admin.id);

      const rows = await tx
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          status: orders.status,
          paymentStatus: orders.paymentStatus,
          depositStatus: orders.depositStatus,
          totalAmount: orders.totalAmount,
          currency: orders.currency,
          isTest: orders.isTest,
          storeId: orders.storeId,
        })
        .from(orders)
        .where(inArray(orders.id, ids))
        .orderBy(orders.id)
        .for("update");
      if (rows.length !== ids.length) {
        return { success: false as const, error: "Some of these orders no longer exist. Refresh the page and try again." };
      }

      // Read after the lock, so nothing that landed just before it is missed.
      const withMoney = new Set<string | null>();
      for (const table of [walletTransactions, payments, refunds, sellerPayoutItems, tallabyPaySales]) {
        const found = await tx.selectDistinct({ orderId: table.orderId }).from(table).where(inArray(table.orderId, ids));
        for (const row of found) withMoney.add(row.orderId);
      }
      // Commissions that reached an affiliate's wallet; pending and cancelled ones never moved money.
      const commissions = await tx
        .selectDistinct({ orderId: affiliateCommissions.orderId })
        .from(affiliateCommissions)
        .where(and(inArray(affiliateCommissions.orderId, ids), inArray(affiliateCommissions.status, ["earned", "reversed"])));
      for (const row of commissions) withMoney.add(row.orderId);

      const blocked = rows.flatMap((row): BlockedOrder[] => {
        const blocker = orderDeleteBlocker({ ...row, hasMoneyRows: withMoney.has(row.id) });
        return blocker ? [{ orderNumber: row.orderNumber, blocker }] : [];
      });
      if (blocked.length > 0) return { success: false as const, error: orderDeleteMessage(blocked), blocked };

      for (const row of rows) {
        await writeAdminAudit(tx, {
          actorId: admin.id,
          ...(await orderAuditScope(tx, row)),
          action: "delete_order",
          before: {
            orderNumber: row.orderNumber,
            status: row.status,
            totalAmount: row.totalAmount,
            currency: row.currency,
            storeId: row.storeId,
          },
          after: {},
          reason: ADMIN_DEFAULT_REASON,
        });
      }
      await tx.delete(orders).where(inArray(orders.id, ids));

      return { success: true as const, data: { count: rows.length } };
    });
  } catch (error) {
    console.error("Error deleting orders:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function exportOrders(format: "csv" | "excel" = "csv") {
  try {
    await getAdminUser(); // Verify admin access

    const ordersData = await db.query.orders.findMany({
      with: {
        user: {
          columns: {
            fullName: true,
            email: true,
          },
        },
        orderItems: {
          with: {
            product: {
              columns: {
                sku: true,
              },
            },
          },
        },
      },
      orderBy: [desc(orders.createdAt)],
    });

    // Transform data for export
    const exportData = ordersData.map((order) => ({
      "Order Number": order.orderNumber,
      "Customer Name": order.user?.fullName || "",
      "Customer Email": order.user?.email || "",
      "Total Amount": order.totalAmount,
      Status: order.status,
      "Payment Status": order.paymentStatus,
      "Items Count": orderPieces(order.orderItems),
      "Created At": new Date(order.createdAt || new Date()).toLocaleString(),
    }));

    return { success: true, data: exportData };
  } catch (error) {
    console.error("Error exporting orders:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
