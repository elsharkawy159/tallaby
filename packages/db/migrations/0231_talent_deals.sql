-- 0231_talent_deals.sql (owner asked for step 6 on 2026-12-29; ROADMAP.md F-189f)
-- docs/superpowers/specs/2026-12-29-tallaby-talent-design.md §7
--
-- Service requests, quotes, projects and reviews on talent.tallaby.com.
--
--   * talent_service_requests, talent_quotes: each is the card of one chat
--     message, which holds its text and files. A quote can answer a request.
--   * talent_projects: work the two agreed on, made when a proposal or a quote
--     is accepted: one for each. Tallaby takes no payment, so no status and no
--     column says "paid".
--   * talent_project_events: its history. talent_files can belong to an event.
--   * freelancer_ratings: a review now belongs to a completed project, one for
--     each. It names the client, can have an answer, and the freelancer can
--     report it. `service_id` becomes optional: a project from a job has none.
--   * freelancers.rating_count and rating_sum: every review, with or without a
--     service.
--   * One admin bell: a review was reported.
--
-- Server-only tables: RLS on, no policies. Additive and idempotent, but for
-- freelancer_ratings.service_id, which only loses its NOT NULL. Apply after
-- 0230, BEFORE deploying the code: Talent, the seller dashboard and Admin read
-- these columns. Production only with owner approval. Undo: drop the four
-- tables, talent_files.project_event_id (put the two checks and the loose index
-- of 0230 back), the new columns, and notify_admin_talent_review_report().

BEGIN;

