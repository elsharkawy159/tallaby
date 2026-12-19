// Deliberately NOT "use server": nothing here is invoked from the client.
// That directive turns every export into a callable Server Action endpoint and
// forces each call through the Action serialization path; this module is read
// only by the Server Component in sidebar.data.tsx, so a plain async function
// is both cheaper and a smaller surface.

import { cache } from "react";
import { db } from "@workspace/db";
import {
  users,
  orders,
  products,
  sellers,
  carts,
  cartItems,
  sellerWalletTopUps,
  storeAppRequests,
  themeRequests,
  mediaBuyers,
  mediaBuyerReports,
  sellerFulfillmentServices,
  adCampaignRequests,
  storeIntegrations,
  sellerCustomDomains,
} from "@workspace/db";
import { sql } from "drizzle-orm";
import { tallabyPayQueueCount } from "@workspace/lib/tallaby-pay";
import { getTallabyPayQueueCounts } from "@workspace/lib/tallaby-pay/server";
import { getAdminUser } from "@/actions/auth";
import {
  EMPTY_SIDEBAR_COUNTS,
  type SidebarCounts,
} from "./sidebar.types";

/**
 * Admin work-queue counts, shared by the sidebar badges and the home action
 * centre. React `cache()` makes both read one result per request.
 */
export const getSidebarCounts = cache(async function getSidebarCounts(): Promise<SidebarCounts> {
  try {
    await getAdminUser();

    // One round-trip instead of parallel counts (avoids pooler stampede).
    // "Today" is the Cairo calendar day, not the server's UTC day.
    const result = await db.execute(sql`
      SELECT
        (SELECT count(*)::int FROM ${users}
          WHERE ${users.isGuest} = false
            AND ${users.role} = 'customer'
            AND NOT EXISTS (SELECT 1 FROM ${sellers} WHERE ${sellers.id} = ${users.id})
            AND ${users.createdAt} >= (date_trunc('day', now() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo')
        ) AS new_customers,
        (SELECT count(*)::int FROM ${sellers}
          WHERE ${sellers.createdAt} >= (date_trunc('day', now() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo')
        ) AS new_sellers,
        (SELECT count(*)::int FROM ${carts}
          WHERE ${carts.status} = 'active'
            AND ${carts.reminderSentAt} IS NULL
            AND EXISTS (
              SELECT 1 FROM ${cartItems}
              WHERE ${cartItems.cartId} = ${carts.id} AND ${cartItems.quantity} > 0
            )
        ) AS unreminded_carts,
        (SELECT count(*)::int FROM ${orders} WHERE ${orders.status} = 'pending') AS pending_orders,
        (SELECT count(*)::int FROM ${products} WHERE ${products.status} = 'pending') AS pending_products,
        (SELECT count(*)::int FROM ${sellers} WHERE ${sellers.status} = 'pending') AS pending_sellers,
        (SELECT count(*)::int FROM ${sellerWalletTopUps}
          WHERE ${sellerWalletTopUps.status} = 'pending'
            AND ${sellerWalletTopUps.provider} IN ('instapay', 'vodafone_cash', 'e_cash', 'orange_cash', 'we_pay')
        ) AS pending_store_top_ups,
        (SELECT count(*)::int FROM ${storeAppRequests} WHERE ${storeAppRequests.status} = 'requested') AS pending_app_requests,
        (SELECT count(*)::int FROM ${themeRequests} WHERE ${themeRequests.status} = 'new') AS new_theme_requests,
        (SELECT count(DISTINCT ${sellerFulfillmentServices.sellerId})::int FROM ${sellerFulfillmentServices}
          WHERE ${sellerFulfillmentServices.status} IN ('requested', 'under_review', 'awaiting_agreement')
        ) AS fulfillment_open_sellers,
        (SELECT count(*)::int FROM ${adCampaignRequests} WHERE ${adCampaignRequests.status} = 'pending') AS pending_ad_requests,
        (SELECT count(*)::int FROM ${storeIntegrations} WHERE ${storeIntegrations.status} = 'error') AS integration_errors,
        (SELECT count(*)::int FROM ${sellerCustomDomains} WHERE ${sellerCustomDomains.status} = 'failed') AS failing_domains
    `);

    const rows = Array.isArray(result)
      ? result
      : ((result as { rows?: Array<Record<string, unknown>> }).rows ?? []);
    const row = (rows[0] ?? {}) as Record<string, unknown>;

    // Its own statement, after the one above: a database without 0175 loses only this badge.
    let tallabyPayQueue = 0;
    try {
      tallabyPayQueue = tallabyPayQueueCount(await getTallabyPayQueueCounts());
    } catch (error) {
      console.error("Error fetching Tallaby Pay queue counts:", error);
    }

    // Its own statement: a database without 0215 loses only this badge.
    let mediaBuyersToReview = 0;
    try {
      const result = await db.execute(sql`
        SELECT
          (SELECT count(*)::int FROM ${mediaBuyers} WHERE ${mediaBuyers.status} = 'pending')
          + (SELECT count(*)::int FROM ${mediaBuyerReports} WHERE ${mediaBuyerReports.status} = 'open') AS total
      `);
      const rows = Array.isArray(result)
        ? result
        : ((result as { rows?: Array<Record<string, unknown>> }).rows ?? []);
      mediaBuyersToReview = Number((rows[0] as Record<string, unknown> | undefined)?.total ?? 0);
    } catch (error) {
      console.error("Error fetching media buyer counts:", error);
    }

    return {
      newCustomers: Number(row.new_customers ?? 0),
      newSellers: Number(row.new_sellers ?? 0),
      unremindedCarts: Number(row.unreminded_carts ?? 0),
      pendingOrders: Number(row.pending_orders ?? 0),
      pendingProducts: Number(row.pending_products ?? 0),
      pendingSellers: Number(row.pending_sellers ?? 0),
      pendingStoreTopUps: Number(row.pending_store_top_ups ?? 0),
      pendingAppRequests: Number(row.pending_app_requests ?? 0),
      newThemeRequests: Number(row.new_theme_requests ?? 0),
      mediaBuyersToReview,
      fulfillmentOpenSellers: Number(row.fulfillment_open_sellers ?? 0),
      pendingAdRequests: Number(row.pending_ad_requests ?? 0),
      integrationErrors: Number(row.integration_errors ?? 0),
      failingDomains: Number(row.failing_domains ?? 0),
      tallabyPayQueue,
    };
  } catch (error) {
    console.error("Error fetching sidebar counts:", error);
    return EMPTY_SIDEBAR_COUNTS;
  }
});
