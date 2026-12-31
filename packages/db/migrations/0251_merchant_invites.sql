-- 0251_merchant_invites.sql: merchants invited by a partner or by one of Tallaby's
-- own sales employees (ROADMAP.md F-202d,
-- docs/superpowers/specs/2026-12-30-sales-platform-design.md sections 8 and 9).
--
--   1. merchant_invites: one row per invite. `email` ones can win a merchant for who
--      sent them; a partner's `whatsapp` one is only a note in their list, because
--      that message carries their normal link. The token itself is only ever in the
--      email; here is its hash. Not `sales_invitations` (0250): that one invites an
--      employee.
--   2. merchant_invite_opt_outs: a hash of each address that asked for no more.
--
-- Ids of senders and merchants are plain: a deleted merchant changes nothing here, and
-- a sign-up never waits for a row of a partner or an employee that somebody is editing.
--
-- Only adds tables, server-only: RLS on, no policies, nothing granted to anon or
-- authenticated. Nothing live reads them. Idempotent. Must be on production BEFORE the
-- deploy of its code, after 0250: every sign-up reads the first one, and without it no
-- sign-up fails, but where merchants come from waits for the daily repair.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0251_merchant_invites.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code; it forgets who asked for no more emails):
--   DROP TABLE public.merchant_invites, public.merchant_invite_opt_outs;

SET lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.merchant_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_kind text NOT NULL,
  -- partners.id or sales_members.id, plain.
  sender_id uuid NOT NULL,
  channel text NOT NULL,
  -- The person's name. Plain text without links: it is shown in the email.
  merchant_name text,
  -- Typed by an employee, for the team only.
  business_name text,
  phone text,
  notes text,
  -- As it was typed.
  email text,
  -- SHA-256, hex, of the address in lower case: everything that compares addresses uses it.
  -- The address and what else is known of the person can be emptied; this stays.
  email_hash text,
  locale text NOT NULL DEFAULT 'ar',
  -- A partner's own name for where they shared it.
  source text,
  -- SHA-256, hex. Empty until the first email is sent; a new email replaces it.
  token_hash text,
  -- The same for the "Don't email me again" link of that email.
  opt_out_token_hash text,
  state text NOT NULL,
  -- Why it wasn't delivered; `failed`: the email couldn't be sent; `not_allowed`: its sender may not invite any more. Never shown: a partner may not learn who has an account.
  not_delivered_reason text,
  -- When its email went out. It counts from here.
  sent_at timestamptz,
  reminded_at timestamptz,
  opened_at timestamptz,
  expires_at timestamptz,
  -- When it was cancelled or found undeliverable. It counts for a merchant who registered before.
  ended_at timestamptz,
  registered_at timestamptz,
  -- sellers.id, plain.
  merchant_account_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT merchant_invites_token_hash_key UNIQUE (token_hash),
  CONSTRAINT merchant_invites_opt_out_token_hash_key UNIQUE (opt_out_token_hash),
  CONSTRAINT merchant_invites_sender_check CHECK (
    sender_kind = 'partner' AND business_name IS NULL AND phone IS NULL AND notes IS NULL
    OR sender_kind = 'employee' AND channel = 'email' AND source IS NULL),
  CONSTRAINT merchant_invites_channel_check CHECK (
    channel = 'email' AND email_hash IS NOT NULL AND expires_at IS NOT NULL
    OR channel = 'whatsapp' AND email IS NULL AND email_hash IS NULL AND expires_at IS NULL AND token_hash IS NULL AND opt_out_token_hash IS NULL),
  CONSTRAINT merchant_invites_text_check CHECK (
    char_length(merchant_name) <= 60 AND char_length(business_name) <= 100 AND char_length(phone) <= 32
    AND char_length(notes) <= 1000 AND char_length(source) <= 30 AND char_length(email) <= 254),
  CONSTRAINT merchant_invites_locale_check CHECK (locale IN ('ar', 'en')),
  CONSTRAINT merchant_invites_token_check CHECK (
    token_hash ~ '^[0-9a-f]{64}$' AND opt_out_token_hash ~ '^[0-9a-f]{64}$' AND email_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT merchant_invites_state_check CHECK (state IN ('queued', 'sent', 'not_delivered', 'opened', 'registered', 'cancelled')),
  CONSTRAINT merchant_invites_reason_check CHECK (
    (state = 'not_delivered') = (not_delivered_reason IS NOT NULL)
    AND (not_delivered_reason IS NULL OR not_delivered_reason IN ('account', 'opted_out', 'bounced', 'failed', 'not_allowed', 'other_partner', 'team'))),
  CONSTRAINT merchant_invites_ended_check CHECK ((state IN ('cancelled', 'not_delivered')) = (ended_at IS NOT NULL)),
  CONSTRAINT merchant_invites_registered_check CHECK (
    (state = 'registered') = (registered_at IS NOT NULL) AND (registered_at IS NULL) = (merchant_account_id IS NULL))
);

CREATE INDEX IF NOT EXISTS merchant_invites_sender_idx ON public.merchant_invites (sender_kind, sender_id, created_at);
CREATE INDEX IF NOT EXISTS merchant_invites_email_idx ON public.merchant_invites (email_hash, created_at)
  WHERE email_hash IS NOT NULL;
-- What all partners sent today.
CREATE INDEX IF NOT EXISTS merchant_invites_partner_day_idx ON public.merchant_invites (created_at)
  WHERE sender_kind = 'partner' AND channel = 'email';

CREATE TABLE IF NOT EXISTS public.merchant_invite_opt_outs (
  -- SHA-256, hex, of the address in lower case.
  email_hash text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT merchant_invite_opt_outs_hash_check CHECK (email_hash ~ '^[0-9a-f]{64}$')
);

ALTER TABLE public.merchant_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_invite_opt_outs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.merchant_invites, public.merchant_invite_opt_outs FROM PUBLIC, anon, authenticated;

RESET lock_timeout;
