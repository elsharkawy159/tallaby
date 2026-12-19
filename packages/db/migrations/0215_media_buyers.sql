-- 0215_media_buyers.sql (owner request 2026-12-19; ROADMAP.md F-151)
--
-- Media Buyers directory: people who run paid ads sign in on
-- tallaby.com/media-buyers and fill one profile; Admin approves it; sellers
-- see approved profiles in the dashboard and contact them directly (no chat,
-- payment or fee). Signing in as a media buyer creates no seller, store or
-- wallet: the profile is keyed by the Supabase auth user id.
--
--   * media_buyers: server-only (RLS on, no policies). One row per auth user.
--     status pending | approved | rejected | paused. Contact details (email,
--     phone, links) are read only by server code and only for approved rows.
--   * media_buyer_reports: server-only. A seller reports a buyer; one OPEN
--     report per seller x buyer (partial unique index).
--   * media-buyers bucket: PUBLIC (profile photos), 2 MB, JPEG/PNG/WebP, NO
--     storage policies. The marketing server signs one upload per file into
--     `<userId>/<uuid>.<ext>` with the service role.
--   * admin bell: `media_buyer_submitted` (profile becomes pending: insert, or
--     update from another status / an edit that sends it back to review) and
--     `media_buyer_reported` (insert on reports). The admin type check is
--     widened from its LIVE definition (as 0156 and 0173 do). Triggers never
--     block a write (errors become warnings).
--
-- Additive and idempotent. Apply on staging, then production with owner
-- approval, BEFORE deploying the code that reads these tables.

BEGIN;

CREATE TABLE IF NOT EXISTS public.media_buyers (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL
    CONSTRAINT media_buyers_display_name_check CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 80),
  -- Path in the public media-buyers bucket (`<userId>/<uuid>.<ext>`).
  photo_path text
    CONSTRAINT media_buyers_photo_path_check CHECK (photo_path IS NULL OR char_length(photo_path) <= 200),
  years_experience integer NOT NULL DEFAULT 0
    CONSTRAINT media_buyers_years_check CHECK (years_experience BETWEEN 0 AND 50),
  about text NOT NULL
    CONSTRAINT media_buyers_about_check CHECK (char_length(btrim(about)) BETWEEN 20 AND 1000),
  charge_model text NOT NULL
    CONSTRAINT media_buyers_charge_model_check CHECK (charge_model IN ('fixed', 'percent', 'both')),
  email text NOT NULL
    CONSTRAINT media_buyers_email_check CHECK (char_length(email) BETWEEN 3 AND 254),
  phone text NOT NULL
    CONSTRAINT media_buyers_phone_check CHECK (phone ~ '^[+][0-9]{8,15}$'),
  -- { whatsapp, facebook, instagram, tiktok, website, other }: https links (or a number for whatsapp), <= 300 chars each.
  links jsonb NOT NULL DEFAULT '{}'::jsonb
    CONSTRAINT media_buyers_links_check CHECK (jsonb_typeof(links) = 'object'),
  platforms text[] NOT NULL DEFAULT '{}'
    CONSTRAINT media_buyers_platforms_check CHECK (
      coalesce(cardinality(platforms), 0) <= 5
      AND platforms <@ ARRAY['meta', 'tiktok', 'google', 'snapchat', 'other']::text[]
    ),
  status text NOT NULL DEFAULT 'pending'
    CONSTRAINT media_buyers_status_check CHECK (status IN ('pending', 'approved', 'rejected', 'paused')),
  reject_reason text
    CONSTRAINT media_buyers_reject_reason_check CHECK (reject_reason IS NULL OR char_length(reject_reason) <= 500),
  -- Who paused the profile: the buyer can resume only their own pause, never one an admin set.
  paused_by text
    CONSTRAINT media_buyers_paused_by_check CHECK (paused_by IS NULL OR paused_by IN ('buyer', 'admin')),
  approved_at timestamptz,
  reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS media_buyers_status_approved_idx
  ON public.media_buyers (status, approved_at DESC);

