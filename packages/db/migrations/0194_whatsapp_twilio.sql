-- 0194_whatsapp_twilio.sql: Twilio as a second WhatsApp provider
-- (ROADMAP.md F-109f; design in docs/superpowers/specs/2026-12-01-whatsapp-twilio-design.md §5.6).
--
-- Adds a `provider` ('meta' | 'twilio') to the WhatsApp tables from 0180:
--  1. whatsapp_settings: the active provider (default 'twilio') and Twilio's
--     per-message fee in micro-USD (default 5000 = $0.005; editable in Admin).
--  2. whatsapp_messages: the provider that sent the row (default 'meta', the
--     old rows) and that provider's own fee in micro-USD.
--  3. whatsapp_inbound: the provider the inbound message came through.
--  4. whatsapp_templates: the provider the template is registered with,
--     Twilio's Content SID, and the primary key (provider, name, language).
--
-- Additive and idempotent: safe to re-run. No row is deleted or rewritten;
-- existing rows get the 'meta' default (the settings row gets 'twilio', the
-- new default provider). Server-only tables: RLS is already on from 0180.
-- NOT applied anywhere yet. Apply RIGHT AFTER 0180 (it raises if 0180 is
-- missing), on staging, then production with owner approval, BEFORE deploying
-- code that reads these columns.
--
-- Rollback (before any Twilio row exists): drop the new columns and restore
-- the (name, language) primary key on whatsapp_templates.

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.whatsapp_settings') IS NULL THEN
    RAISE EXCEPTION '0194 needs 0180 first';
  END IF;
END $$;

-- ── 1. whatsapp_settings ─────────────────────────────────────────────────
ALTER TABLE public.whatsapp_settings ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'twilio';
ALTER TABLE public.whatsapp_settings ADD COLUMN IF NOT EXISTS twilio_fee_micros integer NOT NULL DEFAULT 5000;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_settings_provider_check'
                 AND conrelid = 'public.whatsapp_settings'::regclass) THEN
    ALTER TABLE public.whatsapp_settings ADD CONSTRAINT whatsapp_settings_provider_check
      CHECK (provider IN ('meta', 'twilio'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_settings_twilio_fee_check'
                 AND conrelid = 'public.whatsapp_settings'::regclass) THEN
    ALTER TABLE public.whatsapp_settings ADD CONSTRAINT whatsapp_settings_twilio_fee_check
      CHECK (twilio_fee_micros >= 0);
  END IF;
END $$;

-- ── 2. whatsapp_messages ─────────────────────────────────────────────────
ALTER TABLE public.whatsapp_messages ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'meta';
ALTER TABLE public.whatsapp_messages ADD COLUMN IF NOT EXISTS provider_fee_micros integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_messages_provider_check'
                 AND conrelid = 'public.whatsapp_messages'::regclass) THEN
    ALTER TABLE public.whatsapp_messages ADD CONSTRAINT whatsapp_messages_provider_check
      CHECK (provider IN ('meta', 'twilio'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_messages_provider_fee_check'
                 AND conrelid = 'public.whatsapp_messages'::regclass) THEN
    ALTER TABLE public.whatsapp_messages ADD CONSTRAINT whatsapp_messages_provider_fee_check
      CHECK (provider_fee_micros >= 0);
  END IF;
END $$;

-- ── 3. whatsapp_inbound ──────────────────────────────────────────────────
ALTER TABLE public.whatsapp_inbound ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'meta';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_inbound_provider_check'
                 AND conrelid = 'public.whatsapp_inbound'::regclass) THEN
    ALTER TABLE public.whatsapp_inbound ADD CONSTRAINT whatsapp_inbound_provider_check
      CHECK (provider IN ('meta', 'twilio'));
  END IF;
END $$;

-- ── 4. whatsapp_templates ────────────────────────────────────────────────
ALTER TABLE public.whatsapp_templates ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'meta';
-- Twilio's Content SID (HX + 32 hex); null for Meta rows and not-yet-created ones.
ALTER TABLE public.whatsapp_templates ADD COLUMN IF NOT EXISTS content_sid text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_templates_provider_check'
                 AND conrelid = 'public.whatsapp_templates'::regclass) THEN
    ALTER TABLE public.whatsapp_templates ADD CONSTRAINT whatsapp_templates_provider_check
      CHECK (provider IN ('meta', 'twilio'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_templates_content_sid_check'
                 AND conrelid = 'public.whatsapp_templates'::regclass) THEN
    ALTER TABLE public.whatsapp_templates ADD CONSTRAINT whatsapp_templates_content_sid_check
      CHECK (content_sid IS NULL OR content_sid ~ '^HX[0-9a-fA-F]{32}$');
  END IF;
END $$;

-- Primary key (name, language) -> (provider, name, language), only while it
-- still has the 0180 shape.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint
             WHERE conname = 'whatsapp_templates_pkey'
               AND conrelid = 'public.whatsapp_templates'::regclass
               AND pg_get_constraintdef(oid) = 'PRIMARY KEY (name, language)') THEN
    ALTER TABLE public.whatsapp_templates DROP CONSTRAINT whatsapp_templates_pkey;
    ALTER TABLE public.whatsapp_templates ADD CONSTRAINT whatsapp_templates_pkey
      PRIMARY KEY (provider, name, language);
  END IF;
END $$;

COMMIT;
