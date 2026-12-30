-- 0242_partners.sql: Tallaby Partners, step 1, migration A (ROADMAP.md F-202a,
-- docs/superpowers/specs/2026-12-30-partners-design.md §5).
--
-- Anyone can refer merchants without opening a store: a referrer becomes a
-- `partners` row, keyed by the login id. `referrer_seller_id` and
-- `referred_by_seller_id` already hold login ids, so every commission, payout
-- and referral keeps its row and its value.
--
--   1. New server-only tables (RLS on, no policies): `partners`,
--      `partner_identities`, `partner_notifications`, `partner_close_codes`.
--   2. Trigger `sellers_mirror_partner`: a seller who gets a referral code from
--      the code live today also gets a partner row. Dropped by 0243.
--   3. A partner row for every seller with a code or used as a referrer. A
--      referrer without a code gets one, on both rows.
--   4. `referral_commissions` keeps the merchant's name and login id
--      (`merchant_name`, `merchant_account_id`, no foreign key), so deleting a
--      merchant clears the links and never the money.
--   5. The three links from referrers to `sellers` go. 0243 adds the links to
--      `partners`, under new names, after the deploy.
--   6. `close_partner_account`: clears the personal data, keeps the money rows.
--      Also run when a login is deleted (`users_close_partner`).
--   7. Admin bells: a withdrawal and a sign-up through a partner with no store,
--      and the new `partner_identity_submitted`.
--   8. Reserves partner.tallaby.com and partners.tallaby.com; stops, changing
--      nothing, if a store uses one.
--
-- The code live today keeps working. Idempotent. Run it BEFORE deploying its
-- code: every read of commissions selects the new columns. Compare
-- scripts/check-partners-parity.sql before and after.
--
-- Run it as ONE transaction (it refuses anything else, changing nothing):
--   psql -1 -v ON_ERROR_STOP=1 -f 0242_partners.sql
-- or as one query in a SQL editor.
--
-- It takes every table lock first, all or none, and never waits while holding
-- one, so it can't deadlock with a payment. If the tables stay busy for 30 s it
-- stops, changing nothing: run it again. It also stops if a referrer still links
-- to `sellers` under a name this file doesn't know.
--
-- Rollback (only while no partner without a store and no deleted merchant exists):
--   DROP TRIGGER IF EXISTS sellers_mirror_partner ON public.sellers;
--   DROP TRIGGER IF EXISTS users_close_partner ON public.users;
--   DROP FUNCTION IF EXISTS public.mirror_seller_partner();
--   DROP FUNCTION IF EXISTS public.close_partner_of_deleted_user();
--   DROP FUNCTION IF EXISTS public.close_partner_account(uuid);
--   re-run the notify_admin_referral_payout_requested() of 0117, the
--     notify_admin_referral_signup() of 0173 and the DO block of 0226,
--     then re-run 0244, if it was applied;
--   put back the five foreign keys of 0117/0134 and NOT NULL on
--     referral_commissions.referred_seller_id and top_up_id;
--   DROP TABLE public.partner_close_codes, public.partner_notifications,
--     public.partner_identities, public.partners;
--   DROP FUNCTION IF EXISTS public.notify_admin_partner_identity_submitted();
--   ALTER TABLE public.referral_commissions DROP COLUMN merchant_name, DROP COLUMN merchant_account_id;

-- Only a backstop: after the lock block below no statement waits for a table.
SET LOCAL lock_timeout = '5s';

-- All or nothing. Run statement by statement (plain `psql -f`), a stop below
-- would leave the later statements running, so this ends the connection instead:
-- an error alone wouldn't stop psql. Inside one transaction the setting is still
-- there, and Postgres itself refuses everything after a failed statement.
SET LOCAL tallaby.one_transaction = '0242';
DO $$
BEGIN
  IF current_setting('tallaby.one_transaction', true) IS DISTINCT FROM '0242' THEN
    RAISE WARNING '0242: not one transaction, nothing was changed; run it with psql -1 -v ON_ERROR_STOP=1 -f <file>';
    PERFORM pg_terminate_backend(pg_backend_pid());
    PERFORM pg_sleep(5);
  END IF;
