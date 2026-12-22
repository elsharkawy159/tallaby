-- USD wallets back to EGP: read-only checks AFTER billing_switch_to_egp ran
-- (docs/plans/egp-pricing.md P3). Every `bad` column must be 0.
--
--   psql "$DATABASE_URL" -f packages/db/scripts/egp-conversion-verify.sql
--
-- Runs in a READ ONLY transaction that is rolled back; it changes nothing.
-- Result 7 is information (what was converted), not a pass/fail check.

BEGIN READ ONLY;
SET LOCAL statement_timeout = '120s';

SELECT 'no wallet left in USD' AS check_name, count(*) AS bad
FROM public.seller_wallet WHERE currency <> 'EGP'
UNION ALL
SELECT 'sellers.wallet_balance equals seller_wallet.balance', count(*)
FROM public.seller_wallet w JOIN public.sellers s ON s.id = w.seller_id WHERE s.wallet_balance <> w.balance
UNION ALL
SELECT 'conversion happened once and recorded', CASE WHEN b.egp_converted_at IS NOT NULL AND b.egp_conversion_rate IS NOT NULL THEN 0 ELSE 1 END
FROM public.billing_settings b
UNION ALL
SELECT 'new wallets start in EGP', CASE WHEN public.billing_wallet_currency() = 'EGP' THEN 0 ELSE 1 END
UNION ALL
-- Each seller has either no conversion rows or exactly one USD zero-out and one EGP opening row.
SELECT 'one egp_conversion pair per converted wallet', count(*) FROM (
  SELECT t.seller_id
  FROM public.wallet_transactions t
  WHERE t.reference_type = 'egp_conversion'
  GROUP BY t.seller_id
  HAVING count(*) FILTER (WHERE t.currency = 'USD' AND t.reference_id = t.seller_id::text || ':usd') <> 1
      OR count(*) FILTER (WHERE t.currency = 'EGP' AND t.reference_id = t.seller_id::text || ':egp') <> 1
      OR count(*) <> 2
) x
UNION ALL
-- Pair math: USD row ends at 0, EGP row starts at 0, and the EGP row equals the USD balance at the stored rate.
SELECT 'pair math and rate', count(*) FROM (
  SELECT u.seller_id
  FROM public.wallet_transactions u
  JOIN public.wallet_transactions e ON e.seller_id = u.seller_id AND e.reference_type = 'egp_conversion' AND e.currency = 'EGP'
  CROSS JOIN public.billing_settings b
  WHERE u.reference_type = 'egp_conversion' AND u.currency = 'USD'
    AND (u.balance_after <> 0 OR e.balance_before <> 0
         OR e.amount <> round(u.balance_before * b.egp_conversion_rate, 2))
) x
UNION ALL
-- The conversion rows' totals: USD zero-outs cancel the USD that went in.
SELECT 'USD zero-outs net the USD balances to zero', count(*) FROM (
  SELECT 1
  WHERE (SELECT coalesce(sum(t.amount + t.balance_before), 0) FROM public.wallet_transactions t
          WHERE t.reference_type = 'egp_conversion' AND t.currency = 'USD') <> 0
) x
UNION ALL
-- Wallets whose balance differs from their EGP ledger total (the Admin wallets mismatch check).
SELECT 'ledger total equals balance (EGP entries)', count(*) FROM (
  SELECT w.seller_id
  FROM public.seller_wallet w
  WHERE w.balance <> (SELECT coalesce(sum(t.amount), 0) FROM public.wallet_transactions t
                       WHERE t.seller_id = w.seller_id AND coalesce(t.currency, 'EGP') = w.currency)
) x
UNION ALL
SELECT 'no pending top-up still carries a USD credit', count(*)
FROM public.seller_wallet_top_ups
WHERE status IN ('pending', 'processing') AND (credit_amount IS NOT NULL OR credit_currency IS NOT NULL OR exchange_rate IS NOT NULL)
UNION ALL
SELECT 'every active paid app install has price_piastres', count(*)
FROM public.store_app_installs WHERE uninstalled_at IS NULL AND pricing_model <> 'free' AND price_piastres IS NULL
UNION ALL
SELECT 'no open welcome gift above its wallet scale (amount > 0, debt within amount)', count(*)
FROM public.seller_welcome_gifts WHERE expired_at IS NULL AND (amount <= 0 OR debt_cleared > amount);

-- 7. Information: what the conversion wrote.
SELECT t.currency, count(*) AS rows, sum(t.amount) AS amount_total
FROM public.wallet_transactions t
WHERE t.reference_type = 'egp_conversion'
GROUP BY t.currency ORDER BY t.currency;

ROLLBACK;
