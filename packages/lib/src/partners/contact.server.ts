/**
 * The merchant's permission for the partner who invited them to see their phone number
 * (ROADMAP.md F-202d, 0254). Server-only. The seller id comes from the session. The partner's
 * list reads the column each time and nothing keeps a copy, so a no works at once.
 */
import { and, db, eq, sellers, sql } from "@workspace/db";

/** Null: no partner brought this merchant, so there is nothing to allow. */
export async function getPartnerContact(sellerId: string): Promise<{ allowed: boolean } | null> {
  const [seller] = await db
    .select({ partnerId: sellers.referredBySellerId, at: sellers.partnerContactConsentAt })
    .from(sellers)
    .where(eq(sellers.id, sellerId));
  return seller?.partnerId ? { allowed: seller.at !== null } : null;
}

/** False: nothing was saved, because no partner brought them. Taking a yes back always works. */
export async function setPartnerContact(sellerId: string, allowed: boolean): Promise<boolean> {
  const saved = await db
    .update(sellers)
    .set({ partnerContactConsentAt: allowed ? sql`coalesce(${sellers.partnerContactConsentAt}, now())` : null })
    .where(and(eq(sellers.id, sellerId), allowed ? sql`${sellers.referredBySellerId} IS NOT NULL` : undefined))
    .returning({ id: sellers.id });
  return saved.length > 0;
}
