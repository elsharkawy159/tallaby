"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { applyInvalidation } from "@workspace/cache";
import {
  loadStockShortage,
  restockSellerReturn,
  runSellerOrderAction,
  SellerOrderActionError,
  type SellerOrderEffects,
} from "@workspace/lib/store-api/order-actions/server";
import { AccessError, requireOrderSeller, requireOrdersSeller } from "@/lib/auth/require-seller.server";
import { SELLER_ORDER_ACTIONS } from "./order-flow.lib";
import { BULK_MAX_ORDERS, BULK_ORDER_ACTIONS } from "./orders-bulk.lib";
import type { StockShortage } from "./orders.types";

/**
 * The order buttons on /orders: who is asking, the messages they read and the
 * page refresh. The moves themselves are `runSellerOrderAction` in
 * @workspace/lib/store-api, shared with the API and the assistants (F-17b).
 */

type ActionResult =
  /** `tallabyPayRefundRequested`: the cancel also sent Tallaby a refund request (F-100d); the toast says so. */
  | { success: true; tallabyPayRefundRequested?: true }
  /** `shortage`: the order needs more stock; the dialog offers to add it and carry on. */
  | { success: false; error: string; shortage?: StockShortage[] };

const inputSchema = z.object({
  orderId: z.uuid(),
  action: z.enum(SELLER_ORDER_ACTIONS),
  reason: z.string().trim().max(500).optional(),
  restock: z.boolean().optional(),
  addMissingStock: z.boolean().optional(),
});

const effects: SellerOrderEffects = {
  invalidate: async (invalidation) => {
    await applyInvalidation(invalidation, { from: "dashboard", mode: "action" });
  },
  after: (task) => after(task),
};

export async function updateSellerOrder(input: unknown): Promise<ActionResult> {
  const t = await getTranslations("orders.errors");
  try {
    const { orderId, action, reason, restock, addMissingStock } = inputSchema.parse(input);
    // Locked orders (F-84): the first order can still be worked on, and no other.
    const { sellerId } = await requireOrderSeller(orderId);
    let refundRequested = false;
    try {
      const outcome = await runSellerOrderAction(sellerId, orderId, action, reason, effects, {
        allowCorrections: true,
        restock,
        addMissingStock,
      });
      refundRequested = Boolean(outcome?.tallabyPayRefundRequested);
    } catch (error) {
      if (error instanceof SellerOrderActionError && error.key === "outOfStock") {
        return { success: false, error: t("outOfStock"), shortage: await loadStockShortage(orderId, sellerId) };
      }
      throw error;
    }

    revalidateDashboardPath("/stores/[storeId]/orders", "layout");
    return refundRequested ? { success: true, tallabyPayRefundRequested: true } : { success: true };
  } catch (error) {
    if (error instanceof SellerOrderActionError) return { success: false, error: t(error.key) };
    if (error instanceof AccessError) return { success: false, error: t("unauthorized") };
    if (error instanceof z.ZodError) return { success: false, error: t("invalid") };
    console.error("updateSellerOrder:", error);
    return { success: false, error: t("generic") };
  }
}

/**
 * "Put back in stock" on a returned order: for a carrier return, or when the
 * seller left the box off and later finds the items are fine. The claim on the
 * order makes it work once, however many times it's pressed.
 */
export async function restockReturnedOrder(input: unknown): Promise<ActionResult> {
  const t = await getTranslations("orders.errors");
  try {
    const { orderId } = z.object({ orderId: z.uuid() }).parse(input);
    const { sellerId } = await requireOrderSeller(orderId);
    await restockSellerReturn(sellerId, orderId, effects);
    revalidateDashboardPath("/stores/[storeId]/orders", "layout");
    return { success: true };
  } catch (error) {
    if (error instanceof SellerOrderActionError) return { success: false, error: t(error.key) };
    if (error instanceof AccessError) return { success: false, error: t("unauthorized") };
    if (error instanceof z.ZodError) return { success: false, error: t("invalid") };
    console.error("restockReturnedOrder:", error);
    return { success: false, error: t("generic") };
  }
}

const bulkInputSchema = z.object({
  orderIds: z.array(z.uuid()).min(1).max(BULK_MAX_ORDERS),
  action: z.enum(BULK_ORDER_ACTIONS),
});

type BulkResult = { success: true; done: number; skipped: number } | { success: false; error: string };

/**
 * One stage move on many orders (ROADMAP.md F-04c). Each order goes through
 * the same checks and write as its own button, one at a time, so an order
 * that changed meanwhile or isn't the seller's is skipped, never forced.
 */
export async function bulkUpdateSellerOrders(input: unknown): Promise<BulkResult> {
  const t = await getTranslations("orders.errors");
  try {
    const { sellerId } = await requireOrdersSeller();
    const { orderIds, action } = bulkInputSchema.parse(input);

    let done = 0;
    let skipped = 0;
    for (const orderId of new Set(orderIds)) {
      try {
        await runSellerOrderAction(sellerId, orderId, action, undefined, effects);
        done += 1;
      } catch (error) {
        if (!(error instanceof SellerOrderActionError)) console.error("bulkUpdateSellerOrders:", orderId, error);
        skipped += 1;
      }
    }

    if (done > 0) revalidateDashboardPath("/stores/[storeId]/orders", "layout");
    return { success: true, done, skipped };
  } catch (error) {
    if (error instanceof AccessError) return { success: false, error: t("unauthorized") };
    if (error instanceof z.ZodError) return { success: false, error: t("invalid") };
    console.error("bulkUpdateSellerOrders:", error);
    return { success: false, error: t("generic") };
  }
}
