"use server";

import { z } from "zod";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { updateSellerProfile } from "@/actions/seller";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";

const businessNameSchema = z.string().trim().min(1).max(200);

export type SaveBusinessNameResult = { success: true } | { success: false; error: "invalidInput" | "forbidden" | "generic" };

/** The session seller's legal business name. Their email and phone are the main store's contact (0050 triggers). */
export async function saveBusinessName(input: unknown): Promise<SaveBusinessNameResult> {
  try {
    await requireSeller({ forWrite: true });
    const parsed = businessNameSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "invalidInput" };
    const result = await updateSellerProfile({ businessName: parsed.data });
    if (!result.success) return { success: false, error: "generic" };
    revalidateDashboardPath("/stores/[storeId]/settings", "page");
    return { success: true };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "forbidden" };
    console.error("[settings] business name save failed");
    return { success: false, error: "generic" };
  }
}
