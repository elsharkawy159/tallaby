import { db, desc, eq, referralPayouts } from "@workspace/db";
import type { PartnerStatus } from "@workspace/lib/partners";
import { ensureSellerPartner, getPartner, getPartnerBalance } from "@workspace/lib/partners/server";
import { fromPiastres } from "@workspace/lib/referrals";

/** What /earn shows once Tallaby Partners is open (F-202a). Amounts are EGP ("700.00"). */
export type PartnersView = {
  status: PartnerStatus;
  termsAccepted: boolean;
  /** Null for a closed account: its link earns nothing. */
  code: string | null;
  earned: string;
  available: string;
  /** Only one request can be open, so an open one is always the last. */
  lastWithdrawal: { status: "requested" | "paid" | "rejected"; amount: string; reason: string | null } | null;
};

/** `sellerId` is the session's. Makes the seller's code on the first visit, as the page always did. Null without a store account. */
export async function loadPartnersView(sellerId: string): Promise<PartnersView | null> {
  await ensureSellerPartner(sellerId);
  const [partner, balance, [last]] = await Promise.all([
    getPartner(sellerId),
    getPartnerBalance(db, sellerId),
    db
      .select({ status: referralPayouts.status, amount: referralPayouts.amount, reason: referralPayouts.rejectionReason })
      .from(referralPayouts)
      .where(eq(referralPayouts.referrerSellerId, sellerId))
      .orderBy(desc(referralPayouts.createdAt))
      .limit(1),
  ]);
  if (!partner) return null;
  return {
    status: partner.status,
    termsAccepted: partner.termsAccepted,
    code: partner.status === "closed" ? null : partner.code,
    earned: fromPiastres(balance.earned),
    available: fromPiastres(balance.available),
    lastWithdrawal: last ? { ...last, status: last.status as "requested" | "paid" | "rejected" } : null,
  };
}
