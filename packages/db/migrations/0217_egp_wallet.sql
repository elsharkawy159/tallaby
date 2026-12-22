-- 0217_egp_wallet.sql (owner decision 2026-12-22, docs/plans/egp-pricing.md P3, §4 and §7)
--
-- Prepares the move of the store wallet, plans and app prices from USD back to EGP.
-- Applying this file ALONE changes no existing row except one: the one-time
-- backfill of billing_settings.billing_live from usd_live. Everything else is
-- additive or a function definition. The live USD code keeps working: it still
-- reads usd_live and the wallet currency, and nothing here changes either.
-- The conversion (billing_switch_to_egp) is DEFINED but never called by this file.
--
--   1. billing_settings.billing_live (billing is on; new code reads this instead
--      of usd_live), backfilled once from usd_live, plus egp_converted_at and
--      egp_conversion_rate (set by the conversion, NULL until then).
--   2. store_app_installs.price_piastres (nullable, guarded CHECK mirroring 0139's).
--      price_usd_cents stays. The backfill happens inside the conversion.
--   3. billing_egp_conversion_preview(rate) and billing_egp_conversion_totals(rate):
--      STABLE, read-only, for the dry run (packages/db/scripts/egp-conversion-dry-run.sql).
--   4. billing_switch_to_egp(rate): the one-way conversion, mirror of
--      billing_switch_to_usd (0136). Refuses a second run and an implausible rate.
--      Runs in the CALLER's transaction. Wallets and ledger are converted at the
--      rate (round half away from zero to piastres), pending top-ups lose their
--      USD credit columns, open gifts and active paid app installs are converted,
--      billing_wallet_currency() returns 'EGP' afterwards, and it asserts the
--      result before returning (any failed assertion aborts everything).
--   5. notify_seller_first_order_top_up (0159) re-created without usd_live or
--      currency = 'USD', only when the live body is still 0159's.
--
-- Apply order (plan P5): rolled-back dry run, then apply this file, THEN in one
-- maintenance window call billing_switch_to_egp and deploy the EGP-only code
-- together (an EGP-only build cannot post to a USD wallet, and the USD build
-- cannot post to an EGP wallet). NOT applied anywhere yet; production needs
-- the owner's approval (CLAUDE.md rules 4, 6, 7). Take a backup of seller_wallet,
-- wallet_transactions and seller_wallet_top_ups before the conversion call.
--
-- Rollback of this file before the conversion: drop the four functions and the
-- new columns; restore notify_seller_first_order_top_up from 0159. After the
-- conversion there is no reverse function (like 0136).

BEGIN;

-- 0214/0216 precedent: give up instead of queueing behind a stalled reader.
SET LOCAL lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- 1. billing_settings
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'billing_settings' AND column_name = 'billing_live'
  ) THEN
    ALTER TABLE public.billing_settings ADD COLUMN billing_live boolean NOT NULL DEFAULT false;
    -- Once: "billing is on" starts as whatever usd_live says today. A re-run finds
    -- the column and never overwrites a later admin change.
    UPDATE public.billing_settings SET billing_live = usd_live WHERE id;
  END IF;
END $$;

ALTER TABLE public.billing_settings
  ADD COLUMN IF NOT EXISTS egp_converted_at timestamptz,
  ADD COLUMN IF NOT EXISTS egp_conversion_rate numeric(12, 4);

