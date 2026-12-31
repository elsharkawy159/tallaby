import { sql, type SQL } from "drizzle-orm";
import { parseSetupMarks, type StoreSetupFlags } from "./store-setup.lib";

/**
 * The store setup flags as SQL columns (store-setup.lib.ts), for a query over
 * `sellers s` and `stores st` where `st` is one of `s`'s stores. Moved here
 * unchanged from the dashboard home (home.queries.ts) so the home and the setup
 * reminder emails (F-94) read the same rule. `productScope` narrows the product
 * check to the store (`productInStore`/`productInStoreOf`, appended after
 * `p.status = 'active'`); an empty SQL keeps the whole account.
 */
export const storeSetupFlagColumns = (productScope: SQL) => sql`
      EXISTS (SELECT 1 FROM products p WHERE p.seller_id = s.id AND p.status = 'active'${productScope}) AS setup_product,
      -- st is already limited to this seller (join below), so st.id scopes the child rows.
      -- Same rule as storeTemplateChosen (@workspace/lib): the Classic placeholder drafts are not a choice.
      coalesce(st.first_published_at IS NOT NULL OR st.site_status IN ('published', 'unpublished')
        OR EXISTS (SELECT 1 FROM template_installs ti WHERE ti.store_id = st.id AND ti.undone_at IS NULL), false) AS setup_template,
      -- The latest live install is the signup preset (Tallaby Classic, written with no installed_by; CLAUDE.md rule 12).
      coalesce((SELECT ti.installed_by IS NULL FROM template_installs ti WHERE ti.store_id = st.id AND ti.undone_at IS NULL
        ORDER BY ti.installed_at DESC LIMIT 1), false) AS setup_template_preset,
      -- Brand identity: a logo, or the design system saved after the latest template install
      -- (an install rewrites the design system in the same transaction, so it is not "after").
      coalesce(nullif(st.logo_url, '') IS NOT NULL
        OR EXISTS (SELECT 1 FROM store_design_systems ds WHERE ds.store_id = st.id
          AND ds.updated_at > (SELECT max(ti.installed_at) FROM template_installs ti
            WHERE ti.store_id = st.id AND ti.undone_at IS NULL)), false) AS setup_brand,
      -- Delivery is set (the "delivery" step, F-145a): saved shipping settings, a delivery zone, a chosen delivery
      -- way (settings.shippingMode, shipping-mode.lib.ts) or a connected shipping company (storeHasCarrier's rule).
      coalesce(st.settings ? 'shipping'
        OR st.settings ->> 'shippingMode' IN ('self', 'company')
        OR EXISTS (SELECT 1 FROM store_shipping_zones z WHERE z.store_id = st.id)
        OR EXISTS (SELECT 1 FROM store_integrations si WHERE si.store_id = st.id AND si.seller_id = s.id
          AND si.provider IN ('bosta', 'wassalha', 'shipblu') AND si.status <> 'disconnected'), false) AS setup_shipping,
      -- Every store takes payments from the start (owner, 2026-11-17): with no saved settings.payments
      -- checkout offers cash on delivery (parseStorePayments falls back to defaultStorePayments), and a saved
      -- one always keeps a method on (storePaymentsSchema: last_method). So this is "the store exists";
      -- nothing is written to mark it (store-setup.server.test.ts pins the checkout default).
      (st.id IS NOT NULL) AS setup_payments,
      coalesce(st.site_status = 'published', false) AS setup_publish,
      -- Optional steps (owner, 2026-11-27). An active custom domain of this store.
      coalesce(EXISTS (SELECT 1 FROM seller_custom_domains cd
        WHERE cd.store_id = st.id AND cd.seller_id = s.id AND cd.status = 'active'), false) AS setup_domain,
      -- The store's own SEO title or description (updateStoreSeo removes an empty field);
      -- googleSiteVerification (Apps › Google Search Console) doesn't count.
      coalesce(nullif(btrim(st.seo ->> 'titleTemplate'), '') IS NOT NULL
        OR nullif(btrim(st.seo ->> 'description'), '') IS NOT NULL, false) AS setup_seo,
      -- Account level: a paid top-up, the same rule as hasTopUp in billing/order-lock.server.ts.
      (EXISTS (SELECT 1 FROM seller_wallet_top_ups wtu WHERE wtu.seller_id = s.id AND wtu.status = 'succeeded')
        OR EXISTS (SELECT 1 FROM wallet_transactions wtx WHERE wtx.seller_id = s.id AND wtx.type = 'top_up')) AS setup_wallet,
      -- A store wallet above 0 hides the wallet step (owner, 2026-11-28). seller_wallet holds the ledger's
      -- balance; sellers.wallet_balance is its mirror, read only when the seller has no wallet row yet.
      (coalesce((SELECT w.balance FROM seller_wallet w WHERE w.seller_id = s.id), s.wallet_balance, 0) > 0) AS setup_wallet_funded,
      -- Steps the seller marked done by hand (seller_metrics.setupMarkedDone: the store's id, or 'account' for the wallet).
      s.seller_metrics -> 'setupMarkedDone' -> (st.id::text) AS setup_marked_store,
      s.seller_metrics -> 'setupMarkedDone' -> 'account' AS setup_marked_account
`;

export const toStoreSetupFlags = (row: Record<string, unknown>): StoreSetupFlags => ({
  template: Boolean(row.setup_template),
  templatePreset: Boolean(row.setup_template_preset),
  brand: Boolean(row.setup_brand),
  product: Boolean(row.setup_product),
  publish: Boolean(row.setup_publish),
  shipping: Boolean(row.setup_shipping),
  payments: Boolean(row.setup_payments),
  domain: Boolean(row.setup_domain),
  seo: Boolean(row.setup_seo),
  wallet: Boolean(row.setup_wallet),
  walletFunded: Boolean(row.setup_wallet_funded),
  // The wallet's mark is the account's; a store's list never marks it.
  marked: [
    ...parseSetupMarks(row.setup_marked_store).filter((key) => key !== "wallet"),
    ...parseSetupMarks(row.setup_marked_account).filter((key) => key === "wallet"),
  ],
});
