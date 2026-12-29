-- 0230_talent_chat_files.sql (owner asked for step 5 on 2026-12-29; ROADMAP.md F-189e)
-- docs/superpowers/specs/2026-12-29-tallaby-talent-design.md §7 and §8
--
-- Live chat and private files on talent.tallaby.com.
--
--   * talent_conversations: one per pair of people, whatever started it.
--     `last_seq` counts its messages; a message takes the next number while the
--     row is locked, so numbers follow the order messages were saved in.
--   * talent_conversation_members: its two people, with what each has read,
--     whether they blocked the other, and when an unread message was mailed.
--   * talent_messages: text, and what it is about (a job, service or proposal).
--   * talent_files: files in a message, a job or a proposal. The bytes are in the
--     private bucket `talent-files`, which has no policies: only the server
--     signs an upload or a link.
--   * talent_chat_reports: the only way Admin gets to read a conversation.
--   * talent_notifications, talent_preferences: the bell, and one email switch.
--   * One admin bell: a conversation was reported.
--
-- Server-only tables: RLS on, no policies. Additive and idempotent. Apply after
-- 0229, BEFORE deploying the code: Talent, Admin and the backend read these
-- tables. Production only with owner approval. Undo: drop the seven tables and
-- notify_admin_talent_chat_report(), and delete the bucket when it is empty. The
-- bell type can stay.

BEGIN;

