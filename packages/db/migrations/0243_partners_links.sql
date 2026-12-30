-- 0243_partners_links.sql: Tallaby Partners, step 1, migration B (ROADMAP.md
-- F-202a, docs/superpowers/specs/2026-12-30-partners-design.md §5).
--
-- The second half of 0242. Run it AFTER every app runs the code deployed with
-- 0242: from here on a referrer must have a `partners` row, and only that code
-- makes one. Turn the switch `partners_open` on only after this.
--
--   1. A partner row for a seller the trigger of 0242 missed, by 0242's rule.
--   2. The merchant's name and login id on the commissions the old code wrote
--      after 0242. One whose merchant is gone stays without them.
--   3. Stops, changing nothing, if a referrer still has no partner row, or a
--      seller's referral code isn't their partner row's.
--   4. The three links from referrers to `partners`, ON DELETE RESTRICT: a
--      partner is closed, never deleted.
--   5. Drops the trigger `sellers_mirror_partner` and its function.
--   6. An index for the partner emails waiting to go.
--   7. `platform_switches.partners_commission_repair`: its `changed_at` is when
--      the repair of missing commissions starts (partners/money.server.ts). A
--      second run never moves it.
--
-- Idempotent. Compare scripts/check-partners-parity.sql before and after.
--
-- Run it as ONE transaction (it refuses anything else, changing nothing):
--   psql -1 -v ON_ERROR_STOP=1 -f 0243_partners_links.sql
-- or as one query in a SQL editor.
--
-- As 0242, it takes every table lock first, all or none, and never waits while
-- holding one, so it can't deadlock with a payment. If the tables stay busy for
-- 30 s it stops, changing nothing: run it again.
--
-- Rollback (the rows and names of 1 and 2 may stay):
--   ALTER TABLE public.sellers DROP CONSTRAINT IF EXISTS sellers_referred_by_seller_id_partner_fkey;
--   ALTER TABLE public.referral_commissions DROP CONSTRAINT IF EXISTS referral_commissions_referrer_seller_id_partner_fkey;
--   ALTER TABLE public.referral_payouts DROP CONSTRAINT IF EXISTS referral_payouts_referrer_seller_id_partner_fkey;
--   DROP INDEX IF EXISTS public.partner_notifications_mail_idx;
--   DELETE FROM public.platform_switches WHERE key = 'partners_commission_repair';
--   and, before the old code runs again, re-run part 2 of 0242 (the trigger).

-- Only a backstop: after the lock block below no statement waits for a table.
SET LOCAL lock_timeout = '5s';

-- All or nothing. Run statement by statement (plain `psql -f`), a stop below
-- would leave the later statements running, so this ends the connection instead:
-- an error alone wouldn't stop psql. Inside one transaction the setting is still
-- there, and Postgres itself refuses everything after a failed statement.
SET LOCAL tallaby.one_transaction = '0243';
DO $$
BEGIN
  IF current_setting('tallaby.one_transaction', true) IS DISTINCT FROM '0243' THEN
    RAISE WARNING '0243: not one transaction, nothing was changed; run it with psql -1 -v ON_ERROR_STOP=1 -f <file>';
    PERFORM pg_terminate_backend(pg_backend_pid());
    PERFORM pg_sleep(5);
  END IF;
END $$;

-- Every table lock of this file, in the strongest mode a later statement needs
-- (partners-migration.integration.test.ts checks it; see 0242).
-- `sellers`: dropping its trigger needs ACCESS EXCLUSIVE. `partners`: the new
-- links need it, and no code or row may change between the checks and the links.
DO $$
DECLARE
  give_up timestamptz := clock_timestamp() + interval '30 seconds';
BEGIN
  LOOP
    BEGIN
      LOCK TABLE public.sellers IN ACCESS EXCLUSIVE MODE NOWAIT;
      LOCK TABLE public.referral_commissions, public.referral_payouts, public.partners,
        public.partner_notifications IN SHARE ROW EXCLUSIVE MODE NOWAIT;
      LOCK TABLE public.platform_switches IN ROW EXCLUSIVE MODE NOWAIT;
      LOCK TABLE public.stores IN ACCESS SHARE MODE NOWAIT;
      EXIT;
    EXCEPTION WHEN lock_not_available THEN
      IF clock_timestamp() > give_up THEN
        RAISE EXCEPTION '0243: the tables stayed busy for 30 seconds; nothing was changed, run it again';
      END IF;
    END;
    PERFORM pg_sleep(0.1);
  END LOOP;
END $$;

-- ── 1. Partner rows that are missing ─────────────────────────────────────
-- First a code for a referrer with neither a code nor a partner row. Someone
-- who was a partner before they opened a store has their code in `partners`.
DO $$
DECLARE
  referrer uuid;
  code text;
BEGIN
  FOR referrer IN
    SELECT s.id FROM public.sellers s
     WHERE s.referral_code IS NULL
       AND NOT EXISTS (SELECT 1 FROM public.partners p WHERE p.id = s.id)
       AND s.id IN (
         SELECT referred_by_seller_id FROM public.sellers WHERE referred_by_seller_id IS NOT NULL
         UNION SELECT referrer_seller_id FROM public.referral_commissions
         UNION SELECT referrer_seller_id FROM public.referral_payouts
       )
  LOOP
    code := NULL;
    WHILE code IS NULL
      OR EXISTS (SELECT 1 FROM public.sellers s WHERE s.referral_code = code)
      OR EXISTS (SELECT 1 FROM public.partners p WHERE p.referral_code = code)
    LOOP
      SELECT string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
        INTO code FROM generate_series(1, 7);
    END LOOP;
    UPDATE public.sellers SET referral_code = code WHERE id = referrer;
  END LOOP;
