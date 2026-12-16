"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { confirmOrderDeposit, rejectOrderDeposit } from "@workspace/lib/orders/cod-deposit/server";
import { AccessError, requireOrderAccess } from "@/lib/auth/require-seller.server";

/**
 * "Deposit received" / "Not received" on a COD order (ROADMAP.md F-21). The
 * seller comes from the session and must own the order (requireOrderSeller,
 * which also applies the F-84 order lock); the lib then checks that the
 * order's store is theirs and every line is theirs, and guards the status, so
 * a repeat press or a stale panel changes nothing. No money moves: the
 * deposit went to the seller's own account.
 *
 * Staff (F-09d): saying money came in (or didn't, which cancels the order) is
 * a money decision, so it needs orders.refund: the owner or a manager. The lib
 * checks the order's store is the owner's; the order's store was authorized
 * from SQL first (requireOrderAccess).
 */

const inputSchema = z.object({ orderId: z.uuid(), decision: z.enum(["received", "not_received"]) });

type DepositResult = { success: true } | { success: false; error: string };

export async function decideOrderDeposit(input: unknown): Promise<DepositResult> {
  const t = await getTranslations("orders.deposit.errors");
  try {
    const { orderId, decision } = inputSchema.parse(input);
    const { sellerId } = await requireOrderAccess(orderId, "orders.refund");
    const result =
      decision === "received" ? await confirmOrderDeposit(sellerId, orderId) : await rejectOrderDeposit(sellerId, orderId);
    if (!result.success) return { success: false, error: t(result.error) };
    revalidateDashboardPath("/stores/[storeId]/orders", "layout");
    return { success: true };
  } catch (error) {
    if (error instanceof AccessError) return { success: false, error: t(error.code === "forbidden" ? "forbidden" : "not_found") };
    if (error instanceof z.ZodError) return { success: false, error: t("not_found") };
    console.error("decideOrderDeposit:", (error as Error)?.message);
    return { success: false, error: t("generic") };
  }
}