-- ---------------------------------------------------------------------------
-- 2. store_app_installs.price_piastres
-- ---------------------------------------------------------------------------
ALTER TABLE public.store_app_installs
  ADD COLUMN IF NOT EXISTS price_piastres integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'store_app_installs_price_piastres_check' AND conrelid = 'public.store_app_installs'::regclass
  ) THEN
    -- Free: 0 (or not set). Paid: above 0 once set. Every row is NULL today, so it validates at once.
    ALTER TABLE public.store_app_installs ADD CONSTRAINT store_app_installs_price_piastres_check CHECK (
      price_piastres IS NULL
      OR (pricing_model = 'free' AND price_piastres = 0)
      OR (pricing_model <> 'free' AND price_piastres > 0)
    );
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Dry run: what the conversion would do at a rate (read-only)
-- ---------------------------------------------------------------------------
-- One row per USD wallet (zero balances included, so the count matches the
-- conversion). egp_* use the same rounding as the conversion.
CREATE OR REPLACE FUNCTION public.billing_egp_conversion_preview(p_rate numeric)
RETURNS TABLE (
  seller_id uuid,
  usd_balance numeric,
  negative_limit_usd numeric,
  egp_balance numeric,
  egp_negative_limit numeric
)
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
BEGIN
  IF p_rate IS NULL OR p_rate < 10 OR p_rate > 500 THEN
    RAISE EXCEPTION 'billing_egp_conversion_preview: rate % looks wrong', p_rate;
  END IF;
  RETURN QUERY
    SELECT w.seller_id,
           w.balance,
           w.negative_limit,
           round(w.balance * p_rate, 2),
           CASE WHEN w.negative_limit IS NULL THEN NULL ELSE round(w.negative_limit * p_rate, 2) END
      FROM public.seller_wallet w
     WHERE w.currency = 'USD'
     ORDER BY w.seller_id;
END;
$$;
REVOKE ALL ON FUNCTION public.billing_egp_conversion_preview(numeric) FROM PUBLIC, anon, authenticated;

-- One row of totals: wallets, sums (EGP sums add the per-wallet rounded values,
-- exactly what the conversion writes) and the other things the conversion touches.
CREATE OR REPLACE FUNCTION public.billing_egp_conversion_totals(p_rate numeric)
RETURNS TABLE (
  usd_wallets integer,
  usd_wallets_nonzero integer,
  usd_positive numeric,
  usd_negative numeric,
  usd_total numeric,
  egp_positive numeric,
  egp_negative numeric,
  egp_total numeric,
  wallets_already_egp integer,
  open_top_ups_usd_credit integer,
  open_top_ups_with_tax integer,
  open_welcome_gifts integer,
  installs_monthly integer,
  installs_per_order integer,
  installs_one_time integer,
  installs_usage integer,
  installs_unknown_price integer
)
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
BEGIN
  IF p_rate IS NULL OR p_rate < 10 OR p_rate > 500 THEN
    RAISE EXCEPTION 'billing_egp_conversion_totals: rate % looks wrong', p_rate;
  END IF;
  RETURN QUERY
    SELECT
      count(*)::integer,
      (count(*) FILTER (WHERE x.usd <> 0))::integer,
      coalesce(sum(x.usd) FILTER (WHERE x.usd > 0), 0),
      coalesce(sum(x.usd) FILTER (WHERE x.usd < 0), 0),
      coalesce(sum(x.usd), 0),
      coalesce(sum(x.egp) FILTER (WHERE x.egp > 0), 0),
      coalesce(sum(x.egp) FILTER (WHERE x.egp < 0), 0),
      coalesce(sum(x.egp), 0),
      (SELECT count(*) FROM public.seller_wallet e WHERE e.currency = 'EGP')::integer,
      (SELECT count(*) FROM public.seller_wallet_top_ups t
        WHERE t.status IN ('pending', 'processing')
          AND (t.credit_amount IS NOT NULL OR t.credit_currency IS NOT NULL OR t.exchange_rate IS NOT NULL))::integer,
      (SELECT count(*) FROM public.seller_wallet_top_ups t
        WHERE t.status IN ('pending', 'processing') AND coalesce(t.tax_amount, 0) > 0)::integer,
      (SELECT count(*) FROM public.seller_welcome_gifts g
        WHERE g.expired_at IS NULL
          AND g.seller_id IN (SELECT u.seller_id FROM public.seller_wallet u WHERE u.currency = 'USD'))::integer,
      (SELECT count(*) FROM public.store_app_installs i
        WHERE i.uninstalled_at IS NULL AND i.pricing_model = 'monthly')::integer,
      (SELECT count(*) FROM public.store_app_installs i
        WHERE i.uninstalled_at IS NULL AND i.pricing_model = 'per_order')::integer,
      (SELECT count(*) FROM public.store_app_installs i
        WHERE i.uninstalled_at IS NULL AND i.pricing_model = 'one_time')::integer,
      (SELECT count(*) FROM public.store_app_installs i
        WHERE i.uninstalled_at IS NULL AND i.pricing_model = 'usage')::integer,
      -- Paid installs the conversion prices from price_usd_cents (not one of the three known apps).
      (SELECT count(*) FROM public.store_app_installs i
        WHERE i.uninstalled_at IS NULL AND i.pricing_model <> 'free'
          AND NOT ((i.app_key = 'remove_branding' AND i.pricing_model = 'monthly')
                OR (i.app_key = 'customer_notifications' AND i.pricing_model = 'per_order')
                OR (i.app_key = 'whatsapp' AND i.pricing_model = 'per_order')))::integer
    FROM (
      SELECT w.balance AS usd, round(w.balance * p_rate, 2) AS egp
        FROM public.seller_wallet w
       WHERE w.currency = 'USD'
    ) x;
