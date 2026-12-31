-- 0250_sales_invitations.sql: the last invitation of each sales employee
-- (ROADMAP.md F-202d, docs/superpowers/specs/2026-12-30-sales-platform-design.md
-- section 4).
--
-- One row per person, replaced by each new try, also one that fails, and deleted when they sign in:
-- what is known about its email (sending, sent, unknown, failed), the address it went
-- to, and the hash of its one-time token. The token itself is only ever in the email.
--
-- Only adds a table, server-only: RLS on, no policies, nothing granted to anon or
-- authenticated. Nothing live reads it. Idempotent. Must be on production BEFORE the
-- deploy of its code, after 0247.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0250_sales_invitations.sql
-- or as one query in a SQL editor.
--
-- Rollback (open invitations stop working, and can be sent again):
--   DROP TABLE public.sales_invitations;

SET lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.sales_invitations (
  member_id uuid PRIMARY KEY,
  -- New for every try: the email is sent under it, once.
  invitation_id uuid NOT NULL,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'sending',
  -- SHA-256, hex. Empty until the backend makes the link: it does that once per invitation.
  token_hash text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_invitations_invitation_id_key UNIQUE (invitation_id),
  CONSTRAINT sales_invitations_token_hash_key UNIQUE (token_hash),
  CONSTRAINT sales_invitations_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.sales_members(id) ON DELETE CASCADE,
  CONSTRAINT sales_invitations_email_check CHECK (char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT sales_invitations_status_check CHECK (status IN ('sending', 'sent', 'unknown', 'failed')),
  CONSTRAINT sales_invitations_token_check CHECK (token_hash ~ '^[0-9a-f]{64}$' AND (token_hash IS NULL) = (expires_at IS NULL))
);

ALTER TABLE public.sales_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.sales_invitations FROM PUBLIC, anon, authenticated;

RESET lock_timeout;
