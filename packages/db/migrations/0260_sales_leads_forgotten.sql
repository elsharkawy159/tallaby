-- 0260_sales_leads_forgotten.sql: a lead forgets the merchant who deleted their account
-- (ROADMAP.md F-202d), as their invites do.
--
--   1. sales_leads.forgotten_at: when the names, contacts, addresses, texts and score were
--      emptied. The statuses, the dates, who had the lead, its invite and its merchant's id
--      stay. Such a lead needs no name and no phone or email.
--   2. The history of such a lead may lose its texts, and nothing else of it can change.
--
-- Only touches 0258's tables. Idempotent. Must be on production right after 0258 and BEFORE
-- the deploy of its code: every read of a lead selects the new column, and a sign-up looks
-- for leads.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0260_sales_leads_forgotten.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code, and only when no lead has forgotten_at): add both
-- checks and the function again as 0258 has them, then
--   ALTER TABLE public.sales_leads DROP COLUMN forgotten_at;

SET lock_timeout = '5s';

ALTER TABLE public.sales_leads ADD COLUMN IF NOT EXISTS forgotten_at timestamptz;

ALTER TABLE public.sales_leads
  DROP CONSTRAINT IF EXISTS sales_leads_name_check,
  DROP CONSTRAINT IF EXISTS sales_leads_reachable_check,
  ADD CONSTRAINT sales_leads_name_check CHECK (forgotten_at IS NOT NULL OR business_name IS NOT NULL OR contact_name IS NOT NULL),
  ADD CONSTRAINT sales_leads_reachable_check CHECK (forgotten_at IS NOT NULL OR phone_key IS NOT NULL OR email_key IS NOT NULL);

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
  -- The text of a forgotten lead, and only that.
  IF TG_OP = 'UPDATE' AND NEW.text IS NULL AND to_jsonb(NEW) - 'text' = to_jsonb(OLD) - 'text'
     AND EXISTS (SELECT 1 FROM public.sales_leads WHERE id = OLD.lead_id AND forgotten_at IS NOT NULL) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'sales_lead_activities rows are only added (%)', TG_OP USING ERRCODE = 'check_violation';
END;
$fn$;
REVOKE ALL ON FUNCTION public.sales_lead_activities_guard() FROM PUBLIC, anon, authenticated;

RESET lock_timeout;
