-- 0248_merchant_origin.sql: where every merchant came from, who owns them and
-- which employee is credited (ROADMAP.md F-202d,
-- docs/superpowers/specs/2026-12-30-sales-platform-design.md sections 7 and 8).
--
--   1. sellers.signup_origin: what the sign-up knew (employee code, invite,
--      first touch), written with the row itself, so nothing is lost when the
--      save of 2 fails. No default and no check: nothing is rewritten, and
--      nothing here can refuse a sign-up.
--   2. merchant_acquisitions: one row per merchant account, with the source and
--      the owner now (a partner, an employee or nobody).
--   3. merchant_acquisition_events: every change of owner, and why an employee and
--      a partner were both rewarded.
--   4. sales_credits: what an employee is credited for. One live credit per merchant
--      and kind: a rejected one stays, and doesn't keep the right person from theirs.
--   5. platform_switches.sales_origin_repair: its `changed_at` is when this
--      starts. The daily repair adds a missing row only for merchants made after
--      it (sales/origin.server.ts). A second run never moves it.
--
-- `sellers.referred_by_seller_id` stays the only thing that decides a partner's
-- commission. Ids of accounts, partners, employees, leads and invites are plain:
-- a deleted merchant changes nothing here, and a sign-up never waits for the row
-- of an employee or a partner that somebody is editing.
--
-- Must be on production BEFORE the deploy of its code: every read of `sellers`
-- selects the new column. The code live today works with it. Idempotent. The new
-- tables are server-only: RLS on, no policies, nothing granted to anon or
-- authenticated.
--
-- Run it as ONE transaction (it refuses anything else, changing nothing):
--   psql -1 -v ON_ERROR_STOP=1 -f 0248_merchant_origin.sql
-- or as one query in a SQL editor. If `sellers` stays busy for 30 s it stops,
-- changing nothing: run it again.
--
-- Rollback (the column only while no app runs the code that selects it):
--   DROP TABLE public.sales_credits, public.merchant_acquisition_events,
--     public.merchant_acquisitions;
--   DELETE FROM public.platform_switches WHERE key = 'sales_origin_repair';
--   ALTER TABLE public.sellers DROP COLUMN signup_origin;

-- Only a backstop: everything before the lock on `sellers`, at the end, touches new
-- tables and one row of platform_switches, and that lock never waits.
SET LOCAL lock_timeout = '5s';

-- All or nothing, as in 0242: run statement by statement, a stop below would
-- leave the later statements running, so this ends the connection instead.
SET LOCAL tallaby.one_transaction = '0248';
DO $$
BEGIN
  IF current_setting('tallaby.one_transaction', true) IS DISTINCT FROM '0248' THEN
    RAISE WARNING '0248: not one transaction, nothing was changed; run it with psql -1 -v ON_ERROR_STOP=1 -f <file>';
    PERFORM pg_terminate_backend(pg_backend_pid());
    PERFORM pg_sleep(5);
  END IF;
END $$;

