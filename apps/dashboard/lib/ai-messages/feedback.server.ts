import { aiMessages, and, db, eq } from "@workspace/db";
import type { StaffPermission } from "@workspace/lib/staff";
import { requireSellerOrStaff } from "@/lib/auth/store-or-staff.server";
import { isAccessError } from "@/lib/auth/require-seller.server";

/** What a staff member needs to have used the tool; the website's tools for anything else. */
const FEATURE_PERMISSIONS: Record<string, StaffPermission> = {
  product_autofill: "products.manage",
};

/**
 * Like or Dislike on one logged AI answer (0225). The row says whose it is:
 * the session must be that seller, or staff of that store who may use the
 * tool. Only the first rating counts. False for anything else, whatever the
 * reason, so an id tells a stranger nothing.
 */
export async function rateAiMessage(messageId: string, value: 1 | -1): Promise<boolean> {
  const [row] = await db
    .select({ sellerId: aiMessages.sellerId, storeId: aiMessages.storeId, feature: aiMessages.feature })
    .from(aiMessages)
    .where(eq(aiMessages.id, messageId))
    .limit(1);
  if (!row) return false;

  try {
    const permission = (Object.hasOwn(FEATURE_PERMISSIONS, row.feature) && FEATURE_PERMISSIONS[row.feature]) || "website.manage";
    const { seller } = await requireSellerOrStaff(row.storeId, permission);
    if (seller.sellerId !== row.sellerId) return false;
  } catch (error) {
    if (!isAccessError(error)) throw error;
    return false;
  }

  const saved = await db
    .update(aiMessages)
    .set({ feedback: value, feedbackAt: new Date().toISOString() })
    .where(and(eq(aiMessages.id, messageId), eq(aiMessages.sellerId, row.sellerId), eq(aiMessages.feedback, 0)))
    .returning({ id: aiMessages.id });
  return saved.length > 0;
}