END $$;

INSERT INTO public.partners (id, name, phone, referral_code)
SELECT
  s.id,
  left(coalesce(nullif(btrim(s.display_name), ''), nullif(btrim(s.business_name), ''), 'Partner'), 100),
  left(s.support_phone, 32),
  s.referral_code
FROM public.sellers s
WHERE s.referral_code IS NOT NULL
ON CONFLICT DO NOTHING;

-- ── 2. Commissions without the merchant's name ───────────────────────────
UPDATE public.referral_commissions c
   SET merchant_account_id = coalesce(c.merchant_account_id, s.id),
       merchant_name = coalesce(
         c.merchant_name,
         (SELECT st.name FROM public.stores st
           WHERE st.seller_id = s.id AND st.deleted_at IS NULL
           ORDER BY st.is_primary DESC, st.created_at ASC
           LIMIT 1),
         nullif(btrim(s.display_name), ''),
         s.business_name
       )
  FROM public.sellers s
 WHERE s.id = c.referred_seller_id
   AND (c.merchant_account_id IS NULL OR c.merchant_name IS NULL);

-- ── 3. Checks ────────────────────────────────────────────────────────────
DO $$
DECLARE
  referred int;
  commissions int;
  payouts int;
  codes int;
  -- Up to five, to look them up.
  ids text;
BEGIN
  SELECT count(*) INTO referred FROM public.sellers s
   WHERE s.referred_by_seller_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.partners p WHERE p.id = s.referred_by_seller_id);
  SELECT count(*) INTO commissions FROM public.referral_commissions c
   WHERE NOT EXISTS (SELECT 1 FROM public.partners p WHERE p.id = c.referrer_seller_id);
  SELECT count(*) INTO payouts FROM public.referral_payouts o
   WHERE NOT EXISTS (SELECT 1 FROM public.partners p WHERE p.id = o.referrer_seller_id);
  IF referred + commissions + payouts > 0 THEN
    SELECT string_agg(id::text, ', ') INTO ids FROM (
      SELECT r.id FROM (
        SELECT referred_by_seller_id AS id FROM public.sellers WHERE referred_by_seller_id IS NOT NULL
        UNION SELECT referrer_seller_id FROM public.referral_commissions
        UNION SELECT referrer_seller_id FROM public.referral_payouts
      ) r
       WHERE NOT EXISTS (SELECT 1 FROM public.partners p WHERE p.id = r.id)
       ORDER BY r.id LIMIT 5
    ) few;
    RAISE EXCEPTION '0243: % rows have a referrer with no partner row (% referred sellers, % commissions, % withdrawals); nothing was changed. Referrers, up to 5: %',
      referred + commissions + payouts, referred, commissions, payouts, ids;
  END IF;

  -- Also a seller with a code and no partner row: another partner has that code.
  SELECT count(*) INTO codes FROM public.sellers s
    LEFT JOIN public.partners p ON p.id = s.id
   WHERE s.referral_code IS NOT NULL AND p.referral_code IS DISTINCT FROM s.referral_code;
  IF codes > 0 THEN
    SELECT string_agg(id::text, ', ') INTO ids FROM (
      SELECT s.id FROM public.sellers s
        LEFT JOIN public.partners p ON p.id = s.id
       WHERE s.referral_code IS NOT NULL AND p.referral_code IS DISTINCT FROM s.referral_code
       ORDER BY s.id LIMIT 5
    ) few;
    RAISE EXCEPTION '0243: % sellers have a referral code that is not their partner row''s; nothing was changed. Sellers, up to 5: %', codes, ids;
  END IF;
END $$;

-- ── 4. A referrer is a partner ───────────────────────────────────────────
DO $$
DECLARE
  item text[];
  link text;
BEGIN
  FOREACH item SLICE 1 IN ARRAY ARRAY[
    ['sellers', 'referred_by_seller_id'],
    ['referral_commissions', 'referrer_seller_id'],
    ['referral_payouts', 'referrer_seller_id']
  ] LOOP
    link := item[1] || '_' || item[2] || '_partner_fkey';
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = link AND conrelid = format('public.%I', item[1])::regclass
    ) THEN
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.partners(id) ON DELETE RESTRICT',
        item[1], link, item[2]
      );
    END IF;
  END LOOP;
END $$;

-- ── 5. The new code makes the partner row itself ─────────────────────────
DROP TRIGGER IF EXISTS sellers_mirror_partner ON public.sellers;
DROP FUNCTION IF EXISTS public.mirror_seller_partner();

-- ── 6. Emails waiting to go ──────────────────────────────────────────────
-- The rows `takePartnerMail` (partners/bell.server.ts) can take: the 3 is its
-- MAIL_ATTEMPTS, and a commission has no email.
CREATE INDEX IF NOT EXISTS partner_notifications_mail_idx
  ON public.partner_notifications (created_at)
  WHERE type <> 'commission_earned' AND email_attempts < 3 AND (emailed_at IS NULL OR email_attempts > 0);

-- ── 7. The repair of missing commissions starts now ──────────────────────
INSERT INTO public.platform_switches (key, enabled, changed_at)
VALUES ('partners_commission_repair', true, now())
ON CONFLICT (key) DO NOTHING;