END;
$$;
REVOKE ALL ON FUNCTION public.billing_egp_conversion_totals(numeric) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. The one-way conversion
-- ---------------------------------------------------------------------------
-- p_rate is EGP per USD, no margin. Call it once, inside ONE transaction, in the
-- maintenance window (the caller should SET LOCAL lock_timeout first):
--   BEGIN; SET LOCAL lock_timeout = '10s'; SELECT * FROM billing_switch_to_egp(<rate>); COMMIT;
-- Ledger pairs per wallet with a non-zero balance (like 0136): reference_type
-- 'egp_conversion', reference_id '<seller id>:usd' (zero-out, USD) and
-- '<seller id>:egp' (opening, EGP). Two ids because wallet_transactions_reference_once
-- is unique on (seller, type, reference_type, reference_id), and both rows are 'adjustment'.
CREATE OR REPLACE FUNCTION public.billing_switch_to_egp(p_rate numeric)
RETURNS TABLE (
  wallets_converted integer,
  usd_total numeric,
  egp_total numeric,
  applied_rate numeric,
  top_ups_normalised integer,
  gifts_converted integer,
  installs_priced integer
)
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  w record;
  v_done timestamptz;
  v_egp numeric(10, 2);
  v_converted integer := 0;
  v_nonzero integer := 0;
  v_usd_total numeric := 0;
  v_egp_total numeric := 0;
  v_ids uuid[] := ARRAY[]::uuid[];
  v_tops integer := 0;
  v_gifts integer := 0;
  v_gifts_one integer := 0;
  v_installs integer := 0;
  v_check numeric;
  v_check_int integer;
