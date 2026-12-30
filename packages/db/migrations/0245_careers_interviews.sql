-- 0245_careers_interviews.sql: interviews on careers.tallaby.com (ROADMAP.md F-203e).
--
--   1. hr_interviews and hr_interviewers: new, server-only (RLS on, no policies).
--   2. hr_emails also carries the emails about an interview, to the applicant or
--      to someone of the team, now or later (a reminder).
--
-- Needs 0244. Nothing live reads these tables. Idempotent. Run it BEFORE deploying
-- its code, as one transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0245_careers_interviews.sql
--
-- Rollback: delete the interview rows of hr_emails, drop its three new columns and
-- hr_emails_received_once, put back hr_emails_kind_check and hr_emails_once as in
-- 0244, drop hr_interviewers and hr_interviews.

SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.hr_interviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL CONSTRAINT hr_interviews_application_id_fkey REFERENCES public.hr_applications(id) ON DELETE CASCADE,
  kind text NOT NULL CONSTRAINT hr_interviews_kind_check CHECK (kind IN ('hr', 'technical', 'manager', 'final', 'other')),
  mode text NOT NULL CONSTRAINT hr_interviews_mode_check CHECK (mode IN ('online', 'in_person', 'phone')),
  starts_at timestamptz NOT NULL,
  minutes integer NOT NULL CONSTRAINT hr_interviews_minutes_check CHECK (minutes BETWEEN 10 AND 480),
  -- The time zone the applicant reads the time in.
  timezone text NOT NULL,
  -- The meeting link, or the address.
  place text NOT NULL DEFAULT '' CONSTRAINT hr_interviews_place_check CHECK (char_length(place) <= 500),
  instructions text NOT NULL DEFAULT '' CONSTRAINT hr_interviews_instructions_check CHECK (char_length(instructions) <= 2000),
  status text NOT NULL DEFAULT 'scheduled' CONSTRAINT hr_interviews_status_check CHECK (status IN ('scheduled', 'cancelled', 'done', 'no_show')),
  -- Goes up with every change, so calendars know which copy is newer.
  sequence integer NOT NULL DEFAULT 0,
  -- What the applicant answered to this time.
  reply text CONSTRAINT hr_interviews_reply_check CHECK (reply IN ('confirmed', 'change')),
  reply_note text NOT NULL DEFAULT '' CONSTRAINT hr_interviews_reply_note_check CHECK (char_length(reply_note) <= 500),
  replied_at timestamptz,
  created_by uuid CONSTRAINT hr_interviews_created_by_fkey REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_interviews_replied_check CHECK ((reply IS NULL) = (replied_at IS NULL))
);
CREATE INDEX IF NOT EXISTS hr_interviews_application_idx ON public.hr_interviews (application_id, starts_at);
CREATE INDEX IF NOT EXISTS hr_interviews_time_idx ON public.hr_interviews (starts_at);

CREATE TABLE IF NOT EXISTS public.hr_interviewers (
  interview_id uuid NOT NULL CONSTRAINT hr_interviewers_interview_id_fkey REFERENCES public.hr_interviews(id) ON DELETE CASCADE,
  user_id uuid NOT NULL CONSTRAINT hr_interviewers_user_id_fkey REFERENCES public.hr_members(user_id) ON DELETE CASCADE,
  CONSTRAINT hr_interviewers_pkey PRIMARY KEY (interview_id, user_id)
);
CREATE INDEX IF NOT EXISTS hr_interviewers_user_idx ON public.hr_interviewers (user_id);

ALTER TABLE public.hr_interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_interviewers ENABLE ROW LEVEL SECURITY;

-- ── Emails ───────────────────────────────────────────────────────────────
ALTER TABLE public.hr_emails
  ADD COLUMN IF NOT EXISTS interview_id uuid CONSTRAINT hr_emails_interview_id_fkey REFERENCES public.hr_interviews(id) ON DELETE CASCADE,
  -- Someone of the team. Empty: the applicant.
  ADD COLUMN IF NOT EXISTS member_id uuid CONSTRAINT hr_emails_member_id_fkey REFERENCES public.hr_members(user_id) ON DELETE CASCADE,
  -- When it should go; it is given up a day later.
  ADD COLUMN IF NOT EXISTS due_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS hr_emails_interview_idx ON public.hr_emails (interview_id) WHERE interview_id IS NOT NULL;

ALTER TABLE public.hr_emails DROP CONSTRAINT IF EXISTS hr_emails_once;
CREATE UNIQUE INDEX IF NOT EXISTS hr_emails_received_once ON public.hr_emails (application_id) WHERE kind = 'application_received';

-- Not again once 0246 has widened it.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.hr_emails'::regclass AND conname = 'hr_emails_kind_check' AND pg_get_constraintdef(oid) LIKE '%interview_reminder%') THEN
    ALTER TABLE public.hr_emails DROP CONSTRAINT IF EXISTS hr_emails_kind_check;
    ALTER TABLE public.hr_emails ADD CONSTRAINT hr_emails_kind_check CHECK (kind IN ('application_received', 'interview_scheduled', 'interview_changed', 'interview_cancelled', 'interview_reminder', 'interview_change_asked'));
  END IF;
END $$;