CREATE TABLE IF NOT EXISTS public.talent_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_low uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_high uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  last_seq integer NOT NULL DEFAULT 0,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  -- Admin stopped it: both can read it, nobody can write.
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- One order for a pair, and nobody talks to themselves.
  CONSTRAINT talent_conversations_pair_check CHECK (user_low < user_high)
);
CREATE UNIQUE INDEX IF NOT EXISTS talent_conversations_pair_idx ON public.talent_conversations (user_low, user_high);
CREATE INDEX IF NOT EXISTS talent_conversations_high_idx ON public.talent_conversations (user_high);
ALTER TABLE public.talent_conversations ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_conversation_members (
  conversation_id uuid NOT NULL
    CONSTRAINT talent_conversation_members_conversation_id_fkey REFERENCES public.talent_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Which of their names the other person sees.
  side text NOT NULL
    CONSTRAINT talent_conversation_members_side_check CHECK (side IN ('work', 'hire')),
  read_seq integer NOT NULL DEFAULT 0,
  -- They stopped the other person from writing.
  blocked_at timestamptz,
  -- The last email about an unread message, and the message it was about.
  emailed_at timestamptz,
  emailed_seq integer NOT NULL DEFAULT 0,
  CONSTRAINT talent_conversation_members_pkey PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX IF NOT EXISTS talent_conversation_members_user_idx ON public.talent_conversation_members (user_id);
ALTER TABLE public.talent_conversation_members ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_messages (
  -- Made by the page, so a retry never sends twice.
  id uuid PRIMARY KEY,
  conversation_id uuid NOT NULL
    CONSTRAINT talent_messages_conversation_id_fkey REFERENCES public.talent_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  seq integer NOT NULL,
  -- Empty for a message that is only files.
  body text NOT NULL
    CONSTRAINT talent_messages_body_check CHECK (char_length(body) <= 3000),
  -- What it is about, when it started from one of these.
  job_id uuid
    CONSTRAINT talent_messages_job_id_fkey REFERENCES public.talent_jobs(id) ON DELETE SET NULL,
  service_id uuid
    CONSTRAINT talent_messages_service_id_fkey REFERENCES public.freelancer_services(id) ON DELETE SET NULL,
  proposal_id uuid
    CONSTRAINT talent_messages_proposal_id_fkey REFERENCES public.talent_proposals(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT talent_messages_about_check CHECK (num_nonnulls(job_id, service_id, proposal_id) <= 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS talent_messages_seq_idx ON public.talent_messages (conversation_id, seq);
CREATE INDEX IF NOT EXISTS talent_messages_sender_idx ON public.talent_messages (sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS talent_messages_job_idx ON public.talent_messages (job_id) WHERE job_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS talent_messages_service_idx ON public.talent_messages (service_id) WHERE service_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS talent_messages_proposal_idx ON public.talent_messages (proposal_id) WHERE proposal_id IS NOT NULL;
ALTER TABLE public.talent_messages ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- <owner_id>/<uuid>.<ext> in the private bucket.
  path text NOT NULL,
  name text NOT NULL
    CONSTRAINT talent_files_name_check CHECK (char_length(name) BETWEEN 1 AND 120),
  type text NOT NULL
    CONSTRAINT talent_files_type_check CHECK (type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size integer NOT NULL
    CONSTRAINT talent_files_size_check CHECK (size BETWEEN 1 AND 10485760),
  -- The server read the stored file and it is what it says. Nothing takes a file before that.
  checked_at timestamptz,
  message_id uuid
    CONSTRAINT talent_files_message_id_fkey REFERENCES public.talent_messages(id) ON DELETE CASCADE,
  job_id uuid
    CONSTRAINT talent_files_job_id_fkey REFERENCES public.talent_jobs(id) ON DELETE CASCADE,
  proposal_id uuid
    CONSTRAINT talent_files_proposal_id_fkey REFERENCES public.talent_proposals(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT talent_files_place_check CHECK (num_nonnulls(message_id, job_id, proposal_id) <= 1),
  CONSTRAINT talent_files_checked_check CHECK (checked_at IS NOT NULL OR num_nonnulls(message_id, job_id, proposal_id) = 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS talent_files_path_idx ON public.talent_files (path);
CREATE INDEX IF NOT EXISTS talent_files_owner_idx ON public.talent_files (owner_id);
CREATE INDEX IF NOT EXISTS talent_files_message_idx ON public.talent_files (message_id) WHERE message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS talent_files_job_idx ON public.talent_files (job_id) WHERE job_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS talent_files_proposal_idx ON public.talent_files (proposal_id) WHERE proposal_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS talent_files_loose_idx ON public.talent_files (created_at) WHERE message_id IS NULL AND job_id IS NULL AND proposal_id IS NULL;
ALTER TABLE public.talent_files ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_chat_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL
    CONSTRAINT talent_chat_reports_conversation_id_fkey REFERENCES public.talent_conversations(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL
    CONSTRAINT talent_chat_reports_reason_check CHECK (char_length(reason) BETWEEN 3 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by uuid
    CONSTRAINT talent_chat_reports_resolved_by_fkey REFERENCES public.users(id) ON DELETE SET NULL
);
-- Reporting again while one waits changes nothing.
CREATE UNIQUE INDEX IF NOT EXISTS talent_chat_reports_open_idx ON public.talent_chat_reports (conversation_id, reporter_id) WHERE resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS talent_chat_reports_created_idx ON public.talent_chat_reports (created_at DESC);
ALTER TABLE public.talent_chat_reports ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL
    CONSTRAINT talent_notifications_type_check CHECK (char_length(type) BETWEEN 3 AND 40),
  -- { "title": the job's, "name": the other person's, "ref": the job's id or short id }
  data jsonb NOT NULL DEFAULT '{}'::jsonb
    CONSTRAINT talent_notifications_data_check CHECK (jsonb_typeof(data) = 'object'),
  -- One per event, so a retry never rings twice.
  dedupe_key text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS talent_notifications_dedupe_idx ON public.talent_notifications (dedupe_key);
CREATE INDEX IF NOT EXISTS talent_notifications_user_idx ON public.talent_notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS talent_notifications_unread_idx ON public.talent_notifications (user_id) WHERE read_at IS NULL;
ALTER TABLE public.talent_notifications ENABLE ROW LEVEL SECURITY;

-- Someone without a row has every default.
CREATE TABLE IF NOT EXISTS public.talent_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  message_emails boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.talent_preferences ENABLE ROW LEVEL SECURITY;

-- Private, and no policies on storage.objects: only the service role reads or signs.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'talent-files', 'talent-files', false, 10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Admin bell type, widened from the live definition.
DO $$
DECLARE
  def text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint WHERE conname = 'admin_notifications_type_check';
  IF def IS NOT NULL AND strpos(def, quote_literal('talent_chat_reported')) = 0 THEN
    EXECUTE 'ALTER TABLE public.admin_notifications DROP CONSTRAINT admin_notifications_type_check';
    EXECUTE 'ALTER TABLE public.admin_notifications ADD CONSTRAINT admin_notifications_type_check ' ||
      regexp_replace(def, '\]', ', ' || quote_literal('talent_chat_reported') || '::text]');
  END IF;
END $$;

-- The bell says who reported, never what was written.
CREATE OR REPLACE FUNCTION public.notify_admin_talent_chat_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    INSERT INTO public.admin_notifications (type, data, dedupe_key)
    VALUES (
      'talent_chat_reported',
      jsonb_build_object('name', coalesce(
        (SELECT f.display_name FROM public.freelancers f WHERE f.user_id = new.reporter_id),
        (SELECT c.display_name FROM public.talent_clients c WHERE c.user_id = new.reporter_id)
      )),
      'talent_chat_reported:' || new.id::text
    )
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    -- The bell never blocks the report.
    RAISE WARNING 'notify_admin_talent_chat_report: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;
REVOKE ALL ON FUNCTION public.notify_admin_talent_chat_report() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS talent_chat_reports_bell ON public.talent_chat_reports;
CREATE TRIGGER talent_chat_reports_bell
  AFTER INSERT ON public.talent_chat_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_admin_talent_chat_report();

COMMIT;
