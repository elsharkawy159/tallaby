-- 0244_careers.sql: Tallaby Careers, phases 1 and 2 (ROADMAP.md F-203,
-- docs/superpowers/specs/2026-12-30-careers-design.md).
--
-- Hiring at Tallaby: jobs, application forms, applicants and their review.
-- Only new, server-only tables (RLS on, no policies), all named hr_*:
-- `talent_jobs` is the freelancer marketplace, another thing.
--
--   1. The team and its roles, departments.
--   2. Jobs, who works on them, their stages, form and scorecard versions.
--   3. Candidates, applications, answers, files, reviews, notes, events.
--   4. Saved filters, sign-in codes, emails to send.
--   5. A private `careers` bucket, no policies: only the server reads it.
--   6. Reserves careers.tallaby.com; stops, changing nothing, if a store uses it.
--
-- Nothing live reads these tables. Idempotent. Run it BEFORE deploying its code
-- (the backend's loop reads hr_emails), as one transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0244_careers.sql
--
-- Rollback: drop the hr_* tables and hr_refuse_change(), delete the bucket when
-- empty, re-run the DO block at the end of 0242.

SET LOCAL lock_timeout = '5s';

-- ── 1. Team ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hr_members (
  user_id uuid PRIMARY KEY CONSTRAINT hr_members_user_id_fkey REFERENCES public.users(id) ON DELETE CASCADE,
  name text NOT NULL CONSTRAINT hr_members_name_check CHECK (char_length(name) BETWEEN 1 AND 100),
  roles text[] NOT NULL CONSTRAINT hr_members_roles_check CHECK (roles <@ ARRAY['admin', 'hr_manager', 'recruiter', 'hiring_manager', 'interviewer']),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hr_departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid CONSTRAINT hr_departments_parent_id_fkey REFERENCES public.hr_departments(id) ON DELETE SET NULL,
  key text CONSTRAINT hr_departments_key_key UNIQUE,
  name_ar text NOT NULL CONSTRAINT hr_departments_name_ar_check CHECK (char_length(name_ar) BETWEEN 1 AND 80),
  name_en text NOT NULL CONSTRAINT hr_departments_name_en_check CHECK (char_length(name_en) BETWEEN 1 AND 80),
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_departments_not_own_parent CHECK (parent_id IS DISTINCT FROM id)
);
CREATE INDEX IF NOT EXISTS hr_departments_parent_idx ON public.hr_departments (parent_id);

INSERT INTO public.hr_departments (key, name_ar, name_en) VALUES
  ('engineering', 'الهندسة', 'Engineering'),
  ('product', 'المنتج', 'Product'),
  ('commercial', 'المبيعات', 'Commercial'),
  ('marketing', 'التسويق', 'Marketing'),
  ('support', 'خدمة العملاء', 'Customer Support'),
  ('operations', 'العمليات', 'Operations'),
  ('people', 'الموارد البشرية', 'Human Resources'),
  ('finance', 'المالية', 'Finance'),
  ('management', 'الإدارة', 'Management')
ON CONFLICT (key) DO NOTHING;

-- ── 2. Jobs ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hr_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL CONSTRAINT hr_jobs_slug_key UNIQUE CONSTRAINT hr_jobs_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 80),
  department_id uuid CONSTRAINT hr_jobs_department_id_fkey REFERENCES public.hr_departments(id) ON DELETE SET NULL,
  title_ar text NOT NULL DEFAULT '',
  title_en text NOT NULL DEFAULT '',
  description_ar text NOT NULL DEFAULT '',
  description_en text NOT NULL DEFAULT '',
  employment_type text NOT NULL DEFAULT 'full_time' CONSTRAINT hr_jobs_employment_type_check CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'freelance', 'hourly', 'internship')),
  workplace_type text NOT NULL DEFAULT 'on_site' CONSTRAINT hr_jobs_workplace_type_check CHECK (workplace_type IN ('remote', 'hybrid', 'on_site')),
  location text NOT NULL DEFAULT '' CONSTRAINT hr_jobs_location_check CHECK (char_length(location) <= 120),
  country text NOT NULL DEFAULT 'EG' CONSTRAINT hr_jobs_country_check CHECK (country ~ '^[A-Z]{2}$'),
  vacancies integer NOT NULL DEFAULT 1 CONSTRAINT hr_jobs_vacancies_check CHECK (vacancies BETWEEN 1 AND 999),
  working_hours text NOT NULL DEFAULT '' CONSTRAINT hr_jobs_working_hours_check CHECK (char_length(working_hours) <= 120),
  salary_min numeric(10,2),
  salary_max numeric(10,2),
  currency text NOT NULL DEFAULT 'EGP' CONSTRAINT hr_jobs_currency_check CHECK (currency ~ '^[A-Z]{3}$'),
  salary_period text NOT NULL DEFAULT 'month' CONSTRAINT hr_jobs_salary_period_check CHECK (salary_period IN ('hour', 'day', 'month', 'year', 'project')),
  salary_public boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft' CONSTRAINT hr_jobs_status_check CHECK (status IN ('draft', 'pending_approval', 'published', 'paused', 'closed', 'archived')),
  unlisted boolean NOT NULL DEFAULT false,
  publish_at timestamptz,
  deadline timestamptz,
  starts_on date,
  form jsonb NOT NULL,
  scorecard jsonb NOT NULL DEFAULT '[]'::jsonb,
  revision integer NOT NULL DEFAULT 1,
  created_by uuid CONSTRAINT hr_jobs_created_by_fkey REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_jobs_title_check CHECK (char_length(title_ar) <= 120 AND char_length(title_en) <= 120),
  CONSTRAINT hr_jobs_salary_check CHECK ((salary_min IS NULL OR salary_min >= 0) AND (salary_max IS NULL OR salary_max >= coalesce(salary_min, 0))),
  CONSTRAINT hr_jobs_published_check CHECK (status <> 'published' OR publish_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS hr_jobs_public_idx ON public.hr_jobs (publish_at DESC) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS hr_jobs_department_idx ON public.hr_jobs (department_id);

CREATE TABLE IF NOT EXISTS public.hr_job_members (
  job_id uuid NOT NULL CONSTRAINT hr_job_members_job_id_fkey REFERENCES public.hr_jobs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL CONSTRAINT hr_job_members_user_id_fkey REFERENCES public.hr_members(user_id) ON DELETE CASCADE,
  role text NOT NULL CONSTRAINT hr_job_members_role_check CHECK (role IN ('recruiter', 'hiring_manager')),
  CONSTRAINT hr_job_members_pkey PRIMARY KEY (job_id, user_id, role)
);
CREATE INDEX IF NOT EXISTS hr_job_members_user_idx ON public.hr_job_members (user_id, role);

CREATE TABLE IF NOT EXISTS public.hr_job_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL CONSTRAINT hr_job_stages_job_id_fkey REFERENCES public.hr_jobs(id) ON DELETE CASCADE,
  kind text NOT NULL CONSTRAINT hr_job_stages_kind_check CHECK (kind IN ('applied', 'review', 'shortlisted', 'interview', 'assessment', 'offer', 'hired', 'rejected', 'withdrawn')),
  name_ar text NOT NULL CONSTRAINT hr_job_stages_name_ar_check CHECK (char_length(name_ar) BETWEEN 1 AND 60),
  name_en text NOT NULL CONSTRAINT hr_job_stages_name_en_check CHECK (char_length(name_en) BETWEEN 1 AND 60),
  position integer NOT NULL,
  -- For the composite link of applications: a stage always belongs to the application's own job.
  CONSTRAINT hr_job_stages_job_id_id_key UNIQUE (job_id, id)
);
CREATE INDEX IF NOT EXISTS hr_job_stages_job_idx ON public.hr_job_stages (job_id, position);
CREATE UNIQUE INDEX IF NOT EXISTS hr_job_stages_one_of_each_end ON public.hr_job_stages (job_id, kind) WHERE kind IN ('applied', 'hired', 'rejected', 'withdrawn');