END $$;

-- Every table lock of this file, in the strongest mode a later statement needs.
-- NOWAIT, and a failed try rolls back to the block's start, which releases what
-- it got: live code never waits for a migration that is itself waiting. A
-- statement added below that locks another table, or harder, belongs here too
-- (partners-migration.integration.test.ts checks it).
DO $$
DECLARE
  give_up timestamptz := clock_timestamp() + interval '30 seconds';
  item text;
BEGIN
  LOOP
    BEGIN
      LOCK TABLE public.sellers, public.seller_wallet_top_ups, public.referral_commissions,
        public.referral_payouts, public.admin_notifications IN ACCESS EXCLUSIVE MODE NOWAIT;
      LOCK TABLE public.users, public.stores, public.seller_subdomain_redirects
        IN SHARE ROW EXCLUSIVE MODE NOWAIT;
      -- On a second run.
      FOREACH item IN ARRAY ARRAY['partners', 'partner_identities', 'partner_notifications', 'partner_close_codes'] LOOP
        IF to_regclass('public.' || item) IS NOT NULL THEN
          EXECUTE format('LOCK TABLE public.%I IN ACCESS EXCLUSIVE MODE NOWAIT', item);
        END IF;
      END LOOP;
      EXIT;
    EXCEPTION WHEN lock_not_available THEN
      IF clock_timestamp() > give_up THEN
        RAISE EXCEPTION '0242: the tables stayed busy for 30 seconds; nothing was changed, run it again';
      END IF;
    END;
    PERFORM pg_sleep(0.1);
  END LOOP;
END $$;

-- ── 1. Tables ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.partners (
  -- The login id. No foreign key: the money rows outlive the login.
  id uuid PRIMARY KEY,
  name text NOT NULL,
  phone text,
  locale text NOT NULL DEFAULT 'ar',
  status text NOT NULL DEFAULT 'active',
  status_reason text,
  referral_code text NOT NULL,
  terms_version text,
  -- NULL: a seller who never joined Tallaby Partners.
  terms_accepted_at timestamptz,
  email_merchants boolean NOT NULL DEFAULT true,
  email_payouts boolean NOT NULL DEFAULT true,
  -- Full destination, server-only, as in referral_payouts.
  payout_destination jsonb,
  -- The balance given up each time the account was closed.
  forfeited numeric(10,2) NOT NULL DEFAULT 0,
  whatsapp_prompt_seen_at timestamptz,
  closed_at timestamptz,
  reopened_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT partners_referral_code_key UNIQUE (referral_code),
  CONSTRAINT partners_name_check CHECK (char_length(name) BETWEEN 1 AND 100),
  CONSTRAINT partners_phone_check CHECK (phone IS NULL OR char_length(phone) <= 32),
  CONSTRAINT partners_locale_check CHECK (locale IN ('ar', 'en')),
  CONSTRAINT partners_status_check CHECK (status IN ('active', 'suspended', 'closed')),
  CONSTRAINT partners_status_reason_check CHECK (status_reason IS NULL OR char_length(status_reason) <= 500),
  CONSTRAINT partners_referral_code_format CHECK (referral_code ~ '^[A-HJ-NP-Z2-9]{7}$'),
  CONSTRAINT partners_forfeited_check CHECK (forfeited >= 0)
);

ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.partner_identities (
  partner_id uuid PRIMARY KEY,
  legal_name text NOT NULL,
  id_type text NOT NULL,
  id_number text NOT NULL,
  status text NOT NULL DEFAULT 'submitted',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid,
  rejection_reason text,
  CONSTRAINT partner_identities_partner_id_fkey FOREIGN KEY (partner_id) REFERENCES public.partners(id) ON DELETE CASCADE,
  CONSTRAINT partner_identities_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT partner_identities_legal_name_check CHECK (char_length(legal_name) BETWEEN 2 AND 200),
  CONSTRAINT partner_identities_id_type_check CHECK (id_type IN ('national_id', 'passport')),
  CONSTRAINT partner_identities_id_number_check CHECK (
    (id_type = 'national_id' AND id_number ~ '^[0-9]{14}$') OR (id_type = 'passport' AND id_number ~ '^[A-Z0-9]{6,20}$')
  ),
  CONSTRAINT partner_identities_status_check CHECK (status IN ('submitted', 'verified', 'rejected'))
);

