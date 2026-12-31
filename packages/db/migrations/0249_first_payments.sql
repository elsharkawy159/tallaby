-- 0249_first_payments.sql: each merchant's first real payment, and the waiting time
-- of the bonus credits it makes (ROADMAP.md F-202d,
-- docs/superpowers/specs/2026-12-30-sales-platform-design.md sections 7 and 14).
--
--   1. sales_settings: one row. The smallest first payment that counts (EGP 300), the
--      days a payment waits before its credit is approved (14), and
--      `first_payments_since`, the time this first ran. A second run never moves it.
--      sales_payment_minimums: every smallest first payment there was, and since when.
--      A payment is judged by the one in force when the wallet was credited, for good.
--   2. merchant_first_payments: one row per merchant account, for good. Only a
--      `rewardable` one can credit an employee.
--   3. sales_credits.flag: why only an admin may decide a waiting credit.
--   4. History: every merchant with a real payment from before `first_payments_since`
--      gets a row that is not rewardable, so an old customer never counts as new. It is
--      their first payment of at least EGP 300 or, when none reached it, their first.
--
-- A payment is a succeeded top-up. Those of Tallaby's own account and of the test
-- accounts are not payments. The test accounts are only in the apps' environment
-- (TOP_UP_TEST_ACCOUNTS), so give the same list here:
--   SET LOCAL tallaby.top_up_test_accounts = 'one@example.com,two@example.com';
-- first in the same transaction. Without it they get a row too, never a rewardable one.
--
-- Payments confirmed while this runs, or before the new code is live, are added by the
-- daily repair (sales/first-payment.server.ts), by the same rules.
--
-- Changes no top-up, wallet or commission, and locks no table that a payment or a page
-- needs. Must be on production BEFORE the deploy of its code, right after 0248. The code
-- live today works with it. Idempotent. The new tables are server-only: RLS on, no
-- policies, nothing granted to anon or authenticated. No foreign keys: a payment never
-- waits for somebody else's row, and a deleted merchant changes nothing here.
--
-- Run it as ONE transaction (it refuses anything else, changing nothing):
--   psql -1 -v ON_ERROR_STOP=1 -f 0249_first_payments.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code):
--   DROP TABLE public.merchant_first_payments, public.sales_payment_minimums, public.sales_settings;
--   ALTER TABLE public.sales_credits DROP COLUMN flag;

SET LOCAL lock_timeout = '5s';

-- All or nothing, as in 0242: run statement by statement, a stop below would
-- leave the later statements running, so this ends the connection instead.
SET LOCAL tallaby.one_transaction = '0249';
DO $$
BEGIN
  IF current_setting('tallaby.one_transaction', true) IS DISTINCT FROM '0249' THEN
    RAISE WARNING '0249: not one transaction, nothing was changed; run it with psql -1 -v ON_ERROR_STOP=1 -f <file>';
    PERFORM pg_terminate_backend(pg_backend_pid());
    PERFORM pg_sleep(5);
  END IF;
END $$;

-- ── 1. Settings ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sales_settings (
  id boolean PRIMARY KEY DEFAULT true,
  -- EGP, now. Payments are judged by sales_payment_minimums, never by this.
  first_payment_min numeric(10,2) NOT NULL DEFAULT '300',
  validation_days smallint NOT NULL DEFAULT 14,
  -- Payments from this moment on can credit an employee.
  first_payments_since timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  CONSTRAINT sales_settings_one_row_check CHECK (id),
  CONSTRAINT sales_settings_first_payment_min_check CHECK (first_payment_min >= 0.01),
  CONSTRAINT sales_settings_validation_days_check CHECK (validation_days BETWEEN 0 AND 90)
);
INSERT INTO public.sales_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.sales_payment_minimums (
  starts_at timestamptz PRIMARY KEY,
  -- EGP.
  amount numeric(10,2) NOT NULL,
  set_by uuid,
  CONSTRAINT sales_payment_minimums_amount_check CHECK (amount >= 0.01)
);
INSERT INTO public.sales_payment_minimums (starts_at, amount) VALUES ('-infinity', 300) ON CONFLICT (starts_at) DO NOTHING;

