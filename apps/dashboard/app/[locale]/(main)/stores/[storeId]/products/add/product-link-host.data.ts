import { db, sellerCustomDomains } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { customDomainPublicHostSql } from "@workspace/lib/storefront/server";

/**
 * The store's live custom domain (e.g. faster-egy.com), shown in the product
 * form's link preview instead of the Tallaby host. A seller has at most one
 * (unique on seller_id), connected to one store: only that store's form shows
 * it (a staff member of another store of the owner never sees it). Always
 * filtered by the checked seller and store.
 */
export async function loadProductLinkHost(sellerId: string, storeId: string): Promise<string | null> {
  const [row] = await db
    .select({ domain: customDomainPublicHostSql() })
    .from(sellerCustomDomains)
    .where(
      and(
        eq(sellerCustomDomains.sellerId, sellerId),
        eq(sellerCustomDomains.storeId, storeId),
        eq(sellerCustomDomains.status, "active"),
      ),
    )
    .limit(1);
  return row?.domain ?? null;
}