CREATE INDEX IF NOT EXISTS partner_identities_submitted_idx
  ON public.partner_identities (submitted_at) WHERE status = 'submitted';

ALTER TABLE public.partner_identities ENABLE ROW LEVEL SECURITY;

-- The partner's bell: seller_notifications (0098, 0124), and when it was emailed.
CREATE TABLE IF NOT EXISTS public.partner_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  store_id uuid,
  type text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  pushed_at timestamptz,
  emailed_at timestamptz,
  email_attempts smallint NOT NULL DEFAULT 0,
  CONSTRAINT partner_notifications_dedupe_key UNIQUE (partner_id, dedupe_key),
  CONSTRAINT partner_notifications_partner_id_fkey FOREIGN KEY (partner_id) REFERENCES public.partners(id) ON DELETE CASCADE,
  CONSTRAINT partner_notifications_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE SET NULL,
  CONSTRAINT partner_notifications_type_check CHECK (type IN (
    'merchant_signed_up', 'first_payment', 'commission_earned', 'identity_verified', 'identity_rejected',
    'payout_paid', 'payout_rejected'
  ))
);

CREATE INDEX IF NOT EXISTS partner_notifications_partner_created_idx
  ON public.partner_notifications (partner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS partner_notifications_partner_unread_idx
  ON public.partner_notifications (partner_id) WHERE read_at IS NULL;

ALTER TABLE public.partner_notifications ENABLE ROW LEVEL SECURITY;

-- The codes that confirm closing the account, as seller_account_deletion_codes (0207).
CREATE TABLE IF NOT EXISTS public.partner_close_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts smallint NOT NULL DEFAULT 0,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT partner_close_codes_partner_id_fkey FOREIGN KEY (partner_id) REFERENCES public.partners(id) ON DELETE CASCADE,
  CONSTRAINT partner_close_codes_attempts_check CHECK (attempts BETWEEN 0 AND 100),
  CONSTRAINT partner_close_codes_hash_length CHECK (char_length(code_hash) BETWEEN 1 AND 200)
);

CREATE INDEX IF NOT EXISTS partner_close_codes_partner_idx
  ON public.partner_close_codes (partner_id, created_at DESC);

ALTER TABLE public.partner_close_codes ENABLE ROW LEVEL SECURITY;

-- ── 2. A seller who gets a code gets a partner row ───────────────────────
CREATE OR REPLACE FUNCTION public.mirror_seller_partner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    INSERT INTO public.partners (id, name, phone, referral_code)
    VALUES (
      new.id,
      left(coalesce(nullif(btrim(new.display_name), ''), nullif(btrim(new.business_name), ''), 'Partner'), 100),
      left(new.support_phone, 32),
      new.referral_code
    )
    ON CONFLICT DO NOTHING;
  EXCEPTION WHEN others THEN
    -- Never blocks the seller; 0243 adds what is missing.
    RAISE WARNING 'mirror_seller_partner: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.mirror_seller_partner() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sellers_mirror_partner ON public.sellers;
CREATE TRIGGER sellers_mirror_partner
  AFTER INSERT OR UPDATE OF referral_code ON public.sellers
  FOR EACH ROW
  WHEN (new.referral_code IS NOT NULL)
  EXECUTE FUNCTION public.mirror_seller_partner();

-- ── 3. A partner row for every referrer of today ─────────────────────────
-- First a code for a referrer without one, on the seller too: the code live
-- today would otherwise give them a second, different one.
DO $$
DECLARE
  referrer uuid;
  code text;
