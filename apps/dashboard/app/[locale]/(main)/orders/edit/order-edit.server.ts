"use server";

import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { applyInvalidation } from "@workspace/cache";
import { orderEditSchema, type OrderEditErrorKey } from "@workspace/lib/orders/edit";
import { loadOrderEdit, saveOrderEdit, type OrderEditActor, type OrderEditData } from "@workspace/lib/orders/edit/server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { AccessError, requireOrderAccess, type OrderAccess } from "@/lib/auth/require-seller.server";
import { getPublicUrl } from "@/lib/utils";

/**
 * "Edit order" (ROADMAP.md F-188b, F-188c). The seller comes from the session
 * and the order's store is authorized from SQL (requireOrderAccess); the edit
 * itself is `saveOrderEdit` in @workspace/lib. Staff need orders.manage, and
 * orders.refund for a deposit or an order with money already in.
 */

type Failure = { success: false; error: string };

const actorOf = (access: OrderAccess): OrderEditActor => ({
  sellerId: access.sellerId,
  actorId: access.userId,
  storeId: access.storeId,
  canRefund: access.canRefund,
});

async function refused(error: unknown, action: string): Promise<Failure> {
  const t = await getTranslations("orders.edit.errors");
  if (error instanceof AccessError) return { success: false, error: t(error.code === "forbidden" ? "forbidden" : "notFound") };
  if (error instanceof z.ZodError) return { success: false, error: t("invalid") };
  console.error(`${action}:`, error);
  return { success: false, error: t("generic") };
}

const message = async (result: { error: OrderEditErrorKey; product?: string }): Promise<Failure> => {
  const t = await getTranslations("orders.edit.errors");
  return { success: false, error: t(result.error, { product: result.product ?? "" }) };
};

export async function loadOrderEditForm(orderId: unknown): Promise<{ success: true; data: OrderEditData } | Failure> {
  try {
    const id = z.uuid().parse(orderId);
    const result = await loadOrderEdit(actorOf(await requireOrderAccess(id, "orders.manage")), id);
    if (!result.success) return await message(result);
    const lines = result.data.lines.map((line) => ({ ...line, image: line.image ? getPublicUrl(line.image, "products") : null }));
    return { success: true, data: { ...result.data, lines } };
  } catch (error) {
    return refused(error, "loadOrderEditForm");
  }
}

export async function saveOrderEditForm(input: unknown): Promise<{ success: true } | Failure> {
  try {
    const { orderId } = z.object({ orderId: z.uuid() }).parse(input);
    const access = await requireOrderAccess(orderId, "orders.manage");
    const result = await saveOrderEdit(actorOf(access), orderEditSchema.parse(input), {
      invalidate: (invalidation) => after(() => applyInvalidation(invalidation, { from: "dashboard", mode: "action" })),
    });
    if (!result.success) return await message(result);
    revalidateDashboardPath("/stores/[storeId]/orders", "layout");
    return { success: true };
  } catch (error) {
    return refused(error, "saveOrderEditForm");
  }
}