CREATE TABLE IF NOT EXISTS public.hr_form_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL CONSTRAINT hr_form_versions_job_id_fkey REFERENCES public.hr_jobs(id) ON DELETE CASCADE,
  version integer NOT NULL,
  definition jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_form_versions_job_version_key UNIQUE (job_id, version)
);

CREATE TABLE IF NOT EXISTS public.hr_scorecard_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL CONSTRAINT hr_scorecard_versions_job_id_fkey REFERENCES public.hr_jobs(id) ON DELETE CASCADE,
  version integer NOT NULL,
  criteria jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_scorecard_versions_job_version_key UNIQUE (job_id, version)
);

-- ── 3. Applicants ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hr_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text,
  full_name text NOT NULL CONSTRAINT hr_candidates_full_name_check CHECK (char_length(full_name) BETWEEN 1 AND 120),
  phone text CONSTRAINT hr_candidates_phone_check CHECK (phone IS NULL OR char_length(phone) <= 32),
  locale text NOT NULL DEFAULT 'ar' CONSTRAINT hr_candidates_locale_check CHECK (locale IN ('ar', 'en')),
  erased_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_candidates_email_key UNIQUE (email),
  CONSTRAINT hr_candidates_email_check CHECK ((email IS NULL) = (erased_at IS NOT NULL) AND (email IS NULL OR (email = lower(email) AND char_length(email) <= 254)))
);