BEGIN
  FOR referrer IN
    SELECT s.id FROM public.sellers s
     WHERE s.referral_code IS NULL
       AND s.id IN (
         SELECT referred_by_seller_id FROM public.sellers WHERE referred_by_seller_id IS NOT NULL
         UNION SELECT referrer_seller_id FROM public.referral_commissions
         UNION SELECT referrer_seller_id FROM public.referral_payouts
       )
  LOOP
    SELECT p.referral_code INTO code FROM public.partners p WHERE p.id = referrer;
    WHILE code IS NULL
      OR EXISTS (SELECT 1 FROM public.sellers s WHERE s.referral_code = code)
      OR EXISTS (SELECT 1 FROM public.partners p WHERE p.referral_code = code AND p.id <> referrer)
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

-- ── 4. Commissions outlive the merchant ──────────────────────────────────
ALTER TABLE public.referral_commissions ADD COLUMN IF NOT EXISTS merchant_name text;
ALTER TABLE public.referral_commissions ADD COLUMN IF NOT EXISTS merchant_account_id uuid;
ALTER TABLE public.referral_commissions ALTER COLUMN referred_seller_id DROP NOT NULL;
ALTER TABLE public.referral_commissions ALTER COLUMN top_up_id DROP NOT NULL;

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

DO $$
DECLARE
  item text[];
BEGIN
  FOREACH item SLICE 1 IN ARRAY ARRAY[
    ['referral_commissions_referred_seller_id_fkey', 'referred_seller_id', 'sellers'],
    ['referral_commissions_top_up_id_fkey', 'top_up_id', 'seller_wallet_top_ups']
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
       WHERE conname = item[1] AND conrelid = 'public.referral_commissions'::regclass AND confdeltype = 'n'
    ) THEN
      EXECUTE format('ALTER TABLE public.referral_commissions DROP CONSTRAINT IF EXISTS %I', item[1]);
      EXECUTE format(
        'ALTER TABLE public.referral_commissions ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.%I(id) ON DELETE SET NULL',
        item[1], item[2], item[3]
      );
    END IF;
  END LOOP;
END $$;

-- ── 5. A referrer no longer has to be a seller ───────────────────────────
ALTER TABLE public.sellers DROP CONSTRAINT IF EXISTS sellers_referred_by_seller_id_fkey;
ALTER TABLE public.referral_commissions DROP CONSTRAINT IF EXISTS referral_commissions_referrer_seller_id_fkey;
ALTER TABLE public.referral_payouts DROP CONSTRAINT IF EXISTS referral_payouts_referrer_seller_id_fkey;

-- One under another name would stay, and refuse every partner with no store.
DO $$
DECLARE
  left_over text;
BEGIN
  SELECT string_agg(c.conrelid::regclass::text || '.' || c.conname, ', ' ORDER BY c.conname) INTO left_over
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
   WHERE c.contype = 'f' AND c.confrelid = 'public.sellers'::regclass
     AND (c.conrelid, a.attname) IN (
       ('public.sellers'::regclass, 'referred_by_seller_id'),
       ('public.referral_commissions'::regclass, 'referrer_seller_id'),
       ('public.referral_payouts'::regclass, 'referrer_seller_id')
     );
  IF left_over IS NOT NULL THEN
    RAISE EXCEPTION '0242: a referrer still links to sellers (%); drop that foreign key first', left_over;
  END IF;
END $$;

