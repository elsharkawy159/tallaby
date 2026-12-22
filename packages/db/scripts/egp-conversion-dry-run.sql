-- USD wallets back to EGP: read-only dry-run report (docs/plans/egp-pricing.md P3).
-- Show the owner the totals (result set 1) before billing_switch_to_egp is ever called.
--
-- Needs migration 0217 (the two preview functions). To rehearse 0217 itself with
-- no trace, run a copy whose last line says ROLLBACK instead of COMMIT:
--   sed 's/^COMMIT;$/ROLLBACK;/' packages/db/migrations/0217_egp_wallet.sql | psql "$DATABASE_URL"
-- (never wrap the real file in your own BEGIN: its COMMIT would commit).
-- Once 0217 is applied, run this report with the rate to try:
--
--   psql "$DATABASE_URL" -v rate=53.9007 -f packages/db/scripts/egp-conversion-dry-run.sql
--
-- (The Supabase SQL editor shows only the last result set; run each SELECT on its
-- own there, replacing :rate by the number.) Everything runs inside a READ ONLY
-- transaction that is rolled back, so nothing can change.
--
-- Result sets: 1 totals, 2 per wallet (largest first), 3 the rate sanity check
-- against the USD conversion, 4 wallets whose ledger and balance disagree today
-- (the conversion copies the balance, not the ledger, so fix these first),
-- 5 pending top-ups carrying a USD credit (they become EGP), 6 active paid
-- installs and the price they get.

BEGIN READ ONLY;
SET LOCAL statement_timeout = '120s';

-- 1. Totals
SELECT * FROM public.billing_egp_conversion_totals(:rate);

-- 2. Per wallet
SELECT p.seller_id, p.usd_balance, p.negative_limit_usd, p.egp_balance, p.egp_negative_limit
FROM public.billing_egp_conversion_preview(:rate) p
ORDER BY abs(p.usd_balance) DESC, p.seller_id;

-- 3. Rate and state of the switches
SELECT b.usd_live, b.usd_live_at, b.conversion_rate AS usd_switch_rate, :rate::numeric AS dry_run_rate,
       b.egp_converted_at, b.egp_conversion_rate, b.billing_live,
       public.billing_wallet_currency() AS new_wallet_currency
FROM public.billing_settings b;

-- 4. Ledger and balance disagree today (USD wallets): the ledger total in the
--    wallet's own currency should equal the balance.
SELECT w.seller_id, w.balance,
       (SELECT coalesce(sum(t.amount), 0) FROM public.wallet_transactions t
         WHERE t.seller_id = w.seller_id AND coalesce(t.currency, 'EGP') = w.currency) AS ledger_total,
       s.wallet_balance AS sellers_mirror
FROM public.seller_wallet w
JOIN public.sellers s ON s.id = w.seller_id
WHERE w.currency = 'USD'
  AND (w.balance <> (SELECT coalesce(sum(t.amount), 0) FROM public.wallet_transactions t
                      WHERE t.seller_id = w.seller_id AND coalesce(t.currency, 'EGP') = w.currency)
       OR s.wallet_balance <> w.balance);

-- 5. Pending top-ups that carry a USD credit
SELECT t.id, t.seller_id, t.status, t.provider, t.amount AS egp_paid, t.credit_amount, t.credit_currency,
       t.exchange_rate, t.tax_amount, t.created_at
FROM public.seller_wallet_top_ups t
WHERE t.status IN ('pending', 'processing')
  AND (t.credit_amount IS NOT NULL OR t.credit_currency IS NOT NULL OR t.exchange_rate IS NOT NULL OR t.tax_amount IS NOT NULL)
ORDER BY t.created_at;

-- 6. Active paid app installs and the EGP price they would get (piastres)
SELECT i.id, i.seller_id, i.store_id, i.app_key, i.pricing_model, i.price_usd_cents,
       CASE
         WHEN i.app_key = 'remove_branding' AND i.pricing_model = 'monthly' THEN 5000
         WHEN i.app_key = 'customer_notifications' AND i.pricing_model = 'per_order' THEN 50
         WHEN i.app_key = 'whatsapp' AND i.pricing_model = 'per_order' THEN 400
         ELSE (ceil(i.price_usd_cents * :rate::numeric / 50) * 50)::integer
       END AS price_piastres_after,
       i.price_piastres AS price_piastres_now
FROM public.store_app_installs i
WHERE i.uninstalled_at IS NULL AND i.pricing_model <> 'free'
ORDER BY i.app_key, i.seller_id;

ROLLBACK;
