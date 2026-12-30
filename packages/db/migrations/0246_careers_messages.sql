-- 0246_careers_messages.sql: message templates and messages to applicants on
-- careers.tallaby.com (ROADMAP.md F-203e).
--
--   1. hr_message_templates and hr_message_template_versions (a saved version
--      never changes), with 8 texts to start from.
--   2. hr_messages: what the team wrote to an applicant.
--   3. hr_emails also carries those messages.
--
-- All server-only (RLS on, no policies). Needs 0245. Nothing live reads these
-- tables. Idempotent: a text the team changed or put away is left alone. Run it
-- BEFORE deploying its code, as one transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0246_careers_messages.sql
--
-- Rollback: delete the rows of kind 'message' from hr_emails, drop its column
-- message_id, put back hr_emails_kind_check as in 0245, drop the three tables.

SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.hr_message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Only for the ones made here, so a second run finds them.
  key text CONSTRAINT hr_message_templates_key_key UNIQUE,
  channel text NOT NULL CONSTRAINT hr_message_templates_channel_check CHECK (channel IN ('email', 'whatsapp')),
  category text NOT NULL CONSTRAINT hr_message_templates_category_check CHECK (category IN ('first_contact', 'shortlist', 'interview', 'information', 'follow_up', 'rejection', 'hired', 'other')),
  name text NOT NULL CONSTRAINT hr_message_templates_name_check CHECK (char_length(name) BETWEEN 1 AND 80),
  -- For every job, for one department, or for one job.
  department_id uuid CONSTRAINT hr_message_templates_department_id_fkey REFERENCES public.hr_departments(id) ON DELETE CASCADE,
  job_id uuid CONSTRAINT hr_message_templates_job_id_fkey REFERENCES public.hr_jobs(id) ON DELETE CASCADE,
  -- The version in use.
  version integer NOT NULL DEFAULT 1,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_message_templates_scope_check CHECK (department_id IS NULL OR job_id IS NULL)
);
CREATE INDEX IF NOT EXISTS hr_message_templates_department_idx ON public.hr_message_templates (department_id) WHERE department_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS hr_message_templates_job_idx ON public.hr_message_templates (job_id) WHERE job_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.hr_message_template_versions (
  template_id uuid NOT NULL CONSTRAINT hr_message_template_versions_template_id_fkey REFERENCES public.hr_message_templates(id) ON DELETE CASCADE,
  version integer NOT NULL,
  subject_ar text NOT NULL DEFAULT '',
  subject_en text NOT NULL DEFAULT '',
  body_ar text NOT NULL DEFAULT '',
  body_en text NOT NULL DEFAULT '',
  created_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_message_template_versions_pkey PRIMARY KEY (template_id, version),
  CONSTRAINT hr_message_template_versions_subject_check CHECK (char_length(subject_ar) <= 200 AND char_length(subject_en) <= 200),
  CONSTRAINT hr_message_template_versions_body_check CHECK (char_length(body_ar) <= 5000 AND char_length(body_en) <= 5000 AND body_ar || body_en <> '')
);