BEGIN
  IF p_rate IS NULL OR p_rate < 10 OR p_rate > 500 THEN
    RAISE EXCEPTION 'billing_switch_to_egp: rate % looks wrong', p_rate;
  END IF;

  -- One run only. The row lock also stops a second caller from running at the same time.
  SELECT b.egp_converted_at INTO v_done FROM public.billing_settings b WHERE b.id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'billing_switch_to_egp: billing_settings row is missing';
  END IF;
  IF v_done IS NOT NULL THEN
    RAISE EXCEPTION 'billing_switch_to_egp: already converted at %', v_done;
  END IF;

  -- A pending top-up that carries tax would credit the tax as money once its USD
  -- credit is dropped. There should be none (no VAT is charged); resolve by hand first.
  IF EXISTS (
    SELECT 1 FROM public.seller_wallet_top_ups t
    WHERE t.status IN ('pending', 'processing') AND coalesce(t.tax_amount, 0) > 0
  ) THEN
    RAISE EXCEPTION 'billing_switch_to_egp: a pending top-up carries tax_amount; settle or cancel it first';
  END IF;

  -- Wallets, in a stable order (seller id), locked as they are read.
  FOR w IN
    SELECT sw.seller_id, sw.balance, sw.negative_limit
      FROM public.seller_wallet sw
     WHERE sw.currency = 'USD'
     ORDER BY sw.seller_id
       FOR UPDATE
  LOOP
    v_egp := round(w.balance * p_rate, 2);

    IF w.balance <> 0 THEN
      -- Zero out the USD side (balance_after = balance_before + amount = 0).
      INSERT INTO public.wallet_transactions
        (seller_id, type, amount, currency, description, reference_type, reference_id, balance_before, balance_after, metadata)
      VALUES
        (w.seller_id, 'adjustment', -w.balance, 'USD', 'Wallet moved to EGP', 'egp_conversion', w.seller_id::text || ':usd',
         w.balance, 0, jsonb_build_object('rate', p_rate, 'from', 'USD', 'to', 'EGP'));
      -- Open the EGP side.
      INSERT INTO public.wallet_transactions
        (seller_id, type, amount, currency, description, reference_type, reference_id, balance_before, balance_after, metadata)
      VALUES
        (w.seller_id, 'adjustment', v_egp, 'EGP', 'Wallet moved to EGP', 'egp_conversion', w.seller_id::text || ':egp',
         0, v_egp, jsonb_build_object('rate', p_rate, 'from', 'USD', 'to', 'EGP'));
      v_nonzero := v_nonzero + 1;
    END IF;

    UPDATE public.seller_wallet
       SET balance = v_egp,
           currency = 'EGP',
           negative_limit = CASE WHEN w.negative_limit IS NULL THEN NULL ELSE round(w.negative_limit * p_rate, 2) END,
           updated_at = now()
     WHERE seller_id = w.seller_id;
    UPDATE public.sellers SET wallet_balance = v_egp WHERE id = w.seller_id;

    -- Open welcome gifts move with the wallet (mirror of billing_convert_open_gifts, 0137, reversed).
    UPDATE public.seller_welcome_gifts g
       SET amount = greatest(round(g.amount * p_rate, 2), 0.01),
           debt_cleared = least(round(g.debt_cleared * p_rate, 2), greatest(round(g.amount * p_rate, 2), 0.01))
     WHERE g.seller_id = w.seller_id AND g.expired_at IS NULL;
    GET DIAGNOSTICS v_gifts_one = ROW_COUNT;
    v_gifts := v_gifts + v_gifts_one;

    v_ids := v_ids || w.seller_id;
    v_converted := v_converted + 1;
    v_usd_total := v_usd_total + w.balance;
    v_egp_total := v_egp_total + v_egp;
  END LOOP;

  -- Top-ups still waiting: they credit the EGP amount paid (topUpCredit takes the
  -- EGP amount when there is no USD credit). Succeeded rows are history and stay.
  UPDATE public.seller_wallet_top_ups t
     SET credit_amount = NULL,
         credit_currency = NULL,
         exchange_rate = NULL,
         tax_amount = NULL,
         updated_at = now()
   WHERE t.status IN ('pending', 'processing')
     AND (t.credit_amount IS NOT NULL OR t.credit_currency IS NOT NULL
          OR t.exchange_rate IS NOT NULL OR t.tax_amount IS NOT NULL);
  GET DIAGNOSTICS v_tops = ROW_COUNT;

  -- Active paid app installs get their EGP price. Known apps (owner, plan §6): Remove
  -- badge EGP 50 / month, order-status emails EGP 0.50 and WhatsApp EGP 4 per order.
  -- Any other paid app: price_usd_cents converted and rounded UP to a whole 50 piastres
  -- (cents * rate = piastres).
  UPDATE public.store_app_installs i
     SET price_piastres = CASE
           WHEN i.app_key = 'remove_branding' AND i.pricing_model = 'monthly' THEN 5000
           WHEN i.app_key = 'customer_notifications' AND i.pricing_model = 'per_order' THEN 50
           WHEN i.app_key = 'whatsapp' AND i.pricing_model = 'per_order' THEN 400
           ELSE (ceil(i.price_usd_cents * p_rate / 50) * 50)::integer
         END,
         updated_at = now()
   WHERE i.uninstalled_at IS NULL
     AND i.pricing_model <> 'free'
     AND i.price_piastres IS NULL;
  GET DIAGNOSTICS v_installs = ROW_COUNT;

  UPDATE public.billing_settings
     SET billing_live = usd_live,
         egp_converted_at = now(),
         egp_conversion_rate = p_rate,
         updated_at = now()
   WHERE id;

  -- A new wallet starts in EGP from now on.
  EXECUTE $def$
    CREATE OR REPLACE FUNCTION public.billing_wallet_currency() RETURNS text
    LANGUAGE sql STABLE
    SET search_path = public
    AS $body$ SELECT 'EGP'::text $body$
  $def$;

  -- ---- Assertions: any failure aborts the whole transaction. ----
  IF EXISTS (SELECT 1 FROM public.seller_wallet sw WHERE sw.currency = 'USD') THEN
    RAISE EXCEPTION 'billing_switch_to_egp: a wallet is still in USD';
  END IF;

  -- The converted balances are exactly the sum of the per-wallet rounded values.
  SELECT coalesce(sum(sw.balance), 0) INTO v_check FROM public.seller_wallet sw WHERE sw.seller_id = ANY (v_ids);
  IF v_check <> v_egp_total THEN
    RAISE EXCEPTION 'billing_switch_to_egp: wallet balances sum to %, expected %', v_check, v_egp_total;
  END IF;
  SELECT coalesce(sum(s.wallet_balance), 0) INTO v_check FROM public.sellers s WHERE s.id = ANY (v_ids);
  IF v_check <> v_egp_total THEN
    RAISE EXCEPTION 'billing_switch_to_egp: sellers.wallet_balance sums to %, expected %', v_check, v_egp_total;
  END IF;

  -- The ledger pairs: opening EGP rows add up to the same total, the USD zero-outs cancel the USD in.
  SELECT coalesce(sum(t.amount), 0) INTO v_check FROM public.wallet_transactions t
   WHERE t.reference_type = 'egp_conversion' AND t.currency = 'EGP' AND t.seller_id = ANY (v_ids);
  IF v_check <> v_egp_total THEN
    RAISE EXCEPTION 'billing_switch_to_egp: EGP opening entries sum to %, expected %', v_check, v_egp_total;
  END IF;
  SELECT coalesce(sum(t.amount), 0) INTO v_check FROM public.wallet_transactions t
   WHERE t.reference_type = 'egp_conversion' AND t.currency = 'USD' AND t.seller_id = ANY (v_ids);
  IF v_check <> -v_usd_total THEN
    RAISE EXCEPTION 'billing_switch_to_egp: USD zero-out entries sum to %, expected %', v_check, -v_usd_total;
  END IF;
  SELECT count(*) INTO v_check_int FROM public.wallet_transactions t
   WHERE t.reference_type = 'egp_conversion' AND t.seller_id = ANY (v_ids);
  IF v_check_int <> 2 * v_nonzero THEN
    RAISE EXCEPTION 'billing_switch_to_egp: % ledger entries written, expected %', v_check_int, 2 * v_nonzero;
  END IF;

  -- Nothing waiting still carries a USD credit, and every active paid install has a price.
  IF EXISTS (
    SELECT 1 FROM public.seller_wallet_top_ups t
    WHERE t.status IN ('pending', 'processing')
      AND (t.credit_amount IS NOT NULL OR t.credit_currency IS NOT NULL OR t.exchange_rate IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'billing_switch_to_egp: a pending top-up still carries a USD credit';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.store_app_installs i
    WHERE i.uninstalled_at IS NULL AND i.pricing_model <> 'free' AND i.price_piastres IS NULL
  ) THEN
    RAISE EXCEPTION 'billing_switch_to_egp: an active paid app install has no price_piastres';
  END IF;

  RETURN QUERY SELECT v_converted, v_usd_total, v_egp_total, p_rate, v_tops, v_gifts, v_installs;
END;
$$;
REVOKE ALL ON FUNCTION public.billing_switch_to_egp(numeric) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. First-order bell without usd_live / currency = 'USD'
-- ---------------------------------------------------------------------------
-- Re-created from 0159 only while the live body is still 0159's (it names
-- b.usd_live, s.plan = 'pro' and the dedupe key). Already re-created (names
-- billing_live): no-op. Missing or different: a NOTICE and nothing changes.
-- Differences from 0159: "billing is on" is billing_live; basic and pro both
-- count as paid; the "ever above zero" test looks at ledger entries in the
-- wallet's own currency instead of USD only.
DO $do$
DECLARE
  src text;
