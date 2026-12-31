-- 0258_sales_leads.sql: leads of Tallaby's sales team (ROADMAP.md F-202d,
-- docs/superpowers/specs/2026-12-30-sales-platform-design.md section 10).
--
--   1. sales_lead_imports: the files an admin imported, with what became of their rows.
--   2. sales_leads: one row per business that may open a store. At most one open lead per
--      phone and per email, held by two unique indexes on their normalised forms.
--   3. sales_lead_activities: what happened to a lead, one row each. Rows are only added
--      (trigger `sales_lead_activities_only_added`), and go with their lead.
--
-- Ids of employees, admins, invites and merchants are plain, as in 0251 and 0254: nothing
-- here locks a table in use, now or later, and no sign-up waits for a lead.
--
-- Only adds tables, server-only: RLS on, no policies, nothing granted to anon or
-- authenticated. Nothing live reads them. Idempotent. Must be on production BEFORE the
-- deploy of its code: ending somebody's work in Admin › Sales team frees their leads.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0258_sales_leads.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code; every lead and its history is lost):
--   DROP TABLE public.sales_lead_activities, public.sales_leads, public.sales_lead_imports;
--   DROP FUNCTION public.sales_lead_activities_guard();

SET lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.sales_lead_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name text NOT NULL,
  -- Which column of the file is which field.
  mapping jsonb NOT NULL DEFAULT '{}',
  -- How many rows ended with each result.
  counts jsonb NOT NULL DEFAULT '{}',
  -- users.id of the admin.
  created_by uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  CONSTRAINT sales_lead_imports_file_name_check CHECK (char_length(file_name) BETWEEN 1 AND 255),
  CONSTRAINT sales_lead_imports_json_check CHECK (jsonb_typeof(mapping) = 'object' AND jsonb_typeof(counts) = 'object')
);

CREATE TABLE IF NOT EXISTS public.sales_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name text,
  contact_name text,
  -- As it was typed; the key is in lower case.
  email text,
  email_key text,
  -- As people write it, 01012345678 or +966512345678; the key is digits with the country's code.
  phone text,
  phone_key text,
  -- One of INVITE_INDUSTRIES (@workspace/lib/sales/invites).
  industry text,
  city text,
  website text,
  -- One address a line, five at most.
  social_links text,
  -- Where the lead was found.
  source text,
  score smallint,
  note text,
  -- The words of both names, folded by `searchWords` (leads.lib.ts), for the search.
  search_words text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new',
  status_at timestamptz NOT NULL DEFAULT now(),
  -- sales_members.id.
  owner_member_id uuid,
  -- sales_members.id of the manager whose team has it, while nobody owns it.
  team_manager_id uuid,
  -- A Cairo day.
  next_follow_up date,
  last_contacted_at timestamptz,
  -- merchant_invites.id and sellers.id.
  invite_id uuid,
  merchant_account_id uuid,
  import_id uuid,
  -- sales_members.id of an employee, or users.id of an admin.
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_leads_import_id_fkey FOREIGN KEY (import_id) REFERENCES public.sales_lead_imports(id) ON DELETE SET NULL,
  CONSTRAINT sales_leads_name_check CHECK (business_name IS NOT NULL OR contact_name IS NOT NULL),
  CONSTRAINT sales_leads_reachable_check CHECK (phone_key IS NOT NULL OR email_key IS NOT NULL),
  CONSTRAINT sales_leads_keys_check CHECK (
    (email IS NULL) = (email_key IS NULL) AND (phone IS NULL) = (phone_key IS NULL)
    AND (phone_key IS NULL OR phone_key ~ '^[1-9][0-9]{7,14}$')),
  CONSTRAINT sales_leads_text_check CHECK (
    char_length(business_name) BETWEEN 1 AND 100 AND char_length(contact_name) BETWEEN 1 AND 100
    AND char_length(email) <= 254 AND char_length(email_key) <= 254 AND char_length(phone) <= 32
    AND char_length(industry) <= 40 AND char_length(city) <= 60 AND char_length(source) <= 100
    AND char_length(website) <= 300 AND char_length(social_links) <= 1504 AND char_length(note) <= 2000),
  CONSTRAINT sales_leads_web_check CHECK (
    website ~ '^https?://[^[:space:]]+$' AND social_links ~ '^https?://[^[:space:]]+([[:space:]]https?://[^[:space:]]+){0,4}$'),
  CONSTRAINT sales_leads_score_check CHECK (score BETWEEN 0 AND 100),
  CONSTRAINT sales_leads_status_check CHECK (status IN (
    'new', 'contacted', 'no_response', 'interested', 'follow_up', 'not_interested', 'invited', 'registered', 'paid')),
  CONSTRAINT sales_leads_holder_check CHECK (owner_member_id IS NULL OR team_manager_id IS NULL)
);