-- ── 2. Where a merchant came from ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.merchant_acquisitions (
  -- sellers.id, plain.
  merchant_account_id uuid PRIMARY KEY,
  -- The store's name when this was saved.
  merchant_name text NOT NULL,
  -- sellers.created_at.
  registered_at timestamptz NOT NULL,
  source text NOT NULL,
  -- How the owner was found; NULL: there was none.
  method text,
  -- The first page of ours they opened, at most 60 days before the sign-up.
  first_seen_at timestamptz,
  landing_path text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  -- The host only.
  referring_site text,
  -- From a click id in the address; the id itself isn't kept.
  ad_network text,
  owner_kind text NOT NULL DEFAULT 'none',
  owner_partner_id uuid,
  owner_member_id uuid,
  lead_id uuid,
  invite_id uuid,
  -- A partner won and this employee had a claim too: for an admin to look at.
  conflict_member_id uuid,
  conflict_source text,
  conflict_decided_at timestamptz,
  conflict_decided_by uuid,
  conflict_decision_reason text,
  -- An employee may be credited although a partner earns from this merchant.
  double_reward_by uuid,
  double_reward_reason text,
  double_reward_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT merchant_acquisitions_source_check CHECK (source IN (
    'partner_link', 'employee_link', 'employee_invite', 'partner_invite', 'paid_ads', 'organic_search',
    'social', 'direct', 'admin', 'other', 'unknown')),
  CONSTRAINT merchant_acquisitions_method_check CHECK (method IN ('code', 'link', 'invite', 'email', 'lead', 'admin')),
  CONSTRAINT merchant_acquisitions_ad_network_check CHECK (ad_network IN ('google', 'meta', 'tiktok')),
  CONSTRAINT merchant_acquisitions_owner_check CHECK (
    (owner_kind = 'partner' AND owner_partner_id IS NOT NULL AND owner_member_id IS NULL)
    OR (owner_kind = 'employee' AND owner_member_id IS NOT NULL AND owner_partner_id IS NULL)
    OR (owner_kind = 'none' AND owner_partner_id IS NULL AND owner_member_id IS NULL)),
  CONSTRAINT merchant_acquisitions_conflict_check CHECK (
    (conflict_member_id IS NULL) = (conflict_source IS NULL)
    AND (conflict_decided_at IS NULL OR conflict_member_id IS NOT NULL)
    AND (conflict_decided_at IS NULL) = (conflict_decided_by IS NULL)
    AND (conflict_decided_at IS NULL) = (conflict_decision_reason IS NULL)
    AND char_length(conflict_decision_reason) <= 500),
  CONSTRAINT merchant_acquisitions_double_reward_check CHECK (
    (double_reward_at IS NULL) = (double_reward_by IS NULL)
    AND (double_reward_at IS NULL) = (double_reward_reason IS NULL)
    AND char_length(double_reward_reason) <= 500)
);

CREATE INDEX IF NOT EXISTS merchant_acquisitions_registered_idx ON public.merchant_acquisitions (registered_at);
CREATE INDEX IF NOT EXISTS merchant_acquisitions_member_idx ON public.merchant_acquisitions (owner_member_id, registered_at)
  WHERE owner_member_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS merchant_acquisitions_conflict_idx ON public.merchant_acquisitions (registered_at)
  WHERE conflict_member_id IS NOT NULL AND conflict_decided_at IS NULL;

-- ── 3. Every change of owner ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.merchant_acquisition_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_account_id uuid NOT NULL,
  from_kind text NOT NULL,
  from_partner_id uuid,
  from_member_id uuid,
  to_kind text NOT NULL,
  to_partner_id uuid,
  to_member_id uuid,
  -- What the change credited to the new owner: registered, paying, both or nothing.
  credited text[] NOT NULL DEFAULT '{}',
  -- admin, or system for a move nobody made by hand (an invite, a lead).
  made_by text NOT NULL,
  -- The admin's login, plain: the record outlives it. NULL: the system.
  actor_id uuid,
  reason text NOT NULL,
  -- This change also approved crediting the new owner although a partner earns from
  -- this merchant: why. The merchant's own row forgets it when the owner changes again.
  double_reward_reason text,
  -- The clock, not the start of the transaction: moves wait for each other, and one
  -- that started first can be the second.
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT merchant_acquisition_events_from_check CHECK (from_kind IN ('partner', 'employee', 'none')),
  CONSTRAINT merchant_acquisition_events_to_check CHECK (to_kind IN ('partner', 'employee', 'none')),
  CONSTRAINT merchant_acquisition_events_credited_check CHECK (credited <@ ARRAY['registered', 'paying']),
  CONSTRAINT merchant_acquisition_events_actor_check CHECK (
    (made_by = 'admin' AND actor_id IS NOT NULL) OR (made_by = 'system' AND actor_id IS NULL)),
  CONSTRAINT merchant_acquisition_events_reason_check CHECK (char_length(reason) BETWEEN 3 AND 500),
  CONSTRAINT merchant_acquisition_events_double_reward_check CHECK (
    double_reward_reason IS NULL OR (to_kind = 'employee' AND char_length(double_reward_reason) BETWEEN 3 AND 500))
);

