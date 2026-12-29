-- 0229_talent_jobs_proposals.sql (owner asked for step 4 on 2026-12-29; ROADMAP.md F-189d)
-- docs/superpowers/specs/2026-12-29-tallaby-talent-design.md §7
--
-- Jobs and proposals on talent.tallaby.com.
--
--   * talent_jobs: what a client needs done. `whatsapp` is null unless the
--     client switched it on. `store_id` is a note for the client: it gives a
--     freelancer no access, and a trigger refuses a store of someone else.
--   * talent_proposals: one active one per freelancer and job, one accepted one
--     per job, and never on your own job.
--   * talent_invitations: a client asked a freelancer to look at a job.
--   * talent_blocked_texts: what the automatic check refused, the reviews
--     people asked for, and the 24-hour sending pauses.
--   * talent_settings: how many proposals a day, open jobs, and refused texts
--     before a pause.
--   * Two admin bells: a review was asked for, and sending was paused.
--
-- Server-only tables: RLS on, no policies. Additive and idempotent. Apply after
-- 0228, BEFORE deploying the code: Talent and Admin select the new settings
-- columns. Production only with owner approval. Undo: drop the four tables, the
-- two functions, the three settings columns and the two bell types.

BEGIN;

ALTER TABLE public.talent_settings
  ADD COLUMN IF NOT EXISTS max_proposals_per_day integer NOT NULL DEFAULT 10
    CONSTRAINT talent_settings_max_proposals_check CHECK (max_proposals_per_day BETWEEN 1 AND 100),
  ADD COLUMN IF NOT EXISTS max_open_jobs integer NOT NULL DEFAULT 5
    CONSTRAINT talent_settings_max_open_jobs_check CHECK (max_open_jobs BETWEEN 1 AND 50),
  ADD COLUMN IF NOT EXISTS max_blocked_per_day integer NOT NULL DEFAULT 5
    CONSTRAINT talent_settings_max_blocked_check CHECK (max_blocked_per_day BETWEEN 2 AND 50);

