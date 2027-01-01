-- 0260_sales_leads_forgotten.sql: a lead forgets the merchant who deleted their account
-- (ROADMAP.md F-202d), as their invites do, and remembers that a person edited it.
--
--   1. sales_leads.forgotten_at: when the names, contacts, addresses, texts and score were
--      emptied. The statuses, the dates, who had the lead, its invite and its merchant's id
--      stay. Such a lead needs no name and no phone or email.
--   2. The history has a new kind, `edit`: a person changed fields of the lead. Its row has
--      the names of the fields (changed_fields), never a value. When the email changed,
--      email_hash_before has the hash of the one before, as merchant_invites.email_hash has
--      it, or `none`: a merchant counts for a lead by its email at the sign-up.
--   3. The history of a forgotten lead may lose its texts and those hashes, and nothing else
--      of it can change.
--
-- Only touches 0258's tables. Idempotent. RUN IT AGAIN AFTER EVERY RUN OF 0258, which puts its
-- older trigger function back. Must be on production right after 0258 and BEFORE the deploy of
-- its code: every read of a lead selects the new columns, and a sign-up looks for leads.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0260_sales_leads_forgotten.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code, and only when no lead has forgotten_at and no
-- history row is an `edit`): add the three checks and the function again as 0258 has them, then
--   ALTER TABLE public.sales_leads DROP COLUMN forgotten_at;
--   ALTER TABLE public.sales_lead_activities DROP COLUMN changed_fields, DROP COLUMN email_hash_before;

SET lock_timeout = '5s';

ALTER TABLE public.sales_leads ADD COLUMN IF NOT EXISTS forgotten_at timestamptz;

ALTER TABLE public.sales_leads
  DROP CONSTRAINT IF EXISTS sales_leads_name_check,
  DROP CONSTRAINT IF EXISTS sales_leads_reachable_check,
  ADD CONSTRAINT sales_leads_name_check CHECK (forgotten_at IS NOT NULL OR business_name IS NOT NULL OR contact_name IS NOT NULL),
  ADD CONSTRAINT sales_leads_reachable_check CHECK (forgotten_at IS NOT NULL OR phone_key IS NOT NULL OR email_key IS NOT NULL);

ALTER TABLE public.sales_lead_activities
  ADD COLUMN IF NOT EXISTS changed_fields text[],
  ADD COLUMN IF NOT EXISTS email_hash_before text;

ALTER TABLE public.sales_lead_activities
  DROP CONSTRAINT IF EXISTS sales_lead_activities_kind_check,
  DROP CONSTRAINT IF EXISTS sales_lead_activities_edit_check,
  ADD CONSTRAINT sales_lead_activities_kind_check CHECK (kind IN ('call', 'whatsapp', 'email', 'meeting', 'note', 'status', 'assignment', 'system', 'edit')),
  ADD CONSTRAINT sales_lead_activities_edit_check CHECK (
    (kind = 'edit') = (changed_fields IS NOT NULL) AND (email_hash_before IS NULL OR (kind = 'edit' AND email_hash_before ~ '^([0-9a-f]{64}|none)$')));

-- Only edits that changed an email, so it stays small: a sign-up asks it.
CREATE INDEX IF NOT EXISTS sales_lead_activities_email_before_idx ON public.sales_lead_activities (email_hash_before) WHERE email_hash_before IS NOT NULL;

CREATE OR REPLACE FUNCTION public.sales_lead_activities_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
BEGIN
  -- Deleted with its lead, which is gone by then.
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.sales_leads WHERE id = OLD.lead_id) THEN
    RETURN OLD;
  END IF;
  -- The text and the email's hash of a forgotten lead, and only those.
  IF TG_OP = 'UPDATE' AND NEW.text IS NULL AND NEW.email_hash_before IS NULL
     AND to_jsonb(NEW) - 'text' - 'email_hash_before' = to_jsonb(OLD) - 'text' - 'email_hash_before'
     AND EXISTS (SELECT 1 FROM public.sales_leads WHERE id = OLD.lead_id AND forgotten_at IS NOT NULL) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'sales_lead_activities rows are only added (%)', TG_OP USING ERRCODE = 'check_violation';
END;
$fn$;
REVOKE ALL ON FUNCTION public.sales_lead_activities_guard() FROM PUBLIC, anon, authenticated;

RESET lock_timeout;
