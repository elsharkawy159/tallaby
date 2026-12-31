-- 0252_merchant_invite_emails.sql: what the worker needs to send the emails of 0251
-- (ROADMAP.md F-202d, docs/superpowers/specs/2026-12-30-sales-platform-design.md section 9).
--
--   1. merchant_invites: how often the email that is due was tried, when the next try may
--      start, and the id of the newest try. Two workers never take the same invite.
--   2. merchant_invite_stop_links: the "Don't email me again" link of every email, as a hash.
--      An invite can have several emails (a second try, the reminder), and the link in each
--      of them must keep working. So this replaces merchant_invites.opt_out_token_hash, which
--      held only one and which no code has ever written.
--
-- Server-only: RLS on, no policies, nothing granted to anon or authenticated. Idempotent.
-- Must be on production BEFORE the deploy of its code, right after 0251: the worker reads the
-- columns every minute, and every read of an invite selects them.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0252_merchant_invite_emails.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code; the links in emails already sent stop working):
--   DROP TABLE public.merchant_invite_stop_links;
--   ALTER TABLE public.merchant_invites DROP COLUMN email_tries, DROP COLUMN next_email_at, DROP COLUMN email_ref;

SET lock_timeout = '5s';

ALTER TABLE public.merchant_invites
  -- Of the email that is due now: the invite, later its reminder.
  ADD COLUMN IF NOT EXISTS email_tries smallint NOT NULL DEFAULT 0,
  -- Nobody takes it before this. Empty: at once.
  ADD COLUMN IF NOT EXISTS next_email_at timestamptz,
  -- email_deliveries.reference_id of the newest try.
  ADD COLUMN IF NOT EXISTS email_ref uuid,
  -- Takes the two checks that name it along: they come back below.
  DROP COLUMN IF EXISTS opt_out_token_hash;

ALTER TABLE public.merchant_invites
  DROP CONSTRAINT IF EXISTS merchant_invites_channel_check,
  DROP CONSTRAINT IF EXISTS merchant_invites_token_check;
ALTER TABLE public.merchant_invites
  ADD CONSTRAINT merchant_invites_channel_check CHECK (
    channel = 'email' AND email_hash IS NOT NULL AND expires_at IS NOT NULL
    OR channel = 'whatsapp' AND email IS NULL AND email_hash IS NULL AND expires_at IS NULL AND token_hash IS NULL),
  ADD CONSTRAINT merchant_invites_token_check CHECK (token_hash ~ '^[0-9a-f]{64}$' AND email_hash ~ '^[0-9a-f]{64}$');

-- What the worker looks for every minute.
CREATE INDEX IF NOT EXISTS merchant_invites_queued_idx ON public.merchant_invites (created_at) WHERE state = 'queued';
CREATE INDEX IF NOT EXISTS merchant_invites_reminder_idx ON public.merchant_invites (sent_at)
  WHERE sender_kind = 'partner' AND channel = 'email' AND state IN ('sent', 'opened') AND reminded_at IS NULL;

CREATE TABLE IF NOT EXISTS public.merchant_invite_stop_links (
  -- SHA-256, hex, of the token. The token itself is only ever in the email.
  token_hash text PRIMARY KEY,
  -- The address it stops, as merchant_invites.email_hash has it.
  email_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT merchant_invite_stop_links_hash_check CHECK (token_hash ~ '^[0-9a-f]{64}$' AND email_hash ~ '^[0-9a-f]{64}$')
);

ALTER TABLE public.merchant_invite_stop_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.merchant_invite_stop_links FROM PUBLIC, anon, authenticated;

RESET lock_timeout;
