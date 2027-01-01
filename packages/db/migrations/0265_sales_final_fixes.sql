-- 0265_sales_final_fixes.sql: what the final review of the sales team's leads found
-- (ROADMAP.md F-202d).
--
--   1. The history of a lead keeps the hash of an address the lead had before. When that
--      address was a merchant's who deleted their account, the hash becomes `none`, also in a
--      lead that isn't forgotten because it has another address by now. Empty would be wrong:
--      then the address after it would be read as the one of that time. The trigger of 0260
--      lets exactly this change through, and nothing else new.
--   2. An index on the hash of the address a store signed up with: an invite is refused for it,
--      also after the store changed its address, without reading every store.
--
-- Changes no row. Idempotent. RUN IT AGAIN AFTER EVERY RUN OF 0258 OR 0260, which put their
-- older trigger function back. Must be on production after 0260 and BEFORE the deploy of its
-- code: without it a deleted merchant's leads aren't forgotten.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0265_sales_final_fixes.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code): the function again as 0260 has it, then
--   DROP INDEX public.sellers_signup_email_idx;

SET lock_timeout = '5s';

CREATE INDEX IF NOT EXISTS sellers_signup_email_idx ON public.sellers ((signup_origin->>'emailHash')) WHERE signup_origin->>'emailHash' IS NOT NULL;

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
  -- The hash of a deleted merchant's address, and only that.
  IF TG_OP = 'UPDATE' AND OLD.email_hash_before IS NOT NULL AND NEW.email_hash_before = 'none'
     AND to_jsonb(NEW) - 'email_hash_before' = to_jsonb(OLD) - 'email_hash_before' THEN
    RETURN NEW;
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