BEGIN
  SELECT p.prosrc INTO src
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'notify_seller_first_order_top_up'
     AND pg_get_function_identity_arguments(p.oid) = 'p_order_id uuid, p_seller_id uuid';

  IF src IS NULL THEN
    RAISE NOTICE '0217: notify_seller_first_order_top_up does not exist (0159 not applied); left alone';
  ELSIF src LIKE '%billing_live%' THEN
    RAISE NOTICE '0217: notify_seller_first_order_top_up already uses billing_live; left alone';
  ELSIF src LIKE '%b.usd_live%' AND src LIKE '%s.plan = ''pro''%' AND src LIKE '%first_order_top_up:%' THEN
    EXECUTE $def$
      CREATE OR REPLACE FUNCTION public.notify_seller_first_order_top_up(p_order_id uuid, p_seller_id uuid)
      RETURNS void
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = ''
      AS $fn$
      BEGIN
        INSERT INTO public.seller_notifications (seller_id, store_id, type, data, dedupe_key)
        SELECT
          p_seller_id,
          o.store_id,
          'first_order_top_up',
          jsonb_build_object('orderId', o.id, 'orderNumber', o.order_number),
          'first_order_top_up:' || p_seller_id::text
        FROM public.orders o
        JOIN public.sellers s ON s.id = p_seller_id
        CROSS JOIN LATERAL (
          SELECT greatest(coalesce(s.created_at, '-infinity'::timestamptz), '2026-11-09T00:00:00+02:00'::timestamptz) AS grace_start
        ) g
        WHERE o.id = p_order_id
          AND NOT o.is_test
          AND o.status IS DISTINCT FROM 'payment_processing'
          AND o.status IS DISTINCT FROM 'cancelled'
          AND o.order_source IS DISTINCT FROM 'manual'
          AND o.created_at >= g.grace_start
          -- Billing on (before it, nothing waits for a top-up).
          AND coalesce((SELECT b.billing_live FROM public.billing_settings b LIMIT 1), false)
          -- Not activated.
          AND NOT (
            s.plan IN ('basic', 'pro')
            AND (
              (s.plan_expires_at IS NULL AND s.plan_grace_until IS NULL)
              OR greatest(coalesce(s.plan_expires_at, '-infinity'::timestamptz), coalesce(s.plan_grace_until, '-infinity'::timestamptz)) > now()
            )
          )
          AND NOT EXISTS (SELECT 1 FROM public.seller_wallet_top_ups t WHERE t.seller_id = p_seller_id AND t.status = 'succeeded')
          AND NOT EXISTS (SELECT 1 FROM public.wallet_transactions w WHERE w.seller_id = p_seller_id AND w.type = 'top_up')
          AND NOT EXISTS (SELECT 1 FROM public.seller_wallet sw WHERE sw.seller_id = p_seller_id AND sw.balance > 0)
          AND NOT EXISTS (
            SELECT 1 FROM public.wallet_transactions w
            JOIN public.seller_wallet sw ON sw.seller_id = w.seller_id
            WHERE w.seller_id = p_seller_id
              AND coalesce(w.currency, 'EGP') = sw.currency
              AND w.balance_after > 0
          )
          -- The first real order of the window.
          AND NOT EXISTS (
            SELECT 1 FROM public.order_items oi
            JOIN public.orders po ON po.id = oi.order_id
            WHERE oi.seller_id = p_seller_id
              AND oi.order_id <> p_order_id
              AND NOT po.is_test
              AND po.status IS DISTINCT FROM 'payment_processing'
              AND po.order_source IS DISTINCT FROM 'manual'
              AND po.created_at >= g.grace_start
          )
        ON CONFLICT (seller_id, dedupe_key) DO NOTHING;
      END;
      $fn$
    $def$;
  ELSE
    RAISE NOTICE '0217: notify_seller_first_order_top_up differs from 0159; left alone (re-create it by hand)';
  END IF;
END
$do$;

COMMIT;
