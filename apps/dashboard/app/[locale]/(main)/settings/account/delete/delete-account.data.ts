import { db, sql } from "@workspace/db";
import { closingAmounts, getPartner, getPartnerBalance } from "@workspace/lib/partners/server";
import { fromPiastres } from "@workspace/lib/referrals";

/** Whether 0207 is applied: without it the page explains how to delete by email instead. */
export async function accountDeletionAvailable(): Promise<boolean> {
  try {
    const rows = [
      ...((await db.execute(
        sql`SELECT to_regclass('public.seller_account_deletions') IS NOT NULL AND to_regclass('public.seller_account_deletion_codes') IS NOT NULL AS ok`,
      )) as Iterable<{ ok: boolean }>),
    ];
    return rows[0]?.ok === true;
  } catch {
    return false;
  }
}

/** EGP ("700.00"): the affiliate balance not withdrawn, and the withdrawal still waiting for a decision. */
export type PartnerLossData = { partnerBalance: string; openWithdrawal: string };

/**
 * The affiliate money at stake when this account is deleted (F-202a). The partner
 * account closes when the login is really deleted, not on the day of the request.
 * Null when there is none, and for a partner account that is closed already:
 * deleting the login changes nothing for it. `sellerId` is the session's.
 */
export async function loadPartnerLoss(sellerId: string): Promise<PartnerLossData | null> {
  const [partner, balance] = await Promise.all([getPartner(sellerId), getPartnerBalance(db, sellerId)]);
  const { lost, open } = closingAmounts(balance);
  if (!partner || partner.status === "closed" || (lost === 0 && open === 0)) return null;
  return { partnerBalance: fromPiastres(lost), openWithdrawal: fromPiastres(open) };
}
