-- 0221_cart_reminders.sql: paid cart reminders on WhatsApp and by email
-- (ROADMAP.md F-158,
-- docs/superpowers/specs/2026-12-27-cart-reminder-apps-design.md).
--
--   1. store_cart_reminder_settings: what the seller chose, per store and
--      channel. No row = the defaults (3 hours, 1 reminder, 20 a day, no
--      overall limit).
--   2. store_cart_reminder_sends: one row per reminder, planned from an open
--      checkout lead (0120). Unique per lead, channel and attempt, so a
--      doubled run never reminds twice. Rows outlive their lead (deleted after
--      30 days): the limits and the results count them. A WhatsApp row's state
--      is its whatsapp_messages row; an email row keeps its own.
--   3. whatsapp_messages: the 'cart_reminder' event, which names its seller
--      and store and no order. Both checks are rebuilt; every value already
--      allowed stays.
--   4. whatsapp_contacts.marketing_opted_out_at: STOP sent to the reminder
--      number stops reminders only, never order messages.
--   5. store_app_installs.usage_unit takes 'message': these are the first apps
--      sold by use, "EGP 6 per message".
--   6. store_checkout_leads: an index on the cart. One cart can have two leads
--      (a corrected phone), and only its latest is reminded.
--
-- Server-only (RLS on, no policies). Additive and idempotent, no row changes.
-- Apply BEFORE deploying the code that ships with it: Drizzle selects every
-- column of whatsapp_contacts. Needs 0120, 0139, 0180 and 0205
-- (raises if missing).
--
-- Rollback (only while no 'cart_reminder' message exists): restore 0205's two
-- checks, then
--   DROP TABLE IF EXISTS public.store_cart_reminder_sends;
--   DROP TABLE IF EXISTS public.store_cart_reminder_settings;
--   ALTER TABLE public.whatsapp_contacts DROP COLUMN IF EXISTS marketing_opted_out_at;
--   DROP INDEX IF EXISTS public.store_checkout_leads_cart_idx;

BEGIN;

-- Behind one slow read, order messages and webhooks would wait too: give up and run it again.
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regclass('public.store_checkout_leads') IS NULL THEN
    RAISE EXCEPTION '0221 needs 0120 first';
  END IF;
  IF to_regclass('public.store_app_installs') IS NULL THEN
    RAISE EXCEPTION '0221 needs 0139 first';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = to_regclass('public.whatsapp_messages') AND conname = 'whatsapp_messages_order_event_check'
       AND pg_get_constraintdef(oid) LIKE '%seller_store_offline%'
  ) THEN
    RAISE EXCEPTION '0221 needs 0180 and 0205 first';
  END IF;
END $$;

-- ── 1. The seller's settings ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.store_cart_reminder_settings (
  store_id     uuid NOT NULL,
  channel      text NOT NULL,
  seller_id    uuid NOT NULL,
  delay_hours  integer NOT NULL DEFAULT 3,
  max_per_cart integer NOT NULL DEFAULT 1,
  daily_limit  integer NOT NULL DEFAULT 20,
  total_limit  integer,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_cart_reminder_settings_pkey PRIMARY KEY (store_id, channel),
  CONSTRAINT store_cart_reminder_settings_store_id_fkey FOREIGN KEY (store_id)
    REFERENCES public.stores(id) ON DELETE CASCADE,
  CONSTRAINT store_cart_reminder_settings_seller_id_fkey FOREIGN KEY (seller_id)
    REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT store_cart_reminder_settings_channel_check CHECK (channel IN ('whatsapp', 'email')),
  CONSTRAINT store_cart_reminder_settings_delay_check CHECK (delay_hours IN (1, 2, 3, 6, 12, 24)),
  CONSTRAINT store_cart_reminder_settings_max_per_cart_check CHECK (max_per_cart BETWEEN 1 AND 3),
  CONSTRAINT store_cart_reminder_settings_daily_limit_check CHECK (daily_limit BETWEEN 1 AND 500),
  CONSTRAINT store_cart_reminder_settings_total_limit_check CHECK (total_limit IS NULL OR total_limit BETWEEN 1 AND 100000)
);

CREATE INDEX IF NOT EXISTS store_cart_reminder_settings_seller_idx
  ON public.store_cart_reminder_settings (seller_id);

ALTER TABLE public.store_cart_reminder_settings ENABLE ROW LEVEL SECURITY;