CREATE INDEX IF NOT EXISTS merchant_acquisition_events_merchant_idx
  ON public.merchant_acquisition_events (merchant_account_id, created_at);

-- ── 4. Credits ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sales_credits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- sales_members.id, plain (see the top).
  member_id uuid NOT NULL,
  kind text NOT NULL,
  merchant_account_id uuid NOT NULL,
  -- When the merchant registered or first paid.
  event_at timestamptz NOT NULL,
  -- YYYY-MM, Cairo: the month of `event_at`, or the next open one after it.
  month text NOT NULL,
  state text NOT NULL,
  -- Why the month isn't the event's own.
  note text,
  -- Why it was rejected, or given by an admin.
  reason text,
  decided_by uuid,
  decided_at timestamptz,
  -- Set exactly while it is approved, whoever approved it.
  approved_at timestamptz,
  -- Rejected only because the person's working days changed: it comes back when they
  -- cover the event again. False for a rejection an admin decided.
  outside_days boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_credits_kind_check CHECK (kind IN ('registered', 'paying')),
  CONSTRAINT sales_credits_month_check CHECK (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  CONSTRAINT sales_credits_state_check CHECK (state IN ('pending', 'approved', 'rejected')),
  CONSTRAINT sales_credits_note_check CHECK (char_length(note) <= 500),
  CONSTRAINT sales_credits_reason_check CHECK (char_length(reason) <= 500),
  CONSTRAINT sales_credits_rejected_check CHECK (state <> 'rejected' OR reason IS NOT NULL),
  CONSTRAINT sales_credits_decided_check CHECK ((decided_by IS NULL) = (decided_at IS NULL)),
  CONSTRAINT sales_credits_approved_check CHECK ((state = 'approved') = (approved_at IS NOT NULL)),
  CONSTRAINT sales_credits_outside_days_check CHECK (NOT outside_days OR state = 'rejected')
);

-- Rejected credits stay beside a live one: count live ones only.
CREATE UNIQUE INDEX IF NOT EXISTS sales_credits_live_key ON public.sales_credits (merchant_account_id, kind)
  WHERE state <> 'rejected';
CREATE INDEX IF NOT EXISTS sales_credits_merchant_idx ON public.sales_credits (merchant_account_id, kind);

CREATE INDEX IF NOT EXISTS sales_credits_member_month_idx ON public.sales_credits (member_id, month);

-- ── Server-only ──────────────────────────────────────────────────────────
DO $$
DECLARE
  item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['merchant_acquisitions', 'merchant_acquisition_events', 'sales_credits'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', item);
  END LOOP;
END $$;

-- ── 5. It starts now ─────────────────────────────────────────────────────
INSERT INTO public.platform_switches (key, enabled, changed_at)
VALUES ('sales_origin_repair', true, now())
ON CONFLICT (key) DO NOTHING;

-- ── 1. What the sign-up knew ─────────────────────────────────────────────
-- Last, because it locks `sellers` until the end of the transaction: every page of
-- a seller waits from here to the commit, so nothing else may come after it. NOWAIT,
-- so no page or sign-up ever queues behind a migration that is itself waiting.
DO $$
DECLARE
  give_up timestamptz := clock_timestamp() + interval '30 seconds';
BEGIN
  LOOP
    BEGIN
      LOCK TABLE public.sellers IN ACCESS EXCLUSIVE MODE NOWAIT;
      EXIT;
    EXCEPTION WHEN lock_not_available THEN
      IF clock_timestamp() > give_up THEN
        RAISE EXCEPTION '0248: sellers stayed busy for 30 seconds; nothing was changed, run it again';
      END IF;
    END;
    PERFORM pg_sleep(0.1);
  END LOOP;
END $$;

ALTER TABLE public.sellers ADD COLUMN IF NOT EXISTS signup_origin jsonb;