CREATE TABLE IF NOT EXISTS public.hr_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL CONSTRAINT hr_applications_job_id_fkey REFERENCES public.hr_jobs(id) ON DELETE RESTRICT,
  candidate_id uuid NOT NULL CONSTRAINT hr_applications_candidate_id_fkey REFERENCES public.hr_candidates(id) ON DELETE RESTRICT,
  form_version_id uuid NOT NULL CONSTRAINT hr_applications_form_version_id_fkey REFERENCES public.hr_form_versions(id) ON DELETE RESTRICT,
  stage_id uuid NOT NULL,
  stage_entered_at timestamptz NOT NULL DEFAULT now(),
  recruiter_id uuid CONSTRAINT hr_applications_recruiter_id_fkey REFERENCES public.hr_members(user_id) ON DELETE SET NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  locale text NOT NULL DEFAULT 'ar',
  source text NOT NULL DEFAULT 'direct' CONSTRAINT hr_applications_source_check CHECK (source ~ '^[a-z0-9_-]{1,40}$'),
  tags text[] NOT NULL DEFAULT '{}' CONSTRAINT hr_applications_tags_check CHECK (cardinality(tags) <= 20),
  privacy_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_applications_once_per_job UNIQUE (job_id, candidate_id),
  CONSTRAINT hr_applications_stage_fkey FOREIGN KEY (job_id, stage_id) REFERENCES public.hr_job_stages(job_id, id)
);
CREATE INDEX IF NOT EXISTS hr_applications_job_created_idx ON public.hr_applications (job_id, created_at DESC, id);
CREATE INDEX IF NOT EXISTS hr_applications_stage_idx ON public.hr_applications (job_id, stage_id, stage_entered_at);
CREATE INDEX IF NOT EXISTS hr_applications_candidate_idx ON public.hr_applications (candidate_id);
CREATE INDEX IF NOT EXISTS hr_applications_created_idx ON public.hr_applications (created_at DESC, id);
CREATE INDEX IF NOT EXISTS hr_applications_tags_idx ON public.hr_applications USING gin (tags);

-- A file belongs to nothing until an application takes it; the secret proves who uploaded it.
CREATE TABLE IF NOT EXISTS public.hr_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid CONSTRAINT hr_files_application_id_fkey REFERENCES public.hr_applications(id) ON DELETE CASCADE,
  job_id uuid NOT NULL CONSTRAINT hr_files_job_id_fkey REFERENCES public.hr_jobs(id) ON DELETE CASCADE,
  question_id uuid NOT NULL,
  path text NOT NULL CONSTRAINT hr_files_path_key UNIQUE,
  name text NOT NULL,
  type text NOT NULL,
  size integer NOT NULL,
  secret_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hr_files_application_idx ON public.hr_files (application_id);
CREATE INDEX IF NOT EXISTS hr_files_loose_idx ON public.hr_files (created_at) WHERE application_id IS NULL;