CREATE TABLE IF NOT EXISTS public.talent_service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL
    CONSTRAINT talent_service_requests_message_id_fkey REFERENCES public.talent_messages(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  freelancer_id uuid NOT NULL
    CONSTRAINT talent_service_requests_freelancer_id_fkey REFERENCES public.freelancers(user_id) ON DELETE CASCADE,
  -- A deleted service keeps its row, so this stays.
  service_id uuid NOT NULL
    CONSTRAINT talent_service_requests_service_id_fkey REFERENCES public.freelancer_services(id) ON DELETE CASCADE,
  -- What the client would like to pay, if they said.
  budget numeric(10,2)
    CONSTRAINT talent_service_requests_budget_check CHECK (budget > 0),
  currency text NOT NULL DEFAULT 'EGP'
    CONSTRAINT talent_service_requests_currency_check CHECK (currency IN ('EGP', 'SAR', 'AED', 'USD')),
  -- accepted: a quote that answers it was.
  status text NOT NULL DEFAULT 'open'
    CONSTRAINT talent_service_requests_status_check CHECK (status IN ('open', 'accepted', 'declined', 'cancelled')),
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT talent_service_requests_not_yourself_check CHECK (client_id <> freelancer_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS talent_service_requests_message_idx ON public.talent_service_requests (message_id);
CREATE UNIQUE INDEX IF NOT EXISTS talent_service_requests_open_idx ON public.talent_service_requests (client_id, service_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS talent_service_requests_freelancer_idx ON public.talent_service_requests (freelancer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS talent_service_requests_service_idx ON public.talent_service_requests (service_id);
ALTER TABLE public.talent_service_requests ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL
    CONSTRAINT talent_quotes_message_id_fkey REFERENCES public.talent_messages(id) ON DELETE CASCADE,
  freelancer_id uuid NOT NULL
    CONSTRAINT talent_quotes_freelancer_id_fkey REFERENCES public.freelancers(user_id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_id uuid
    CONSTRAINT talent_quotes_request_id_fkey REFERENCES public.talent_service_requests(id) ON DELETE SET NULL,
  title text NOT NULL
    CONSTRAINT talent_quotes_title_check CHECK (char_length(title) BETWEEN 5 AND 100),
  price numeric(10,2) NOT NULL
    CONSTRAINT talent_quotes_price_check CHECK (price > 0),
  currency text NOT NULL DEFAULT 'EGP'
    CONSTRAINT talent_quotes_currency_check CHECK (currency IN ('EGP', 'SAR', 'AED', 'USD')),
  delivery_days integer NOT NULL
    CONSTRAINT talent_quotes_delivery_check CHECK (delivery_days BETWEEN 1 AND 365),
  -- The last day the client can accept it, in Cairo time.
  valid_until date,
  status text NOT NULL DEFAULT 'sent'
    CONSTRAINT talent_quotes_status_check CHECK (status IN ('sent', 'accepted', 'declined', 'withdrawn')),
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT talent_quotes_not_yourself_check CHECK (client_id <> freelancer_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS talent_quotes_message_idx ON public.talent_quotes (message_id);
-- A new answer to a request takes the place of the one before.
CREATE UNIQUE INDEX IF NOT EXISTS talent_quotes_request_idx ON public.talent_quotes (request_id) WHERE status IN ('sent', 'accepted');
CREATE INDEX IF NOT EXISTS talent_quotes_freelancer_idx ON public.talent_quotes (freelancer_id);
CREATE INDEX IF NOT EXISTS talent_quotes_client_idx ON public.talent_quotes (client_id);
ALTER TABLE public.talent_quotes ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  freelancer_id uuid NOT NULL
    CONSTRAINT talent_projects_freelancer_id_fkey REFERENCES public.freelancers(user_id) ON DELETE CASCADE,
  -- What was accepted.
  proposal_id uuid
    CONSTRAINT talent_projects_proposal_id_fkey REFERENCES public.talent_proposals(id) ON DELETE SET NULL,
  quote_id uuid
    CONSTRAINT talent_projects_quote_id_fkey REFERENCES public.talent_quotes(id) ON DELETE SET NULL,
  job_id uuid
    CONSTRAINT talent_projects_job_id_fkey REFERENCES public.talent_jobs(id) ON DELETE SET NULL,
  service_id uuid
    CONSTRAINT talent_projects_service_id_fkey REFERENCES public.freelancer_services(id) ON DELETE SET NULL,
  -- Copied on the day, so a later edit changes nothing that was agreed.
  title text NOT NULL
    CONSTRAINT talent_projects_title_check CHECK (char_length(title) BETWEEN 1 AND 100),
  description text NOT NULL
    CONSTRAINT talent_projects_description_check CHECK (char_length(description) <= 5000),
  price numeric(10,2) NOT NULL
    CONSTRAINT talent_projects_price_check CHECK (price > 0),
  currency text NOT NULL
    CONSTRAINT talent_projects_currency_check CHECK (currency IN ('EGP', 'SAR', 'AED', 'USD')),
  due_on date NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CONSTRAINT talent_projects_status_check CHECK (status IN
      ('pending', 'in_progress', 'delivered', 'revision_requested', 'completed', 'cancelled')),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT talent_projects_source_check CHECK (num_nonnulls(proposal_id, quote_id) <= 1),
  CONSTRAINT talent_projects_not_yourself_check CHECK (client_id <> freelancer_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS talent_projects_proposal_idx ON public.talent_projects (proposal_id);
CREATE UNIQUE INDEX IF NOT EXISTS talent_projects_quote_idx ON public.talent_projects (quote_id);
CREATE INDEX IF NOT EXISTS talent_projects_client_idx ON public.talent_projects (client_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS talent_projects_freelancer_idx ON public.talent_projects (freelancer_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS talent_projects_job_idx ON public.talent_projects (job_id) WHERE job_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS talent_projects_service_idx ON public.talent_projects (service_id) WHERE service_id IS NOT NULL;
ALTER TABLE public.talent_projects ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_project_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL
    CONSTRAINT talent_project_events_project_id_fkey REFERENCES public.talent_projects(id) ON DELETE CASCADE,
  side text NOT NULL
    CONSTRAINT talent_project_events_side_check CHECK (side IN ('work', 'hire')),
  kind text NOT NULL
    CONSTRAINT talent_project_events_kind_check CHECK (kind IN
      ('created', 'started', 'delivered', 'revision_requested', 'completed', 'cancelled')),
  note text NOT NULL DEFAULT ''
    CONSTRAINT talent_project_events_note_check CHECK (char_length(note) <= 3000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS talent_project_events_project_idx ON public.talent_project_events (project_id, created_at);
ALTER TABLE public.talent_project_events ENABLE ROW LEVEL SECURITY;

-- Delivered files.
ALTER TABLE public.talent_files
  ADD COLUMN IF NOT EXISTS project_event_id uuid
    CONSTRAINT talent_files_project_event_id_fkey REFERENCES public.talent_project_events(id) ON DELETE CASCADE;
ALTER TABLE public.talent_files DROP CONSTRAINT IF EXISTS talent_files_place_check;
ALTER TABLE public.talent_files ADD CONSTRAINT talent_files_place_check
  CHECK (num_nonnulls(message_id, job_id, proposal_id, project_event_id) <= 1);
ALTER TABLE public.talent_files DROP CONSTRAINT IF EXISTS talent_files_checked_check;
ALTER TABLE public.talent_files ADD CONSTRAINT talent_files_checked_check
  CHECK (checked_at IS NOT NULL OR num_nonnulls(message_id, job_id, proposal_id, project_event_id) = 0);
CREATE INDEX IF NOT EXISTS talent_files_project_event_idx ON public.talent_files (project_event_id) WHERE project_event_id IS NOT NULL;
DROP INDEX IF EXISTS public.talent_files_loose_idx;
CREATE INDEX talent_files_loose_idx ON public.talent_files (created_at)
  WHERE message_id IS NULL AND job_id IS NULL AND proposal_id IS NULL AND project_event_id IS NULL;

-- Reviews.
ALTER TABLE public.freelancer_ratings
  ADD COLUMN IF NOT EXISTS freelancer_id uuid
    CONSTRAINT freelancer_ratings_freelancer_id_fkey REFERENCES public.freelancers(user_id) ON DELETE CASCADE,
  -- Both go with the client's account. The score stays.
  ADD COLUMN IF NOT EXISTS project_id uuid
    CONSTRAINT freelancer_ratings_project_id_fkey REFERENCES public.talent_projects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS client_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reply text
    CONSTRAINT freelancer_ratings_reply_check CHECK (char_length(reply) BETWEEN 1 AND 500),
  ADD COLUMN IF NOT EXISTS replied_at timestamptz,
  -- The freelancer asked our team to look at it.
  ADD COLUMN IF NOT EXISTS reported_at timestamptz,
  ADD COLUMN IF NOT EXISTS report_reason text
    CONSTRAINT freelancer_ratings_report_reason_check CHECK (char_length(report_reason) BETWEEN 3 AND 500),
  ADD COLUMN IF NOT EXISTS report_resolved_at timestamptz;
UPDATE public.freelancer_ratings r SET freelancer_id = s.freelancer_id
  FROM public.freelancer_services s WHERE s.id = r.service_id AND r.freelancer_id IS NULL;
ALTER TABLE public.freelancer_ratings ALTER COLUMN freelancer_id SET NOT NULL;
ALTER TABLE public.freelancer_ratings ALTER COLUMN service_id DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS freelancer_ratings_project_idx ON public.freelancer_ratings (project_id);
CREATE INDEX IF NOT EXISTS freelancer_ratings_freelancer_idx ON public.freelancer_ratings (freelancer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS freelancer_ratings_client_idx ON public.freelancer_ratings (client_id) WHERE client_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS freelancer_ratings_reported_idx ON public.freelancer_ratings (reported_at) WHERE reported_at IS NOT NULL AND report_resolved_at IS NULL;

ALTER TABLE public.freelancers
  ADD COLUMN IF NOT EXISTS rating_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rating_sum integer NOT NULL DEFAULT 0;
UPDATE public.freelancers f SET rating_count = r.count, rating_sum = r.sum
  FROM (SELECT freelancer_id, count(*)::int AS count, sum(stars)::int AS sum
          FROM public.freelancer_ratings WHERE hidden_at IS NULL GROUP BY freelancer_id) r
 WHERE r.freelancer_id = f.user_id AND (f.rating_count, f.rating_sum) IS DISTINCT FROM (r.count, r.sum);

-- Admin bell type, widened from the live definition.
DO $$
DECLARE
  def text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint WHERE conname = 'admin_notifications_type_check';
  IF def IS NOT NULL AND strpos(def, quote_literal('talent_review_reported')) = 0 THEN
    EXECUTE 'ALTER TABLE public.admin_notifications DROP CONSTRAINT admin_notifications_type_check';
    EXECUTE 'ALTER TABLE public.admin_notifications ADD CONSTRAINT admin_notifications_type_check ' ||
      regexp_replace(def, '\]', ', ' || quote_literal('talent_review_reported') || '::text]');
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.notify_admin_talent_review_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    INSERT INTO public.admin_notifications (type, data, dedupe_key)
    VALUES (
      'talent_review_reported',
      jsonb_build_object('name', (SELECT f.display_name FROM public.freelancers f WHERE f.user_id = new.freelancer_id)),
      'talent_review_reported:' || new.id::text
    )
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    -- The bell never blocks the report.
    RAISE WARNING 'notify_admin_talent_review_report: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;
REVOKE ALL ON FUNCTION public.notify_admin_talent_review_report() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS freelancer_ratings_report_bell ON public.freelancer_ratings;
CREATE TRIGGER freelancer_ratings_report_bell
  AFTER UPDATE OF reported_at ON public.freelancer_ratings
  FOR EACH ROW
  WHEN (old.reported_at IS NULL AND new.reported_at IS NOT NULL)
  EXECUTE FUNCTION public.notify_admin_talent_review_report();

COMMIT;