-- ── 2. One row per reminder ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.store_cart_reminder_sends (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id          uuid NOT NULL,
  seller_id         uuid NOT NULL,
  channel           text NOT NULL,
  -- Null once the lead is deleted.
  lead_id           uuid,
  attempt           integer NOT NULL,
  -- The phone in international digits, or the lower-cased email.
  recipient         text NOT NULL,
  locale            text NOT NULL DEFAULT 'ar',
  -- WhatsApp only: the outbox row that holds this reminder's state.
  message_id        uuid,
  -- Email only.
  status            text,
  unsubscribe_token text,
  sent_at           timestamptz,
  -- The order that closed the lead after this reminder.
  order_id          uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_cart_reminder_sends_attempt_key UNIQUE (lead_id, channel, attempt),
  CONSTRAINT store_cart_reminder_sends_store_id_fkey FOREIGN KEY (store_id)
    REFERENCES public.stores(id) ON DELETE CASCADE,
  CONSTRAINT store_cart_reminder_sends_seller_id_fkey FOREIGN KEY (seller_id)
    REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT store_cart_reminder_sends_lead_id_fkey FOREIGN KEY (lead_id)
    REFERENCES public.store_checkout_leads(id) ON DELETE SET NULL,
  CONSTRAINT store_cart_reminder_sends_message_id_fkey FOREIGN KEY (message_id)
    REFERENCES public.whatsapp_messages(id) ON DELETE SET NULL,
  CONSTRAINT store_cart_reminder_sends_order_id_fkey FOREIGN KEY (order_id)
    REFERENCES public.orders(id) ON DELETE SET NULL,
  CONSTRAINT store_cart_reminder_sends_attempt_check CHECK (attempt BETWEEN 1 AND 3),
  CONSTRAINT store_cart_reminder_sends_locale_check CHECK (locale IN ('ar', 'en')),
  CONSTRAINT store_cart_reminder_sends_channel_check CHECK (
    (channel = 'whatsapp' AND recipient ~ '^[1-9][0-9]{7,14}$'
      AND status IS NULL AND unsubscribe_token IS NULL)
    OR (channel = 'email' AND message_id IS NULL
      AND char_length(recipient) BETWEEN 3 AND 254 AND recipient = lower(recipient) AND position('@' IN recipient) > 1
      AND status IS NOT NULL AND status IN ('pending', 'sent', 'failed', 'skipped')
      AND unsubscribe_token IS NOT NULL AND char_length(unsubscribe_token) >= 32)
  )
);

-- The daily and overall limits, and the results.
CREATE INDEX IF NOT EXISTS store_cart_reminder_sends_store_created_idx
  ON public.store_cart_reminder_sends (store_id, channel, created_at DESC);
-- How often one person was reminded lately.
CREATE INDEX IF NOT EXISTS store_cart_reminder_sends_recipient_idx
  ON public.store_cart_reminder_sends (store_id, channel, recipient, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS store_cart_reminder_sends_token_key
  ON public.store_cart_reminder_sends (unsubscribe_token) WHERE unsubscribe_token IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS store_cart_reminder_sends_message_key
  ON public.store_cart_reminder_sends (message_id) WHERE message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS store_cart_reminder_sends_order_idx
  ON public.store_cart_reminder_sends (order_id) WHERE order_id IS NOT NULL;

ALTER TABLE public.store_cart_reminder_sends ENABLE ROW LEVEL SECURITY;

-- ── 3. The WhatsApp event ────────────────────────────────────────────────
DO $$
DECLARE
  def text;
  vals text[];
BEGIN
  SELECT pg_get_constraintdef(oid) INTO def
    FROM pg_constraint
   WHERE conrelid = 'public.whatsapp_messages'::regclass AND conname = 'whatsapp_messages_event_check';

  IF def IS NULL OR def NOT LIKE '%''cart_reminder''%' THEN
    -- Every quoted value of the live check (or 0205's list when there is none), plus the new one.
    SELECT array_agg(DISTINCT v ORDER BY v) INTO vals
      FROM (
        SELECT m[1] AS v FROM regexp_matches(coalesce(def, ''), '''([a-z_]+)''', 'g') AS m
        UNION
        SELECT unnest(ARRAY['order_placed', 'order_confirmed', 'order_shipped', 'order_out_for_delivery',
                            'order_delivered', 'order_cancelled', 'reply', 'seller_store_offline', 'cart_reminder'])
      ) x;

    IF def IS NOT NULL THEN
      ALTER TABLE public.whatsapp_messages DROP CONSTRAINT whatsapp_messages_event_check;
    END IF;
    EXECUTE format(
      'ALTER TABLE public.whatsapp_messages ADD CONSTRAINT whatsapp_messages_event_check CHECK (event IN (%s))',
      (SELECT string_agg(quote_literal(v), ', ' ORDER BY v) FROM unnest(vals) AS v)
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.whatsapp_messages'::regclass AND conname = 'whatsapp_messages_order_event_check'
       AND pg_get_constraintdef(oid) LIKE '%cart_reminder%'
  ) THEN
    ALTER TABLE public.whatsapp_messages DROP CONSTRAINT IF EXISTS whatsapp_messages_order_event_check;
    ALTER TABLE public.whatsapp_messages ADD CONSTRAINT whatsapp_messages_order_event_check CHECK (
      event = 'reply'
      OR (event = 'seller_store_offline' AND seller_id IS NOT NULL AND order_id IS NULL)
      OR (event = 'cart_reminder' AND seller_id IS NOT NULL AND store_id IS NOT NULL AND order_id IS NULL)
      OR (event <> 'cart_reminder' AND seller_id IS NOT NULL AND store_id IS NOT NULL AND order_id IS NOT NULL)
    );
  END IF;
END $$;

-- ── 4. Reminders stopped, order messages kept ────────────────────────────
ALTER TABLE public.whatsapp_contacts ADD COLUMN IF NOT EXISTS marketing_opted_out_at timestamptz;

-- ── 5. Apps sold per message ─────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.store_app_installs'::regclass AND conname = 'store_app_installs_usage_unit_check'
       AND pg_get_constraintdef(oid) LIKE '%''message''%'
  ) THEN
    ALTER TABLE public.store_app_installs DROP CONSTRAINT IF EXISTS store_app_installs_usage_unit_check;
    ALTER TABLE public.store_app_installs ADD CONSTRAINT store_app_installs_usage_unit_check CHECK (
      usage_unit IS NULL OR usage_unit IN ('action', 'message', 'minute', 'hour', 'day')
    );
  END IF;
END $$;

-- ── 6. The leads of one cart ─────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS store_checkout_leads_cart_idx
  ON public.store_checkout_leads (cart_id) WHERE cart_id IS NOT NULL;

COMMIT;