CREATE TABLE IF NOT EXISTS public.hr_messages (
  -- Made by the page that sends it, so sending twice is once.
  id uuid PRIMARY KEY,
  application_id uuid NOT NULL CONSTRAINT hr_messages_application_id_fkey REFERENCES public.hr_applications(id) ON DELETE CASCADE,
  -- whatsapp: the chat was opened with this text. Whether it was sent there is not known here.
  channel text NOT NULL CONSTRAINT hr_messages_channel_check CHECK (channel IN ('email', 'whatsapp')),
  locale text NOT NULL CONSTRAINT hr_messages_locale_check CHECK (locale IN ('ar', 'en')),
  subject text NOT NULL DEFAULT '' CONSTRAINT hr_messages_subject_check CHECK (char_length(subject) <= 300),
  body text NOT NULL CONSTRAINT hr_messages_body_check CHECK (char_length(body) BETWEEN 1 AND 6000),
  template_id uuid CONSTRAINT hr_messages_template_id_fkey REFERENCES public.hr_message_templates(id) ON DELETE SET NULL,
  template_version integer,
  sent_by uuid CONSTRAINT hr_messages_sent_by_fkey REFERENCES public.users(id) ON DELETE SET NULL,
  sent_by_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hr_messages_application_idx ON public.hr_messages (application_id, created_at);
-- How many someone sent today.
CREATE INDEX IF NOT EXISTS hr_messages_sent_by_idx ON public.hr_messages (sent_by, created_at);

ALTER TABLE public.hr_message_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_message_template_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_messages ENABLE ROW LEVEL SECURITY;

-- ── Emails ───────────────────────────────────────────────────────────────
ALTER TABLE public.hr_emails ADD COLUMN IF NOT EXISTS message_id uuid CONSTRAINT hr_emails_message_id_fkey REFERENCES public.hr_messages(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS hr_emails_message_once ON public.hr_emails (message_id) WHERE message_id IS NOT NULL;
ALTER TABLE public.hr_emails DROP CONSTRAINT IF EXISTS hr_emails_kind_check;
ALTER TABLE public.hr_emails ADD CONSTRAINT hr_emails_kind_check CHECK (kind IN ('application_received', 'interview_scheduled', 'interview_changed', 'interview_cancelled', 'interview_reminder', 'interview_change_asked', 'message'));
ALTER TABLE public.hr_emails DROP CONSTRAINT IF EXISTS hr_emails_message_check;
ALTER TABLE public.hr_emails ADD CONSTRAINT hr_emails_message_check CHECK ((kind = 'message') = (message_id IS NOT NULL));

-- ── Texts to start from ──────────────────────────────────────────────────
WITH start (key, channel, category, name, subject_ar, subject_en, body_ar, body_en) AS (
  VALUES
    ('email_first_contact', 'email', 'first_contact', 'أول تواصل · First contact',
     'بخصوص طلبك لوظيفة {job}', 'About your application for {job}',
     E'أهلًا {first_name}،\n\nقرأنا طلبك لوظيفة {job} ونود أن نعرف عنك أكثر.\n\nما الوقت المناسب لمكالمة قصيرة هذا الأسبوع؟\n\n{recruiter}\n{company}',
     E'Hello {first_name},\n\nWe read your application for {job} and would like to know more about you.\n\nWhen would a short call suit you this week?\n\n{recruiter}\n{company}'),
    ('email_shortlist', 'email', 'shortlist', 'الخطوة التالية · Next step',
     'خطوة جديدة في طلبك لوظيفة {job}', 'The next step for {job}',
     E'أهلًا {first_name}،\n\nأعجبنا طلبك لوظيفة {job}، وسننتقل معك إلى الخطوة التالية. سنرسل لك التفاصيل قريبًا.\n\n{recruiter}\n{company}',
     E'Hello {first_name},\n\nWe liked your application for {job}, and we would like to take the next step with you. We will send you the details soon.\n\n{recruiter}\n{company}'),
    ('email_information', 'email', 'information', 'طلب معلومات · More information',
     'نحتاج معلومة إضافية لطلبك', 'We need one more thing for your application',
     E'أهلًا {first_name}،\n\nلنكمل مراجعة طلبك لوظيفة {job}، نحتاج منك:\n\n- \n\nيمكنك الرد على هذه الرسالة.\n\n{recruiter}\n{company}',
     E'Hello {first_name},\n\nTo finish reading your application for {job}, we need:\n\n- \n\nYou can reply to this email.\n\n{recruiter}\n{company}'),
    ('email_follow_up', 'email', 'follow_up', 'متابعة · Follow-up',
     'متابعة بخصوص وظيفة {job}', 'Following up on {job}',
     E'أهلًا {first_name}،\n\nأرسلنا لك رسالة بخصوص وظيفة {job} ولم يصلنا رد. هل ما زلت مهتمًا بها؟\n\n{recruiter}\n{company}',
     E'Hello {first_name},\n\nWe wrote to you about the {job} job and have not heard back. Are you still interested?\n\n{recruiter}\n{company}'),
    ('email_rejection', 'email', 'rejection', 'اعتذار · Not this time',
     'بخصوص طلبك لوظيفة {job}', 'About your application for {job}',
     E'أهلًا {first_name}،\n\nشكرًا لاهتمامك بوظيفة {job} وللوقت الذي أعطيته لنا. قررنا أن نكمل مع متقدمين آخرين هذه المرة.\n\nنتمنى لك التوفيق.\n\n{recruiter}\n{company}',
     E'Hello {first_name},\n\nThank you for your interest in the {job} job and for the time you gave us. We have decided to continue with other applicants this time.\n\nWe wish you the best.\n\n{recruiter}\n{company}'),
    ('whatsapp_first_contact', 'whatsapp', 'first_contact', 'أول تواصل · First contact', '', '',
     'أهلًا {first_name}، أنا {recruiter} من {company}. أكلمك بخصوص طلبك لوظيفة {job}. هل الوقت مناسب؟',
     'Hello {first_name}, this is {recruiter} from {company}. I''m writing about your application for {job}. Is now a good time?'),
    ('whatsapp_interview', 'whatsapp', 'interview', 'تذكير بالمقابلة · Interview reminder', '', '',
     E'أهلًا {first_name}، نذكّرك بمقابلة وظيفة {job}: {interview_day}، {interview_time}.\nأكد حضورك من هنا: {application_link}',
     E'Hello {first_name}, a reminder of your interview for {job}: {interview_day}, {interview_time}.\nPlease confirm here: {application_link}'),
    ('whatsapp_follow_up', 'whatsapp', 'follow_up', 'متابعة · Follow-up', '', '',
     'أهلًا {first_name}، أتابع معك بخصوص وظيفة {job} في {company}. هل ما زلت مهتمًا بها؟',
     'Hello {first_name}, I''m following up on the {job} job at {company}. Are you still interested?')
), made AS (
  INSERT INTO public.hr_message_templates (key, channel, category, name)
  SELECT key, channel, category, name FROM start
  ON CONFLICT (key) DO NOTHING
  RETURNING id, key
)
INSERT INTO public.hr_message_template_versions (template_id, version, subject_ar, subject_en, body_ar, body_en)
SELECT made.id, 1, start.subject_ar, start.subject_en, start.body_ar, start.body_en FROM made JOIN start USING (key);

-- What was sent must stay readable: a saved version never changes.
DROP TRIGGER IF EXISTS hr_message_template_versions_fixed ON public.hr_message_template_versions;
CREATE TRIGGER hr_message_template_versions_fixed BEFORE UPDATE ON public.hr_message_template_versions
  FOR EACH ROW EXECUTE FUNCTION public.hr_refuse_change();