-- One row per answered question, in the column of its kind, so filters are plain indexed SQL.
CREATE TABLE IF NOT EXISTS public.hr_answers (
  application_id uuid NOT NULL CONSTRAINT hr_answers_application_id_fkey REFERENCES public.hr_applications(id) ON DELETE CASCADE,
  question_id uuid NOT NULL,
  standard text,
  text_value text,
  number_value numeric(14,2),
  date_value date,
  bool_value boolean,
  option_ids uuid[],
  file_id uuid CONSTRAINT hr_answers_file_id_fkey REFERENCES public.hr_files(id) ON DELETE SET NULL,
  CONSTRAINT hr_answers_pkey PRIMARY KEY (application_id, question_id)
);
CREATE INDEX IF NOT EXISTS hr_answers_number_idx ON public.hr_answers (question_id, number_value) WHERE number_value IS NOT NULL;
CREATE INDEX IF NOT EXISTS hr_answers_date_idx ON public.hr_answers (question_id, date_value) WHERE date_value IS NOT NULL;
CREATE INDEX IF NOT EXISTS hr_answers_bool_idx ON public.hr_answers (question_id, bool_value) WHERE bool_value IS NOT NULL;
CREATE INDEX IF NOT EXISTS hr_answers_options_idx ON public.hr_answers USING gin (option_ids) WHERE option_ids IS NOT NULL;
CREATE INDEX IF NOT EXISTS hr_answers_standard_idx ON public.hr_answers (application_id, standard) WHERE standard IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.hr_reviewers (
  application_id uuid NOT NULL CONSTRAINT hr_reviewers_application_id_fkey REFERENCES public.hr_applications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL CONSTRAINT hr_reviewers_user_id_fkey REFERENCES public.hr_members(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_reviewers_pkey PRIMARY KEY (application_id, user_id)
);
CREATE INDEX IF NOT EXISTS hr_reviewers_user_idx ON public.hr_reviewers (user_id);

CREATE TABLE IF NOT EXISTS public.hr_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL CONSTRAINT hr_evaluations_application_id_fkey REFERENCES public.hr_applications(id) ON DELETE CASCADE,
  reviewer_id uuid CONSTRAINT hr_evaluations_reviewer_id_fkey REFERENCES public.users(id) ON DELETE SET NULL,
  reviewer_name text NOT NULL,
  scorecard_version_id uuid NOT NULL CONSTRAINT hr_evaluations_scorecard_version_id_fkey REFERENCES public.hr_scorecard_versions(id) ON DELETE RESTRICT,
  ratings jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text NOT NULL DEFAULT '' CONSTRAINT hr_evaluations_notes_check CHECK (char_length(notes) <= 4000),
  score numeric(5,2),
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_evaluations_once UNIQUE (application_id, reviewer_id),
  CONSTRAINT hr_evaluations_score_check CHECK ((score IS NULL) = (submitted_at IS NULL) AND (score IS NULL OR score BETWEEN 0 AND 100))
);