-- An open lead: every status but these two.
CREATE UNIQUE INDEX IF NOT EXISTS sales_leads_open_phone_key ON public.sales_leads (phone_key)
  WHERE phone_key IS NOT NULL AND status NOT IN ('not_interested', 'paid');
CREATE UNIQUE INDEX IF NOT EXISTS sales_leads_open_email_key ON public.sales_leads (email_key)
  WHERE email_key IS NOT NULL AND status NOT IN ('not_interested', 'paid');
CREATE INDEX IF NOT EXISTS sales_leads_owner_idx ON public.sales_leads (owner_member_id, status);
CREATE INDEX IF NOT EXISTS sales_leads_team_idx ON public.sales_leads (team_manager_id) WHERE team_manager_id IS NOT NULL;
-- The four orders of the list. The follow-ups' one also finds what is due.
CREATE INDEX IF NOT EXISTS sales_leads_created_idx ON public.sales_leads (created_at, id);
CREATE INDEX IF NOT EXISTS sales_leads_follow_up_idx ON public.sales_leads (next_follow_up, id DESC);
CREATE INDEX IF NOT EXISTS sales_leads_score_idx ON public.sales_leads (score DESC NULLS LAST, id DESC);
CREATE INDEX IF NOT EXISTS sales_leads_contacted_idx ON public.sales_leads (last_contacted_at DESC NULLS LAST, id DESC);
CREATE INDEX IF NOT EXISTS sales_leads_created_by_idx ON public.sales_leads (created_by, created_at);
CREATE INDEX IF NOT EXISTS sales_leads_import_idx ON public.sales_leads (import_id) WHERE import_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS sales_leads_invite_idx ON public.sales_leads (invite_id) WHERE invite_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS sales_leads_merchant_idx ON public.sales_leads (merchant_account_id) WHERE merchant_account_id IS NOT NULL;
-- The search: the start of a word, of a phone or of an email.
CREATE INDEX IF NOT EXISTS sales_leads_words_idx ON public.sales_leads USING gin (to_tsvector('simple'::regconfig, search_words));
CREATE INDEX IF NOT EXISTS sales_leads_phone_idx ON public.sales_leads (phone_key text_pattern_ops);
CREATE INDEX IF NOT EXISTS sales_leads_email_idx ON public.sales_leads (email_key text_pattern_ops);

CREATE TABLE IF NOT EXISTS public.sales_lead_activities (
  -- In the order they were saved.
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  lead_id uuid NOT NULL,
  kind text NOT NULL,
  text text,
  -- A status, or for an assignment `member:<id>` or `team:<id of its manager>`; NULL: nobody.
  from_value text,
  to_value text,
  -- Who did it: `member` with a sales_members.id, `admin` with a users.id; NULL: the system.
  actor_kind text,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_lead_activities_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.sales_leads(id) ON DELETE CASCADE,
  CONSTRAINT sales_lead_activities_kind_check CHECK (kind IN ('call', 'whatsapp', 'email', 'meeting', 'note', 'status', 'assignment', 'system')),
  CONSTRAINT sales_lead_activities_text_check CHECK (char_length(text) <= 2000 AND char_length(from_value) <= 60 AND char_length(to_value) <= 60),
  CONSTRAINT sales_lead_activities_actor_check CHECK (
    (actor_kind IS NULL) = (actor_id IS NULL) AND (actor_kind IS NULL OR actor_kind IN ('member', 'admin')))
);
CREATE INDEX IF NOT EXISTS sales_lead_activities_lead_idx ON public.sales_lead_activities (lead_id, id);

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
  RAISE EXCEPTION 'sales_lead_activities rows are only added (%)', TG_OP USING ERRCODE = 'check_violation';
END;
$fn$;
REVOKE ALL ON FUNCTION public.sales_lead_activities_guard() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER sales_lead_activities_only_added
  BEFORE UPDATE OR DELETE ON public.sales_lead_activities
  FOR EACH ROW EXECUTE FUNCTION public.sales_lead_activities_guard();

ALTER TABLE public.sales_lead_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_lead_activities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.sales_lead_imports, public.sales_leads, public.sales_lead_activities FROM PUBLIC, anon, authenticated;
-- Also the counter behind the ids: Supabase gives new ones to both roles.
REVOKE ALL ON SEQUENCE public.sales_lead_activities_id_seq FROM PUBLIC, anon, authenticated;

RESET lock_timeout;
