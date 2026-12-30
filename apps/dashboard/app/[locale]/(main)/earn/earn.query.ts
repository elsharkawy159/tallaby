import { cache } from "react";
import { db, desc, eq, partners, referralPayouts, sellers, sql } from "@workspace/db";
import type { PartnerStatus } from "@workspace/lib/partners";
import { ensureSellerPartner, getPartner, getPartnerBalance } from "@workspace/lib/partners/server";
import { fromPiastres } from "@workspace/lib/referrals";

/** What /earn shows once Tallaby Partners is open (F-202a). Amounts are EGP ("700.00"). */
export type PartnersView = {
  status: PartnerStatus;
  /** The seller account isn't approved (restricted, for example): withdrawals are refused, whatever the partner status. */
  sellerBlocked: boolean;
  termsAccepted: boolean;
  /** Null for a closed account: its link earns nothing. */
  code: string | null;
  earned: string;
  available: string;
  /** Only one request can be open, so an open one is always the last. */
  lastWithdrawal: {
    status: "requested" | "paid" | "rejected";
    amount: string;
    reason: string | null;
    /** Refused while the account was closed, so the amount was given up with it. */
    lostAtClose: boolean;
  } | null;
};

/** `sellerId` is the session's. Makes the seller's code on the first visit, as the page always did. Null without a store account. */
export async function loadPartnersView(sellerId: string): Promise<PartnersView | null> {
  await ensureSellerPartner(sellerId);
  const [partner, balance, [seller], [last]] = await Promise.all([
    getPartner(sellerId),
    getPartnerBalance(db, sellerId),
    db.select({ status: sellers.status }).from(sellers).where(eq(sellers.id, sellerId)),
    db
      .select({
        status: referralPayouts.status,
        amount: referralPayouts.amount,
        reason: referralPayouts.rejectionReason,
        lostAtClose: sql<boolean>`${referralPayouts.status} = 'rejected' AND ${partners.status} = 'closed' AND coalesce(${referralPayouts.reviewedAt} > ${partners.closedAt}, false)`,
      })
      .from(referralPayouts)
      .innerJoin(partners, eq(partners.id, referralPayouts.referrerSellerId))
      .where(eq(referralPayouts.referrerSellerId, sellerId))
      .orderBy(desc(referralPayouts.createdAt))
      .limit(1),
  ]);
  if (!partner) return null;
  return {
    status: partner.status,
    sellerBlocked: seller !== undefined && seller.status !== "approved",
    termsAccepted: partner.termsAccepted,
    code: partner.status === "closed" ? null : partner.code,
    earned: fromPiastres(balance.earned),
    available: fromPiastres(balance.available),
    lastWithdrawal: last ? { ...last, status: last.status as "requested" | "paid" | "rejected" } : null,
  };
}

/** Whether this seller's partner account is closed, for Home. `sellerId` is the session's. */
export const isPartnerClosed = cache(async (sellerId: string): Promise<boolean> => {
  const [partner] = await db.select({ status: partners.status }).from(partners).where(eq(partners.id, sellerId));
  return partner?.status === "closed";
});