-- ── 2. First payments ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.merchant_first_payments (
  -- sellers.id, plain.
  merchant_account_id uuid PRIMARY KEY,
  -- The store's name when this was saved.
  merchant_name text NOT NULL,
  -- The EGP paid.
  amount numeric(10,2) NOT NULL,
  -- subscription: the payment bought a plan.
  kind text NOT NULL,
  -- When the wallet was credited.
  credited_at timestamptz NOT NULL,
  -- seller_wallet_top_ups.id, plain.
  top_up_id uuid NOT NULL,
  -- False: the merchant had paid before `first_payments_since`.
  rewardable boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT merchant_first_payments_top_up_key UNIQUE (top_up_id),
  CONSTRAINT merchant_first_payments_amount_check CHECK (amount > 0),
  CONSTRAINT merchant_first_payments_kind_check CHECK (kind IN ('top_up', 'subscription'))
);

CREATE INDEX IF NOT EXISTS merchant_first_payments_credited_idx ON public.merchant_first_payments (credited_at);

-- ── 3. Credits only an admin may decide ──────────────────────────────────
-- account_deletion: the merchant deleted the account, or asked to.
-- reopened: an admin took a decision back.
-- One rejected only because the working days changed keeps its flag, for when it comes back.
ALTER TABLE public.sales_credits ADD COLUMN IF NOT EXISTS flag text;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_credits_flag_check' AND conrelid = 'public.sales_credits'::regclass) THEN
    ALTER TABLE public.sales_credits ADD CONSTRAINT sales_credits_flag_check
      CHECK (flag IS NULL OR (flag IN ('account_deletion', 'reopened') AND (state = 'pending' OR outside_days)));
  END IF;
END $$;
-- The daily approval reads the waiting ones.
CREATE INDEX IF NOT EXISTS sales_credits_pending_idx ON public.sales_credits (event_at) WHERE state = 'pending';

-- ── Server-only ──────────────────────────────────────────────────────────
DO $$
DECLARE
  item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['sales_settings', 'sales_payment_minimums', 'merchant_first_payments'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', item);
  END LOOP;
END $$;

-- ── 4. Everybody who paid before ─────────────────────────────────────────
-- The same rule as `firstPayments` in sales/first-payment.server.ts; a test compares them.
INSERT INTO public.merchant_first_payments (merchant_account_id, merchant_name, amount, kind, credited_at, top_up_id, rewardable)
SELECT DISTINCT ON (t.seller_id)
  t.seller_id,
  coalesce(
    (SELECT st.name FROM public.stores st WHERE st.seller_id = s.id AND st.deleted_at IS NULL ORDER BY st.is_primary DESC, st.created_at ASC LIMIT 1),
    nullif(btrim(s.display_name), ''),
    s.business_name),
  t.amount,
  CASE WHEN t.metadata #>> '{plan,plan}' IN ('basic', 'pro') THEN 'subscription' ELSE 'top_up' END,
  paid.at,
  t.id,
  false
FROM public.seller_wallet_top_ups t
JOIN public.sellers s ON s.id = t.seller_id
CROSS JOIN public.sales_settings settings
LEFT JOIN public.wallet_transactions w ON w.id = t.transaction_id
CROSS JOIN LATERAL (SELECT coalesce(w.created_at, t.created_at) AS at) paid
CROSS JOIN LATERAL (SELECT m.amount FROM public.sales_payment_minimums m WHERE m.starts_at <= paid.at ORDER BY m.starts_at DESC LIMIT 1) minimum
WHERE t.status = 'succeeded'
  AND paid.at < settings.first_payments_since
  AND NOT EXISTS (
    SELECT 1 FROM public.users u
     WHERE u.id = t.seller_id
       AND (lower(btrim(u.email)) = 'seller@tallaby.com'
         OR lower(btrim(u.email)) IN (
           SELECT lower(btrim(email)) FROM unnest(string_to_array(coalesce(current_setting('tallaby.top_up_test_accounts', true), ''), ',')) email)))
ORDER BY t.seller_id, t.amount >= minimum.amount DESC, paid.at, t.id
ON CONFLICT DO NOTHING;
