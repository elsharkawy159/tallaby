-- 0254_partner_clicks_and_contact.sql: visits from partners' links, the name each link had,
-- the merchant's permission to be contacted, and the bell for a trial that ends (ROADMAP.md
-- F-202d, docs/superpowers/specs/2026-12-30-partners-design.md sections 5 and 6).
--
--   1. partner_link_clicks: how many visits a partner's link brought on each Cairo day, by
--      the source name of the link ('' when it had none). Nothing about any visitor.
--   2. sales_link_clicks: the same for the link of a sales employee, apart, so the two never mix.
--   3. sellers.referral_source: the source name of the link that brought the merchant.
--      sellers.partner_contact_consent_at: when the merchant allowed the partner who invited
--      them to see their phone number; NULL: not allowed. No default and no check on either:
--      nothing is rewritten, and nothing here can refuse a sign-up.
--   4. partner_notifications takes the type 'trial_ending'.
--
-- Must be on production BEFORE the deploy of its code, right after 0253: every read of
-- `sellers` selects the new columns. The code live today works with it. Idempotent. The new
-- tables are server-only: RLS on, no policies, nothing granted to anon or authenticated.
--
-- Run it as ONE transaction (it refuses anything else, changing nothing):
--   psql -1 -v ON_ERROR_STOP=1 -f 0254_partner_clicks_and_contact.sql
-- or as one query in a SQL editor. If `sellers`, `partner_notifications` or `partners` stays
-- busy for 30 s it stops, changing nothing: run it again.
--
-- Rollback (the columns only while no app runs the code that selects them; the visits, the
-- source names and the permissions are lost):
--   DELETE FROM public.partner_notifications WHERE type = 'trial_ending';
--   Then drop partner_notifications_type_check and add it again as 0242 has it.
--   DROP TABLE public.partner_link_clicks, public.sales_link_clicks;
--   ALTER TABLE public.sellers DROP COLUMN referral_source, DROP COLUMN partner_contact_consent_at;

-- Only a backstop: everything before the locks at the end touches new tables, and those locks never wait.
SET LOCAL lock_timeout = '5s';

-- All or nothing, as in 0248.
SET LOCAL tallaby.one_transaction = '0254';
DO $$
BEGIN
  IF current_setting('tallaby.one_transaction', true) IS DISTINCT FROM '0254' THEN
    RAISE WARNING '0254: not one transaction, nothing was changed; run it with psql -1 -v ON_ERROR_STOP=1 -f <file>';
    PERFORM pg_terminate_backend(pg_backend_pid());
    PERFORM pg_sleep(5);
  END IF;
END $$;

-- ── 1 and 2. Visits ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.partner_link_clicks (
  -- Its foreign key comes last: adding it locks `partners`.
  partner_id uuid NOT NULL,
  source text NOT NULL DEFAULT '',
  -- Cairo.
  day date NOT NULL,
  clicks integer NOT NULL DEFAULT 1,
  CONSTRAINT partner_link_clicks_pkey PRIMARY KEY (partner_id, source, day),
  CONSTRAINT partner_link_clicks_source_check CHECK (char_length(source) <= 30),
  CONSTRAINT partner_link_clicks_clicks_check CHECK (clicks > 0)
);

CREATE TABLE IF NOT EXISTS public.sales_link_clicks (
  -- A sales_members id, plain as in the other sales tables (0248, 0251).
  member_id uuid NOT NULL,
  source text NOT NULL DEFAULT '',
  -- Cairo.
  day date NOT NULL,
  clicks integer NOT NULL DEFAULT 1,
  CONSTRAINT sales_link_clicks_pkey PRIMARY KEY (member_id, source, day),
  CONSTRAINT sales_link_clicks_source_check CHECK (char_length(source) <= 30),
  CONSTRAINT sales_link_clicks_clicks_check CHECK (clicks > 0)
);

DO $$
DECLARE
  item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['partner_link_clicks', 'sales_link_clicks'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', item);
  END LOOP;
END $$;

-- ── 3 and 4. The merchant's row, the bell, and the visits' foreign key ───
-- Last, and all in one try: every page of a seller waits from here to the commit, and a sign-up
-- rings a partner's bell while it holds `sellers`. `partners` gets the lock its foreign key
-- takes anyway, which stops writers and no reader. NOWAIT, so nothing ever queues behind a
-- migration that is itself waiting; a failed try gives back what it already had.
DO $$
DECLARE
  give_up timestamptz := clock_timestamp() + interval '30 seconds';
BEGIN
  LOOP
    BEGIN
      LOCK TABLE public.sellers, public.partner_notifications IN ACCESS EXCLUSIVE MODE NOWAIT;
      LOCK TABLE public.partners IN SHARE ROW EXCLUSIVE MODE NOWAIT;
      EXIT;
    EXCEPTION WHEN lock_not_available THEN
      IF clock_timestamp() > give_up THEN
        RAISE EXCEPTION '0254: sellers, partner_notifications or partners stayed busy for 30 seconds; nothing was changed, run it again';
      END IF;
    END;
    PERFORM pg_sleep(0.1);
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.partner_link_clicks'::regclass AND conname = 'partner_link_clicks_partner_id_fkey') THEN
    ALTER TABLE public.partner_link_clicks
      ADD CONSTRAINT partner_link_clicks_partner_id_fkey FOREIGN KEY (partner_id) REFERENCES public.partners(id) ON DELETE CASCADE;
  END IF;
END $$;

ALTER TABLE public.sellers
  ADD COLUMN IF NOT EXISTS referral_source text,
  ADD COLUMN IF NOT EXISTS partner_contact_consent_at timestamptz;

-- Only when it is missing, so a second run never takes away a type added after this one.
DO $$
DECLARE
  def text := (SELECT pg_get_constraintdef(oid) FROM pg_constraint
                WHERE conrelid = 'public.partner_notifications'::regclass AND conname = 'partner_notifications_type_check');
BEGIN
  IF def IS NULL OR position('''trial_ending''' IN def) = 0 THEN
    ALTER TABLE public.partner_notifications DROP CONSTRAINT IF EXISTS partner_notifications_type_check;
    ALTER TABLE public.partner_notifications ADD CONSTRAINT partner_notifications_type_check CHECK (type IN (
      'merchant_signed_up', 'first_payment', 'commission_earned', 'identity_verified', 'identity_rejected',
      'payout_paid', 'payout_rejected', 'trial_ending'
    ));
  END IF;
END $$;
