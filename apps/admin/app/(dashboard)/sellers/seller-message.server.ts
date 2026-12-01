import { db, sql } from "@workspace/db";
import { isProActive } from "@workspace/lib/billing";
import { getBillingState } from "@workspace/lib/billing/server";
import { storeUrl } from "@workspace/lib/storefront";
import { customDomainPublicHostRawSql } from "@workspace/lib/storefront/server";
import {
  buildSellerWhatsAppMessage,
  dialectFor,
  resolveMessageCountry,
  sellerMessageActivation,
  sellerMessageOffline,
  sellerMessageSteps,
} from "./seller-message.lib";
import { sellerHadPositiveBalanceSql, sellerHasTopUpSql, sellerPendingManualTopUpSql } from "./seller-trial.query";

/**
 * Server side of the Admin → seller WhatsApp message (seller-message.lib.ts):
 * the per-seller facts in one batched query, and the billing state read once per call.
 * Server-only (not a server action): callers are Admin loaders that already
 * checked the admin session. Never throws; a seller without facts gets no
 * entry, and the caller falls back to the plain welcome message.
 */

/** Seller ids per query: keeps an export of thousands of sellers to a few round trips. */
const CHUNK = 500;

type FactsRow = {
  id: string;
  business_name: string;
  created_at: string | null;
  owner_name: string | null;
  owner_phone: string | null;
  support_phone: string | null;
  plan: string | null;
  plan_expires_at: string | null;
  plan_grace_until: string | null;
  store_name: string | null;
  store_currency: string | null;
  store_subdomain: string | null;
  store_site_status: string | null;
  store_custom_domain: string | null;
  template_chosen: boolean;
  has_active_product: boolean;
  identity_set: boolean;
  has_top_up: boolean;
  had_positive_balance: boolean;
  has_pending_top_up: boolean;
};

/**
 * One row per seller. "Template chosen" is storeTemplateChosen
 * (packages/lib/src/store-sites/template-choice.server.ts) over any live store;
 * "Identity set" is the dashboard checklist's identity step (setup_brand in
 * packages/lib/src/sellers/store-setup.server.ts) on the primary store;
 * the activation columns are getOrderLock's (billing/order-lock.server.ts).
 */
async function loadFacts(sellerIds: string[]): Promise<FactsRow[]> {
  const ids = sql.join(sellerIds.map((id) => sql`${id}::uuid`), sql`, `);
  const result = await db.execute<FactsRow>(sql`
    SELECT
      s.id,
      s.business_name,
      s.created_at::text AS created_at,
      u.full_name AS owner_name,
      u.phone AS owner_phone,
      s.support_phone,
      s.plan,
      s.plan_expires_at::text AS plan_expires_at,
      s.plan_grace_until::text AS plan_grace_until,
      ps.name AS store_name,
      ps.settings->>'currency' AS store_currency,
      ps.subdomain AS store_subdomain,
      ps.site_status AS store_site_status,
      (SELECT ${customDomainPublicHostRawSql("d")} FROM seller_custom_domains d
        WHERE d.store_id = ps.id AND d.status = 'active' LIMIT 1) AS store_custom_domain,
      EXISTS (
        SELECT 1 FROM stores st
        WHERE st.seller_id = s.id AND st.deleted_at IS NULL
          AND (st.first_published_at IS NOT NULL
            OR st.site_status IN ('published', 'unpublished')
            OR EXISTS (SELECT 1 FROM template_installs ti WHERE ti.store_id = st.id AND ti.undone_at IS NULL))
      ) AS template_chosen,
      EXISTS (
        SELECT 1 FROM products p
        WHERE p.seller_id = s.id AND p.status = 'active' AND p.deleted_at IS NULL
      ) AS has_active_product,
      coalesce(nullif(ps.logo_url, '') IS NOT NULL
        OR EXISTS (SELECT 1 FROM store_design_systems ds WHERE ds.store_id = ps.id
          AND ds.updated_at > (SELECT max(ti.installed_at) FROM template_installs ti
            WHERE ti.store_id = ps.id AND ti.undone_at IS NULL)), false) AS identity_set,
      ${sellerHasTopUpSql(sql`s.id`)} AS has_top_up,
      ${sellerHadPositiveBalanceSql(sql`s.id`)} AS had_positive_balance,
      ${sellerPendingManualTopUpSql(sql`s.id`)} AS has_pending_top_up
    FROM sellers s
    LEFT JOIN users u ON u.id = s.id
    LEFT JOIN LATERAL (
      SELECT st.id, st.name, st.settings, st.subdomain, st.site_status, st.logo_url FROM stores st
      WHERE st.seller_id = s.id AND st.deleted_at IS NULL
      ORDER BY st.is_primary DESC, st.created_at ASC
      LIMIT 1
    ) ps ON true
    WHERE s.id IN (${ids})
  `);
  return Array.isArray(result) ? result : ((result as { rows?: FactsRow[] }).rows ?? []);
}

/**
 * The WhatsApp message for each seller, keyed by seller id. Reads the billing
 * state once: the activation rule needs the USD switch, and the message asks for
 * a top-up only when the seller's stores are offline for billing (owner, 2026-12-01).
 */
export async function getSellerWhatsAppMessages(sellerIds: string[]): Promise<Map<string, string>> {
  const messages = new Map<string, string>();
  const unique = [...new Set(sellerIds)];
  if (!unique.length) return messages;
  try {
    const billing = await getBillingState().catch(() => null);
    const now = new Date();
    const dashboardUrl = process.env.DASHBOARD_URL?.replace(/\/$/, "");
    const walletUrl = dashboardUrl ? `${dashboardUrl}/wallet` : null;
    const rows: FactsRow[] = [];
    // Sequential: the serverless DB pool is small.
    for (let i = 0; i < unique.length; i += CHUNK) rows.push(...(await loadFacts(unique.slice(i, i + CHUNK))));

    for (const row of rows) {
      const country = resolveMessageCountry({
        storeCurrency: row.store_currency,
        phones: [row.owner_phone, row.support_phone],
      });
      const isPro = isProActive({
        plan: row.plan,
        planExpiresAt: row.plan_expires_at,
        planGraceUntil: row.plan_grace_until,
      });
      const activation = sellerMessageActivation({
        // No billing state: treat as before the switch, so no top-up is mentioned by mistake.
        usdLive: billing?.usdLive === true,
        isPro,
        hasTopUp: row.has_top_up,
        hasHadPositiveBalance: row.had_positive_balance,
        hasPendingTopUp: row.has_pending_top_up,
      });
      messages.set(
        row.id,
        buildSellerWhatsAppMessage({
          dialect: dialectFor(country),
          ownerName: row.owner_name,
          storeName: row.store_name?.trim() || row.business_name,
          // Only a published website is public (an unpublished one shows the offline page).
          storeLink:
            row.store_site_status === "published" && row.store_subdomain
              ? storeUrl(row.store_subdomain, row.store_custom_domain)
              : null,
          steps: sellerMessageSteps({
            hasActiveProduct: row.has_active_product,
            templateChosen: row.template_chosen,
            identitySet: row.identity_set,
          }),
          activation,
          offline: sellerMessageOffline({ activation, sellerCreatedAt: row.created_at, at: now }),
          walletUrl,
          now,
        }),
      );
    }
  } catch (error) {
    console.error("[sellers] WhatsApp messages failed", error);
  }
  return messages;
}