CREATE TABLE IF NOT EXISTS public.hr_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL CONSTRAINT hr_notes_application_id_fkey REFERENCES public.hr_applications(id) ON DELETE CASCADE,
  author_id uuid CONSTRAINT hr_notes_author_id_fkey REFERENCES public.users(id) ON DELETE SET NULL,
  author_name text NOT NULL,
  body text NOT NULL CONSTRAINT hr_notes_body_check CHECK (char_length(body) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hr_notes_application_idx ON public.hr_notes (application_id, created_at DESC);

-- What happened, append-only: the audit trail and a candidate's timeline.
CREATE TABLE IF NOT EXISTS public.hr_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  job_id uuid CONSTRAINT hr_events_job_id_fkey REFERENCES public.hr_jobs(id) ON DELETE CASCADE,
  application_id uuid CONSTRAINT hr_events_application_id_fkey REFERENCES public.hr_applications(id) ON DELETE CASCADE,
  actor_id uuid CONSTRAINT hr_events_actor_id_fkey REFERENCES public.users(id) ON DELETE SET NULL,
  actor_name text,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hr_events_application_idx ON public.hr_events (application_id, created_at DESC) WHERE application_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS hr_events_job_idx ON public.hr_events (job_id, created_at DESC) WHERE job_id IS NOT NULL;

-- ── 4. Views, codes, emails ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hr_saved_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL CONSTRAINT hr_saved_views_user_id_fkey REFERENCES public.hr_members(user_id) ON DELETE CASCADE,
  name text NOT NULL CONSTRAINT hr_saved_views_name_check CHECK (char_length(name) BETWEEN 1 AND 60),
  query text NOT NULL CONSTRAINT hr_saved_views_query_check CHECK (char_length(query) <= 4000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_saved_views_name_key UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS public.hr_sign_in_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL CONSTRAINT hr_sign_in_codes_candidate_id_fkey REFERENCES public.hr_candidates(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  tries integer NOT NULL DEFAULT 0,
  used_at timestamptz,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hr_sign_in_codes_candidate_idx ON public.hr_sign_in_codes (candidate_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.hr_candidate_sessions (
  token_hash text PRIMARY KEY,
  candidate_id uuid NOT NULL CONSTRAINT hr_candidate_sessions_candidate_id_fkey REFERENCES public.hr_candidates(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hr_candidate_sessions_candidate_idx ON public.hr_candidate_sessions (candidate_id);

CREATE TABLE IF NOT EXISTS public.hr_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CONSTRAINT hr_emails_kind_check CHECK (kind IN ('application_received')),
  application_id uuid NOT NULL CONSTRAINT hr_emails_application_id_fkey REFERENCES public.hr_applications(id) ON DELETE CASCADE,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_emails_once UNIQUE (kind, application_id)
);
CREATE INDEX IF NOT EXISTS hr_emails_waiting_idx ON public.hr_emails (next_attempt_at) WHERE sent_at IS NULL;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['hr_members', 'hr_departments', 'hr_jobs', 'hr_job_members', 'hr_job_stages', 'hr_form_versions',
    'hr_scorecard_versions', 'hr_candidates', 'hr_applications', 'hr_files', 'hr_answers', 'hr_reviewers', 'hr_evaluations',
    'hr_notes', 'hr_events', 'hr_saved_views', 'hr_sign_in_codes', 'hr_candidate_sessions', 'hr_emails'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- A version an application or a review was made with never changes.
CREATE OR REPLACE FUNCTION public.hr_refuse_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
BEGIN
  RAISE EXCEPTION '% rows never change', TG_TABLE_NAME USING ERRCODE = 'restrict_violation';
END $fn$;
DROP TRIGGER IF EXISTS hr_form_versions_fixed ON public.hr_form_versions;
CREATE TRIGGER hr_form_versions_fixed BEFORE UPDATE ON public.hr_form_versions
  FOR EACH ROW EXECUTE FUNCTION public.hr_refuse_change();
DROP TRIGGER IF EXISTS hr_scorecard_versions_fixed ON public.hr_scorecard_versions;
CREATE TRIGGER hr_scorecard_versions_fixed BEFORE UPDATE ON public.hr_scorecard_versions
  FOR EACH ROW EXECUTE FUNCTION public.hr_refuse_change();

-- ── 5. Files ─────────────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'careers', 'careers', false, 10485760,
  ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO NOTHING;

-- ── 6. Reserved address ──────────────────────────────────────────────────
-- The full 0242 list plus the new name; mirrors packages/lib/src/storefront/index.ts.
DO $migration$
DECLARE
  hits text;
BEGIN
  SELECT string_agg(src || ': ' || subdomain, ', ' ORDER BY src, subdomain)
    INTO hits
  FROM (
    SELECT 'sellers ' || id::text AS src, subdomain FROM public.sellers WHERE lower(subdomain) = 'careers'
    UNION ALL
    SELECT 'stores ' || id::text, subdomain FROM public.stores WHERE lower(subdomain) = 'careers'
    UNION ALL
    SELECT 'seller_subdomain_redirects (seller ' || seller_id::text || ')', subdomain
      FROM public.seller_subdomain_redirects WHERE lower(subdomain) = 'careers'
  ) claims;

  IF hits IS NOT NULL THEN
    RAISE EXCEPTION '0244: reserved subdomain already in use (%); move it first', hits;
  END IF;

  CREATE OR REPLACE FUNCTION public.is_reserved_subdomain(sub text)
  RETURNS boolean
  LANGUAGE sql
  IMMUTABLE
  AS $reserved$
    SELECT sub = ANY (ARRAY[
      'www', 'api', 'app', 'admin', 'dashboard', 'seller', 'sellers', 'shipping',
      'driver', 'drivers', 'store', 'stores', 'shop', 'shops', 'mail', 'email',
      'smtp', 'imap', 'pop', 'ftp', 'cdn', 'static', 'assets', 'media', 'img',
      'images', 'files', 'blog', 'help', 'support', 'docs', 'status', 'auth',
      'login', 'account', 'accounts', 'checkout', 'cart', 'pay', 'payment',
      'payments', 'billing', 'affiliate', 'affiliates', 'dev', 'staging', 'test',
      'preview', 'beta', 'demo', 'ns1', 'ns2', 'tallaby',
      'glow', 'souq', 'souk', 'theme', 'themes', 'apps', 'freelancer', 'freelancers',
      'talent', 'partner', 'partners', 'careers'
    ]);
  $reserved$;
END $migration$;