ALTER TABLE public.media_buyers ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.media_buyer_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  buyer_user_id uuid NOT NULL REFERENCES public.media_buyers(user_id) ON DELETE CASCADE,
  reason text NOT NULL
    CONSTRAINT media_buyer_reports_reason_check CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'open'
    CONSTRAINT media_buyer_reports_status_check CHECK (status IN ('open', 'resolved')),
  resolved_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS media_buyer_reports_one_open_idx
  ON public.media_buyer_reports (seller_id, buyer_user_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS media_buyer_reports_status_created_idx
  ON public.media_buyer_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS media_buyer_reports_buyer_idx
  ON public.media_buyer_reports (buyer_user_id);

ALTER TABLE public.media_buyer_reports ENABLE ROW LEVEL SECURITY;

-- Public bucket for profile photos, no storage policies: only the service role signs uploads.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'media-buyers', 'media-buyers', true, 2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Admin bell types, widened from the live definition.
DO $$
DECLARE
  def text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint WHERE conname = 'admin_notifications_type_check';
  IF def IS NOT NULL AND def NOT LIKE '%media_buyer_submitted%' THEN
    EXECUTE 'ALTER TABLE public.admin_notifications DROP CONSTRAINT admin_notifications_type_check';
    EXECUTE 'ALTER TABLE public.admin_notifications ADD CONSTRAINT admin_notifications_type_check ' ||
      regexp_replace(def, '\]', ', ''media_buyer_submitted''::text]');
  END IF;
END $$;

DO $$
DECLARE
  def text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint WHERE conname = 'admin_notifications_type_check';
  IF def IS NOT NULL AND def NOT LIKE '%media_buyer_reported%' THEN
    EXECUTE 'ALTER TABLE public.admin_notifications DROP CONSTRAINT admin_notifications_type_check';
    EXECUTE 'ALTER TABLE public.admin_notifications ADD CONSTRAINT admin_notifications_type_check ' ||
      regexp_replace(def, '\]', ', ''media_buyer_reported''::text]');
  END IF;
END $$;

-- A profile becomes pending (first save, or sent back to review).
CREATE OR REPLACE FUNCTION public.notify_admin_media_buyer_submitted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    IF new.status = 'pending' AND (tg_op = 'INSERT' OR old.status IS DISTINCT FROM 'pending') THEN
      INSERT INTO public.admin_notifications (type, data, dedupe_key)
      VALUES (
        'media_buyer_submitted',
        jsonb_build_object(
          'userId', new.user_id,
          'displayName', new.display_name,
          'resubmitted', tg_op = 'UPDATE'
        ),
        -- One bell row per profile per minute, so a resubmit later is a new row.
        'media_buyer_submitted:' || new.user_id::text || ':' ||
          to_char(date_trunc('minute', now()), 'YYYYMMDDHH24MI')
      )
      ON CONFLICT (dedupe_key) DO NOTHING;
    END IF;
  EXCEPTION WHEN others THEN
    -- The bell never blocks the profile save.
    RAISE WARNING 'notify_admin_media_buyer_submitted: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.notify_admin_media_buyer_submitted() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS media_buyers_notify_admin_insert ON public.media_buyers;
CREATE TRIGGER media_buyers_notify_admin_insert
  AFTER INSERT ON public.media_buyers
  FOR EACH ROW EXECUTE FUNCTION public.notify_admin_media_buyer_submitted();

DROP TRIGGER IF EXISTS media_buyers_notify_admin_update ON public.media_buyers;
CREATE TRIGGER media_buyers_notify_admin_update
  AFTER UPDATE OF status ON public.media_buyers
  FOR EACH ROW
  WHEN (new.status = 'pending' AND old.status IS DISTINCT FROM 'pending')
  EXECUTE FUNCTION public.notify_admin_media_buyer_submitted();

-- A seller reported a buyer.
CREATE OR REPLACE FUNCTION public.notify_admin_media_buyer_reported()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    INSERT INTO public.admin_notifications (type, data, seller_id, dedupe_key)
    SELECT
      'media_buyer_reported',
      jsonb_build_object(
        'reportId', new.id,
        'buyerUserId', new.buyer_user_id,
        'buyerName', mb.display_name,
        'sellerName', coalesce(nullif(s.display_name, ''), s.business_name)
      ),
      new.seller_id,
      'media_buyer_reported:' || new.id::text
    FROM public.sellers s
    JOIN public.media_buyers mb ON mb.user_id = new.buyer_user_id
    WHERE s.id = new.seller_id
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'notify_admin_media_buyer_reported: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.notify_admin_media_buyer_reported() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS media_buyer_reports_notify_admin ON public.media_buyer_reports;
CREATE TRIGGER media_buyer_reports_notify_admin
  AFTER INSERT ON public.media_buyer_reports
  FOR EACH ROW EXECUTE FUNCTION public.notify_admin_media_buyer_reported();

COMMIT;

-- Rollback: DROP TABLE public.media_buyer_reports; DROP TABLE public.media_buyers;
--   DROP FUNCTION public.notify_admin_media_buyer_submitted();
--   DROP FUNCTION public.notify_admin_media_buyer_reported();
--   DELETE FROM storage.buckets WHERE id = 'media-buyers' (only when empty);
--   leave `media_buyer_submitted` / `media_buyer_reported` in the type check (a superset is harmless).