CREATE TABLE IF NOT EXISTS public.talent_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Ends the public address, so a new title never breaks a link.
  short_id text NOT NULL DEFAULT substr(md5(gen_random_uuid()::text), 1, 10)
    CONSTRAINT talent_jobs_short_id_check CHECK (short_id ~ '^[0-9a-f]{10}$'),
  client_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  store_id uuid
    CONSTRAINT talent_jobs_store_id_fkey REFERENCES public.stores(id) ON DELETE SET NULL,
  title text NOT NULL
    CONSTRAINT talent_jobs_title_check CHECK (char_length(title) BETWEEN 5 AND 100),
  description text NOT NULL
    CONSTRAINT talent_jobs_description_check CHECK (char_length(description) BETWEEN 30 AND 5000),
  category text NOT NULL
    CONSTRAINT talent_jobs_category_fkey REFERENCES public.talent_categories(key) ON DELETE RESTRICT,
  skills text[] NOT NULL DEFAULT '{}'
    CONSTRAINT talent_jobs_skills_check CHECK (cardinality(skills) <= 10),
  -- open: freelancers name the price. fixed: budget_min only. range: both.
  budget_type text NOT NULL
    CONSTRAINT talent_jobs_budget_type_check CHECK (budget_type IN ('open', 'fixed', 'range')),
  budget_min numeric(10,2),
  budget_max numeric(10,2),
  currency text NOT NULL DEFAULT 'EGP'
    CONSTRAINT talent_jobs_currency_check CHECK (currency IN ('EGP', 'SAR', 'AED', 'USD')),
  duration_days integer
    CONSTRAINT talent_jobs_duration_check CHECK (duration_days BETWEEN 1 AND 365),
  experience text NOT NULL DEFAULT 'any'
    CONSTRAINT talent_jobs_experience_check CHECK (experience IN ('any', 'beginner', 'intermediate', 'expert')),
  work_place text NOT NULL DEFAULT 'remote'
    CONSTRAINT talent_jobs_work_place_check CHECK (work_place IN ('remote', 'on_site')),
  city text NOT NULL DEFAULT ''
    CONSTRAINT talent_jobs_city_check CHECK (char_length(city) <= 60),
  -- The last day to send a proposal, in Cairo time. After it the job is no longer public.
  apply_until date NOT NULL,
  -- Null: off. It reaches only the address a signed-in freelancer opens, never a page.
  whatsapp text
    CONSTRAINT talent_jobs_whatsapp_check CHECK (whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp_opens integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft'
    CONSTRAINT talent_jobs_status_check CHECK (status IN
      ('draft', 'needs_changes', 'in_review', 'open', 'paused', 'in_progress', 'completed', 'closed', 'cancelled', 'removed')),
  -- Admin's words, for a removed job or a refused review.
  admin_reason text
    CONSTRAINT talent_jobs_admin_reason_check CHECK (char_length(admin_reason) <= 500),
  opened_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT talent_jobs_budget_check CHECK (CASE budget_type
    WHEN 'open' THEN budget_min IS NULL AND budget_max IS NULL
    WHEN 'fixed' THEN budget_min IS NOT NULL AND budget_min > 0 AND budget_max IS NULL
    ELSE budget_min IS NOT NULL AND budget_max IS NOT NULL AND budget_min > 0 AND budget_max > budget_min END),
  -- For the foreign keys below, which carry the client along.
  CONSTRAINT talent_jobs_id_client_key UNIQUE (id, client_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS talent_jobs_short_id_idx ON public.talent_jobs (short_id);
CREATE INDEX IF NOT EXISTS talent_jobs_client_idx ON public.talent_jobs (client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS talent_jobs_open_idx ON public.talent_jobs (opened_at DESC) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS talent_jobs_store_idx ON public.talent_jobs (store_id) WHERE store_id IS NOT NULL;
ALTER TABLE public.talent_jobs ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL,
  client_id uuid NOT NULL,
  freelancer_id uuid NOT NULL
    CONSTRAINT talent_proposals_freelancer_id_fkey REFERENCES public.freelancers(user_id) ON DELETE CASCADE,
  letter text NOT NULL
    CONSTRAINT talent_proposals_letter_check CHECK (char_length(letter) BETWEEN 30 AND 3000),
  price numeric(10,2) NOT NULL
    CONSTRAINT talent_proposals_price_check CHECK (price > 0),
  currency text NOT NULL DEFAULT 'EGP'
    CONSTRAINT talent_proposals_currency_check CHECK (currency IN ('EGP', 'SAR', 'AED', 'USD')),
  delivery_days integer NOT NULL
    CONSTRAINT talent_proposals_delivery_check CHECK (delivery_days BETWEEN 1 AND 365),
  -- [{ "title": text, "amount": text }]
  milestones jsonb NOT NULL DEFAULT '[]'::jsonb
    CONSTRAINT talent_proposals_milestones_check CHECK (jsonb_typeof(milestones) = 'array' AND jsonb_array_length(milestones) <= 5),
  -- The last day the client can accept it, in Cairo time.
  valid_until date,
  -- expired: the job ended without this one.
  status text NOT NULL
    CONSTRAINT talent_proposals_status_check CHECK (status IN
      ('needs_changes', 'in_review', 'submitted', 'shortlisted', 'accepted', 'rejected', 'withdrawn', 'expired')),
  -- Admin's words when a review was refused.
  admin_reason text
    CONSTRAINT talent_proposals_admin_reason_check CHECK (char_length(admin_reason) <= 500),
  submitted_at timestamptz,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT talent_proposals_job_fkey FOREIGN KEY (job_id, client_id) REFERENCES public.talent_jobs(id, client_id) ON DELETE CASCADE,
  CONSTRAINT talent_proposals_not_own_job_check CHECK (client_id <> freelancer_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS talent_proposals_one_active_idx ON public.talent_proposals (job_id, freelancer_id)
  WHERE status IN ('needs_changes', 'in_review', 'submitted', 'shortlisted', 'accepted');
CREATE UNIQUE INDEX IF NOT EXISTS talent_proposals_one_accepted_idx ON public.talent_proposals (job_id) WHERE status = 'accepted';
CREATE INDEX IF NOT EXISTS talent_proposals_job_idx ON public.talent_proposals (job_id, status);
CREATE INDEX IF NOT EXISTS talent_proposals_freelancer_idx ON public.talent_proposals (freelancer_id, created_at DESC);
ALTER TABLE public.talent_proposals ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL,
  client_id uuid NOT NULL,
  freelancer_id uuid NOT NULL
    CONSTRAINT talent_invitations_freelancer_id_fkey REFERENCES public.freelancers(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT talent_invitations_job_fkey FOREIGN KEY (job_id, client_id) REFERENCES public.talent_jobs(id, client_id) ON DELETE CASCADE,
  CONSTRAINT talent_invitations_not_yourself_check CHECK (client_id <> freelancer_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS talent_invitations_once_idx ON public.talent_invitations (job_id, freelancer_id);
CREATE INDEX IF NOT EXISTS talent_invitations_freelancer_idx ON public.talent_invitations (freelancer_id, created_at DESC);
ALTER TABLE public.talent_invitations ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_blocked_texts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- One of the two, or neither for an edit of a live job, which is not kept.
  job_id uuid
    CONSTRAINT talent_blocked_texts_job_id_fkey REFERENCES public.talent_jobs(id) ON DELETE CASCADE,
  proposal_id uuid
    CONSTRAINT talent_blocked_texts_proposal_id_fkey REFERENCES public.talent_proposals(id) ON DELETE CASCADE,
  field text NOT NULL
    CONSTRAINT talent_blocked_texts_field_check CHECK (char_length(field) <= 40),
  kind text NOT NULL
    CONSTRAINT talent_blocked_texts_kind_check CHECK (kind IN ('phone', 'email', 'link', 'handle', 'word')),
  match text NOT NULL
    CONSTRAINT talent_blocked_texts_match_check CHECK (char_length(match) <= 200),
  review_requested_at timestamptz,
  -- replaced: the person sent another text instead.
  decision text
    CONSTRAINT talent_blocked_texts_decision_check CHECK (decision IN ('allowed', 'refused', 'replaced')),
  decided_at timestamptz,
  -- Set on the refusal that reached the daily limit. Admin can end the pause early.
  pauses_until timestamptz,
  lifted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT talent_blocked_texts_target_check CHECK (num_nonnulls(job_id, proposal_id) <= 1)
);
CREATE INDEX IF NOT EXISTS talent_blocked_texts_user_idx ON public.talent_blocked_texts (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS talent_blocked_texts_job_idx ON public.talent_blocked_texts (job_id) WHERE job_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS talent_blocked_texts_proposal_idx ON public.talent_blocked_texts (proposal_id) WHERE proposal_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS talent_blocked_texts_waiting_idx ON public.talent_blocked_texts (review_requested_at) WHERE review_requested_at IS NOT NULL AND decision IS NULL;
CREATE INDEX IF NOT EXISTS talent_blocked_texts_pauses_idx ON public.talent_blocked_texts (pauses_until) WHERE pauses_until IS NOT NULL;
ALTER TABLE public.talent_blocked_texts ENABLE ROW LEVEL SECURITY;

-- A job names only a store of the person who posts it.
CREATE OR REPLACE FUNCTION public.check_talent_job_store()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.stores s WHERE s.id = new.store_id AND s.seller_id = new.client_id) THEN
    RAISE EXCEPTION 'talent_jobs: the store belongs to someone else' USING ERRCODE = 'check_violation';
  END IF;
  RETURN new;
END;
$fn$;
REVOKE ALL ON FUNCTION public.check_talent_job_store() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS talent_jobs_own_store ON public.talent_jobs;
CREATE TRIGGER talent_jobs_own_store
  BEFORE INSERT OR UPDATE OF store_id, client_id ON public.talent_jobs
  FOR EACH ROW
  WHEN (new.store_id IS NOT NULL)
  EXECUTE FUNCTION public.check_talent_job_store();

-- Admin bell types, widened from the live definition.
DO $$
DECLARE
  def text;
  bell_type text;
BEGIN
  FOREACH bell_type IN ARRAY ARRAY['talent_review_requested', 'talent_sending_paused'] LOOP
    SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint WHERE conname = 'admin_notifications_type_check';
    IF def IS NOT NULL AND strpos(def, quote_literal(bell_type)) = 0 THEN
      EXECUTE 'ALTER TABLE public.admin_notifications DROP CONSTRAINT admin_notifications_type_check';
      EXECUTE 'ALTER TABLE public.admin_notifications ADD CONSTRAINT admin_notifications_type_check ' ||
        regexp_replace(def, '\]', ', ' || quote_literal(bell_type) || '::text]');
    END IF;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.notify_admin_talent_blocked_text()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  bell_type text := tg_argv[0];
BEGIN
  BEGIN
    INSERT INTO public.admin_notifications (type, data, dedupe_key)
    VALUES (
      bell_type,
      jsonb_build_object(
        'name', coalesce(
          CASE WHEN new.proposal_id IS NOT NULL THEN (SELECT f.display_name FROM public.freelancers f WHERE f.user_id = new.user_id) END,
          (SELECT c.display_name FROM public.talent_clients c WHERE c.user_id = new.user_id),
          (SELECT f.display_name FROM public.freelancers f WHERE f.user_id = new.user_id)
        ),
        'about', CASE WHEN new.proposal_id IS NOT NULL THEN 'proposal' ELSE 'job' END
      ),
      bell_type || ':' || new.id::text
    )
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    -- The bell never blocks the save.
    RAISE WARNING 'notify_admin_talent_blocked_text: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;
REVOKE ALL ON FUNCTION public.notify_admin_talent_blocked_text() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS talent_blocked_texts_review_bell ON public.talent_blocked_texts;
CREATE TRIGGER talent_blocked_texts_review_bell
  AFTER UPDATE OF review_requested_at ON public.talent_blocked_texts
  FOR EACH ROW
  WHEN (new.review_requested_at IS NOT NULL AND old.review_requested_at IS NULL)
  EXECUTE FUNCTION public.notify_admin_talent_blocked_text('talent_review_requested');

DROP TRIGGER IF EXISTS talent_blocked_texts_pause_bell ON public.talent_blocked_texts;
CREATE TRIGGER talent_blocked_texts_pause_bell
  AFTER INSERT ON public.talent_blocked_texts
  FOR EACH ROW
  WHEN (new.pauses_until IS NOT NULL)
  EXECUTE FUNCTION public.notify_admin_talent_blocked_text('talent_sending_paused');

COMMIT;