-- ── 6. Closing a partner account ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.close_partner_account(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  partner public.partners%ROWTYPE;
  balance numeric;
BEGIN
  SELECT * INTO partner FROM public.partners WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR partner.status = 'closed' THEN
    RETURN;
  END IF;

  balance :=
    (SELECT coalesce(sum(c.amount), 0) FROM public.referral_commissions c
      WHERE c.referrer_seller_id = p_id AND c.status = 'earned')
    - (SELECT coalesce(sum(o.amount), 0) FROM public.referral_payouts o
        WHERE o.referrer_seller_id = p_id AND o.status IN ('paid', 'requested'))
    - partner.forfeited;

  UPDATE public.partners
     SET status = 'closed',
         status_reason = NULL,
         -- After the lock: a payment this close waited for is dated before it.
         closed_at = clock_timestamp(),
         updated_at = now(),
         forfeited = forfeited + greatest(balance, 0),
         name = 'Closed partner',
         phone = NULL,
         payout_destination = NULL,
         terms_accepted_at = NULL
   WHERE id = p_id;

  DELETE FROM public.partner_identities WHERE partner_id = p_id;
  DELETE FROM public.partner_notifications WHERE partner_id = p_id;
  DELETE FROM public.partner_close_codes WHERE partner_id = p_id;
  -- Bells stay, without the name. One of a seller who is being deleted goes by
  -- cascade, and must not be written on the way.
  UPDATE public.admin_notifications n
     SET data = n.data - CASE n.type WHEN 'referral_signup' THEN 'referrerName' ELSE 'partnerName' END
   WHERE ((n.type IN ('partner_identity_submitted', 'referral_payout_requested') AND n.data->>'partnerId' = p_id::text)
       OR (n.type = 'referral_signup' AND n.data->>'referrerId' = p_id::text))
     AND (n.seller_id IS NULL OR EXISTS (SELECT 1 FROM public.sellers s WHERE s.id = n.seller_id));
  -- An open request keeps where to send the money until an admin decides.
  UPDATE public.referral_payouts SET destination = '{}'::jsonb
   WHERE referrer_seller_id = p_id AND status <> 'requested' AND destination <> '{}'::jsonb;
END;
$fn$;

REVOKE ALL ON FUNCTION public.close_partner_account(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.close_partner_of_deleted_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.close_partner_account(old.id);
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.close_partner_of_deleted_user() FROM PUBLIC, anon, authenticated;

-- Not DROP and CREATE: a second run would lock `users` against reads.
CREATE OR REPLACE TRIGGER users_close_partner
  AFTER DELETE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.close_partner_of_deleted_user();

-- ── 7. Admin bells ───────────────────────────────────────────────────────
-- Widened from the live definition, as 0176.
DO $$
DECLARE
  def text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint
   WHERE conname = 'admin_notifications_type_check' AND conrelid = 'public.admin_notifications'::regclass;
  IF def IS NOT NULL AND position('''partner_identity_submitted''' IN def) = 0 THEN
    EXECUTE 'ALTER TABLE public.admin_notifications DROP CONSTRAINT admin_notifications_type_check';
    EXECUTE 'ALTER TABLE public.admin_notifications ADD CONSTRAINT admin_notifications_type_check ' ||
      regexp_replace(def, '\]', ', ''partner_identity_submitted''::text]');
  END IF;
END $$;

-- 0117's, for a referrer who may have no seller row.
CREATE OR REPLACE FUNCTION public.notify_admin_referral_payout_requested()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    INSERT INTO public.admin_notifications (type, data, seller_id, dedupe_key)
    VALUES (
      'referral_payout_requested',
      jsonb_build_object(
        'amount', new.amount::text,
        'payoutId', new.id,
        'partnerId', new.referrer_seller_id,
        'partnerName', (SELECT p.name FROM public.partners p WHERE p.id = new.referrer_seller_id),
        'storeName', (
          SELECT s.name FROM public.stores s
          WHERE s.seller_id = new.referrer_seller_id AND s.deleted_at IS NULL
          ORDER BY s.is_primary DESC, s.created_at ASC
          LIMIT 1
        )
      ),
      (SELECT s.id FROM public.sellers s WHERE s.id = new.referrer_seller_id),
      'referral_payout_requested:' || new.id::text
    )
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'notify_admin_referral_payout_requested: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.notify_admin_referral_payout_requested() FROM PUBLIC, anon, authenticated;

-- 0173's, with the referrer's name from `partners`.
CREATE OR REPLACE FUNCTION public.notify_admin_referral_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF new.referred_by_seller_id IS NULL THEN
    RETURN NULL;
  END IF;
  BEGIN
    INSERT INTO public.admin_notifications (type, data, seller_id, dedupe_key)
    VALUES (
      'referral_signup',
      jsonb_build_object(
        'sellerName', coalesce(nullif(new.display_name, ''), new.business_name),
        'referrerId', new.referred_by_seller_id,
        'referrerName', (SELECT p.name FROM public.partners p WHERE p.id = new.referred_by_seller_id)
      ),
      new.id,
      'referral_signup:' || new.id::text
    )
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    -- The bell never blocks the signup.
    RAISE WARNING 'notify_admin_referral_signup: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.notify_admin_referral_signup() FROM PUBLIC, anon, authenticated;

-- An ID was sent, or sent again. Never the legal name or the number: this row
-- stays when the partner's data goes.
CREATE OR REPLACE FUNCTION public.notify_admin_partner_identity_submitted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    INSERT INTO public.admin_notifications (type, data, seller_id, dedupe_key)
    VALUES (
      'partner_identity_submitted',
      jsonb_build_object(
        'partnerId', new.partner_id,
        'partnerName', (SELECT p.name FROM public.partners p WHERE p.id = new.partner_id)
      ),
      (SELECT s.id FROM public.sellers s WHERE s.id = new.partner_id),
      'partner_identity_submitted:' || new.partner_id::text || ':' || floor(extract(epoch FROM new.submitted_at) * 1000)::bigint::text
    )
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'notify_admin_partner_identity_submitted: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.notify_admin_partner_identity_submitted() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS partner_identities_notify_admin ON public.partner_identities;
CREATE TRIGGER partner_identities_notify_admin
  AFTER INSERT OR UPDATE OF status, submitted_at ON public.partner_identities
  FOR EACH ROW
  WHEN (new.status = 'submitted')
  EXECUTE FUNCTION public.notify_admin_partner_identity_submitted();

-- ── 8. Reserved addresses ────────────────────────────────────────────────
-- The full 0226 list plus the two names; mirrors
-- packages/lib/src/storefront/index.ts. Changing a CHECK's function does not
-- revalidate existing rows, so stop if a name is in use.
DO $migration$
DECLARE
  hits text;
BEGIN
  SELECT string_agg(src || ': ' || subdomain, ', ' ORDER BY src, subdomain)
    INTO hits
  FROM (
    SELECT 'sellers ' || id::text AS src, subdomain
      FROM public.sellers WHERE lower(subdomain) IN ('partner', 'partners')
    UNION ALL
    SELECT 'stores ' || id::text, subdomain
      FROM public.stores WHERE lower(subdomain) IN ('partner', 'partners')
    UNION ALL
    SELECT 'seller_subdomain_redirects (seller ' || seller_id::text || ')', subdomain
      FROM public.seller_subdomain_redirects WHERE lower(subdomain) IN ('partner', 'partners')
  ) claims;

  IF hits IS NOT NULL THEN
    RAISE EXCEPTION '0242: reserved subdomain already in use (%); move it first', hits;
  END IF;

  CREATE OR REPLACE FUNCTION public.is_reserved_subdomain(sub text)
  RETURNS boolean
  LANGUAGE sql
  IMMUTABLE
  AS $reserved$
    SELECT sub = ANY (ARRAY[
      'www', 'api', 'app', 'admin', 'dashboard', 'seller', 'sellers', 'shipping',
      'driver', 'drivers', 'store', 'stores', 'shop', 'shops', 'mail', 'email',
      'smtp', 'imap', 'pop', 'ftp', 'cdn', 'static', 'assets', 'media', 'img',
      'images', 'files', 'blog', 'help', 'support', 'docs', 'status', 'auth',
      'login', 'account', 'accounts', 'checkout', 'cart', 'pay', 'payment',
      'payments', 'billing', 'affiliate', 'affiliates', 'dev', 'staging', 'test',
      'preview', 'beta', 'demo', 'ns1', 'ns2', 'tallaby',
      'glow', 'souq', 'souk', 'theme', 'themes', 'apps', 'freelancer', 'freelancers',
      'talent', 'partner', 'partners'
    ]);
  $reserved$;
END $migration$;
