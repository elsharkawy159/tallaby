// Deliberately NOT "use server": read by Server Components only, after the
// page's own admin guard (as relations.server.ts).

import { cache } from "react";
import { db, eq, sellers, sql, users } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { isUuid } from "@workspace/lib/admin";
import { sellerTrialStatus, type SellerTrialStatus } from "../../sellers/seller-trial.lib";
import {
  billingLiveSql,
  sellerActivatedSql,
  sellerPendingManualTopUpSql,
  sellersTrialColumns,
} from "../../sellers/seller-trial.query";
import type { AccountRelations } from "./relations.server";
import { storeLive, type StoreLive } from "./store-live.lib";

/** One seller's trial before a top-up, read as the sellers list reads it. Null when the read fails; nothing is cached. */
export const getSellerTrial = cache(async (sellerId: string): Promise<SellerTrialStatus | null> => {
  if (!isUuid(sellerId)) return null;
  try {
    const [row] = await db
      .select({
        createdAt: sellers.createdAt,
        billingLive: sql<boolean>`${billingLiveSql}`,
        activated: sql<boolean>`${sellerActivatedSql(sellersTrialColumns)}`,
        hasPendingManualTopUp: sql<boolean>`${sellerPendingManualTopUpSql(sellers.id)}`,
      })
      .from(sellers)
      // The join keeps the table name on the outer columns inside the sub-selects (outer-column.test.ts).
      .innerJoin(users, eq(users.id, sellers.id))
      .where(eq(sellers.id, sellerId))
      .limit(1);
    if (!row) return null;
    return sellerTrialStatus({
      billingLive: row.billingLive === true,
      activated: row.activated === true,
      hasPendingManualTopUp: row.hasPendingManualTopUp === true,
      createdAt: row.createdAt,
    });
  } catch (error) {
    logServerError("admin", "seller trial read failed", { sellerId }, error);
    return null;
  }
});

/**
 * Which of a seller's switched-off sites an admin switched off. Unpublishing
 * leaves `last_published_at` alone, so an admin's unpublish newer than it is
 * the one in force. Null when the read fails.
 */
const getSwitchedOffByAdmin = cache(async (sellerId: string): Promise<Set<string> | null> => {
  try {
    const rows = await db.execute<{ id: string }>(sql`
      SELECT st.id FROM stores st
      WHERE st.seller_id = ${sellerId} AND st.deleted_at IS NULL AND st.site_status = 'unpublished'
        AND EXISTS (
          SELECT 1 FROM admin_audit_log a
          WHERE a.store_id = st.id AND a.action IN ('unpublish_store', 'unpublish_store_site')
            AND a.created_at >= coalesce(st.last_published_at, st.created_at)
        )
    `);
    return new Set([...rows].map((row) => row.id));
  } catch (error) {
    logServerError("admin", "switched-off stores read failed", { sellerId }, error);
    return null;
  }
});

export type SellerStanding = {
  trial: SellerTrialStatus | null;
  /** Live or offline, and why, per store id. */
  live: Map<string, StoreLive>;
};

/** Whether each store of this account is live. Reads who switched a site off only when one is. */
export async function getSellerStanding(account: AccountRelations): Promise<SellerStanding> {
  const { seller, stores } = account;
  if (!seller) return { trial: null, live: new Map() };
  const [trial, byAdmin] = await Promise.all([
    getSellerTrial(seller.id),
    stores.some((store) => store.siteStatus === "unpublished") ? getSwitchedOffByAdmin(seller.id) : null,
  ]);
  return {
    trial,
    live: new Map(
      stores.map((store) => [
        store.id,
        storeLive({
          status: store.status,
          siteStatus: store.siteStatus,
          sellerStatus: seller.status,
          trial,
          switchedOffBy: byAdmin ? (byAdmin.has(store.id) ? "admin" : "seller") : null,
        }),
      ]),
    ),
  };
}
