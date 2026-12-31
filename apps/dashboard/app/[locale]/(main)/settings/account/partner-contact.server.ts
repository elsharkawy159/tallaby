"use server";

import { logServerError } from "@workspace/db/log";
import { setPartnerContact } from "@workspace/lib/partners/server";
import { requireSeller } from "@/lib/auth/require-seller.server";

/** Lets the partner who brought this merchant see their phone number, or takes it back (F-202d). False when it wasn't saved. */
export async function savePartnerContact(allowed: boolean): Promise<boolean> {
  const { userId } = await requireSeller();
  try {
    return await setPartnerContact(userId, allowed === true);
  } catch (error) {
    logServerError("referrals", "a merchant's contact permission was not saved", {}, error);
    return false;
  }
}
