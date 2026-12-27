-- 0223_freelancers.sql (owner approved the design 2026-12-27; ROADMAP.md F-182)
-- docs/superpowers/specs/2026-12-27-freelancers-design.md
--
-- freelancers.tallaby.com: people who work for stores sign up, fill a profile
-- and add services. Admin approves each service, then sellers see it in their
-- dashboard and contact the freelancer directly. Becoming a freelancer creates
-- no seller, store or wallet: the profile is keyed by the Supabase auth user id.
--
--   * freelancers, freelancer_services, freelancer_portfolio_items,
--     freelancer_events, freelancer_ratings, freelancer_reports: server-only
--     (RLS on, no policies).
--   * freelancers bucket: PUBLIC, 5 MB, JPEG/PNG/WebP, NO storage policies. The
--     server signs one upload per file into `<userId>/<uuid>.<ext>`.
--   * admin bell: `freelancer_service_submitted` (a new service, one sent again,
--     or an edit of a live one) and `freelancer_reported`. The type check is
--     widened from its LIVE definition (as 0215 does). Triggers never block a write.
--   * `freelancer` and `freelancers` become reserved subdomains (full 0200 list;
--     mirror packages/lib/src/storefront/index.ts). Aborts if a store has one.
--
-- Additive and idempotent. Apply on staging, then production with owner
-- approval, BEFORE deploying the code that reads these tables.

BEGIN;

CREATE TABLE IF NOT EXISTS public.freelancers (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  -- Path in the public freelancers bucket (`<userId>/<uuid>.<ext>`).
  photo_path text
    CONSTRAINT freelancers_photo_path_check CHECK (char_length(photo_path) <= 200),
  job_title text NOT NULL DEFAULT ''
    CONSTRAINT freelancers_job_title_check CHECK (char_length(job_title) <= 80),
  country text
    CONSTRAINT freelancers_country_check CHECK (country ~ '^[A-Z]{2}$'),
  bio text NOT NULL DEFAULT ''
    CONSTRAINT freelancers_bio_check CHECK (char_length(bio) <= 4000),
  skills text[] NOT NULL DEFAULT '{}'
    CONSTRAINT freelancers_skills_check CHECK (cardinality(skills) <= 15),
  whatsapp text
    CONSTRAINT freelancers_whatsapp_check CHECK (whatsapp ~ '^[+][0-9]{8,15}$'),
  phone text
    CONSTRAINT freelancers_phone_check CHECK (phone ~ '^[+][0-9]{8,15}$'),
  -- The user name, without @.
  telegram text
    CONSTRAINT freelancers_telegram_check CHECK (telegram ~ '^[A-Za-z0-9_]{5,32}$'),
  contact_email text
    CONSTRAINT freelancers_contact_email_check CHECK (char_length(contact_email) BETWEEN 3 AND 254),
  status text NOT NULL DEFAULT 'active'
    CONSTRAINT freelancers_status_check CHECK (status IN ('active', 'paused')),
  -- A freelancer can end only their own pause, never one an admin set.
  paused_by text
    CONSTRAINT freelancers_paused_by_check CHECK (paused_by IN ('freelancer', 'admin')),
  pause_reason text
    CONSTRAINT freelancers_pause_reason_check CHECK (char_length(pause_reason) <= 500),
  -- Deleting clears the personal data and keeps the row, so an admin pause can't be escaped.
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT freelancers_display_name_check CHECK (deleted_at IS NOT NULL OR char_length(btrim(display_name)) BETWEEN 2 AND 80),
  CONSTRAINT freelancers_pause_check CHECK ((status = 'paused') = (paused_by IS NOT NULL))
);

ALTER TABLE public.freelancers ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.freelancer_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  freelancer_id uuid NOT NULL REFERENCES public.freelancers(user_id) ON DELETE CASCADE,
  title text NOT NULL
    CONSTRAINT freelancer_services_title_check CHECK (char_length(btrim(title)) BETWEEN 5 AND 100),
  -- A key of FREELANCER_CATEGORIES in code, so a new category needs no migration.
  category text NOT NULL
    CONSTRAINT freelancer_services_category_check CHECK (category ~ '^[a-z][a-z_]{1,39}$'),
  description text NOT NULL
    CONSTRAINT freelancer_services_description_check CHECK (char_length(btrim(description)) BETWEEN 30 AND 8000),
  cover_path text
    CONSTRAINT freelancer_services_cover_path_check CHECK (char_length(cover_path) <= 200),
  gallery_paths text[] NOT NULL DEFAULT '{}'
    CONSTRAINT freelancer_services_gallery_check CHECK (cardinality(gallery_paths) <= 8),
  price_from numeric(10,2)
    CONSTRAINT freelancer_services_price_check CHECK (price_from > 0),
  currency text NOT NULL DEFAULT 'EGP'
    CONSTRAINT freelancer_services_currency_check CHECK (currency IN ('EGP', 'SAR', 'AED', 'USD')),
  is_visible boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'pending'
    CONSTRAINT freelancer_services_status_check CHECK (status IN ('pending', 'approved', 'rejected')),
  reject_reason text
    CONSTRAINT freelancer_services_reject_reason_check CHECK (char_length(reject_reason) <= 500),
  -- Up by one on every change of the reviewed text or pictures: Admin decides on the version they saw.
  version integer NOT NULL DEFAULT 1,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  -- An edit of an approved service. It waits for review while changes_reject_reason is null.
  pending_changes jsonb
    CONSTRAINT freelancer_services_pending_changes_check CHECK (jsonb_typeof(pending_changes) = 'object'),
  changes_submitted_at timestamptz,
  changes_reject_reason text
    CONSTRAINT freelancer_services_changes_reason_check CHECK (char_length(changes_reject_reason) <= 500),
  -- What the email reads: status alone can't tell an approved edit from a rejected one.
  last_decision text
    CONSTRAINT freelancer_services_last_decision_check CHECK (
      last_decision IN ('approved', 'rejected', 'changes_approved', 'changes_rejected', 'taken_down')
    ),
  last_decision_at timestamptz,
  rating_count integer NOT NULL DEFAULT 0,
  rating_sum integer NOT NULL DEFAULT 0,
  -- (5 x 3.5 + rating_sum) / (5 + rating_count): what "top rated" sorts by.
  rating_score numeric(6,4) NOT NULL DEFAULT 3.5,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS freelancer_services_freelancer_idx
  ON public.freelancer_services (freelancer_id);
CREATE INDEX IF NOT EXISTS freelancer_services_top_idx
  ON public.freelancer_services (rating_score DESC, rating_count DESC, approved_at DESC)
  WHERE status = 'approved' AND is_visible AND deleted_at IS NULL;

ALTER TABLE public.freelancer_services ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.freelancer_portfolio_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  freelancer_id uuid NOT NULL REFERENCES public.freelancers(user_id) ON DELETE CASCADE,
  title text NOT NULL
    CONSTRAINT freelancer_portfolio_title_check CHECK (char_length(btrim(title)) BETWEEN 2 AND 100),
  link text
    CONSTRAINT freelancer_portfolio_link_check CHECK (link ~ '^https://' AND char_length(link) <= 1000),
  description text NOT NULL DEFAULT ''
    CONSTRAINT freelancer_portfolio_description_check CHECK (char_length(description) <= 2000),
  cover_path text NOT NULL
    CONSTRAINT freelancer_portfolio_cover_path_check CHECK (char_length(cover_path) <= 200),
  image_paths text[] NOT NULL DEFAULT '{}'
    CONSTRAINT freelancer_portfolio_images_check CHECK (cardinality(image_paths) <= 8),
  position integer NOT NULL DEFAULT 0,
  hidden_at timestamptz,
  hidden_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS freelancer_portfolio_items_freelancer_idx
  ON public.freelancer_portfolio_items (freelancer_id, position);

ALTER TABLE public.freelancer_portfolio_items ENABLE ROW LEVEL SECURITY;

-- One row per seller, per thing, per Cairo day. It feeds the analytics and
-- proves that a seller contacted a service, so rows are never pruned.
CREATE TABLE IF NOT EXISTS public.freelancer_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  freelancer_id uuid NOT NULL REFERENCES public.freelancers(user_id) ON DELETE CASCADE,
  service_id uuid REFERENCES public.freelancer_services(id) ON DELETE CASCADE,
  -- Null once the seller account is purged: the numbers stay.
  seller_id uuid REFERENCES public.sellers(id) ON DELETE SET NULL,
  kind text NOT NULL,
  channel text,
  day date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT freelancer_events_kind_check CHECK (
    (kind = 'view' AND channel IS NULL)
    OR (kind = 'contact' AND channel IS NOT NULL AND channel IN ('whatsapp', 'phone', 'telegram', 'email'))
  )
);

-- seller_id stays plain, so the rows of two purged sellers (null) never collide.
CREATE UNIQUE INDEX IF NOT EXISTS freelancer_events_once_a_day_idx
  ON public.freelancer_events (
    seller_id, freelancer_id, coalesce(service_id, '00000000-0000-0000-0000-000000000000'::uuid), kind, coalesce(channel, ''), day
  );
CREATE INDEX IF NOT EXISTS freelancer_events_freelancer_day_idx
  ON public.freelancer_events (freelancer_id, day);
CREATE INDEX IF NOT EXISTS freelancer_events_service_idx
  ON public.freelancer_events (service_id);

ALTER TABLE public.freelancer_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.freelancer_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.freelancer_services(id) ON DELETE CASCADE,
  -- Null once the seller account is purged: the score stays.
  seller_id uuid REFERENCES public.sellers(id) ON DELETE SET NULL,
  store_id uuid REFERENCES public.stores(id) ON DELETE SET NULL,
  stars integer NOT NULL
    CONSTRAINT freelancer_ratings_stars_check CHECK (stars BETWEEN 1 AND 5),
  comment text
    CONSTRAINT freelancer_ratings_comment_check CHECK (char_length(comment) <= 500),
  hidden_at timestamptz,
  hidden_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  hidden_reason text
    CONSTRAINT freelancer_ratings_hidden_reason_check CHECK (char_length(hidden_reason) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS freelancer_ratings_one_per_seller_idx
  ON public.freelancer_ratings (service_id, seller_id);
CREATE INDEX IF NOT EXISTS freelancer_ratings_seller_idx
  ON public.freelancer_ratings (seller_id);
CREATE INDEX IF NOT EXISTS freelancer_ratings_created_idx
  ON public.freelancer_ratings (created_at DESC);

ALTER TABLE public.freelancer_ratings ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.freelancer_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  freelancer_id uuid NOT NULL REFERENCES public.freelancers(user_id) ON DELETE CASCADE,
  service_id uuid REFERENCES public.freelancer_services(id) ON DELETE SET NULL,
  reason text NOT NULL
    CONSTRAINT freelancer_reports_reason_check CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'open'
    CONSTRAINT freelancer_reports_status_check CHECK (status IN ('open', 'resolved')),
  resolved_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS freelancer_reports_one_open_idx
  ON public.freelancer_reports (seller_id, freelancer_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS freelancer_reports_status_created_idx
  ON public.freelancer_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS freelancer_reports_freelancer_idx
  ON public.freelancer_reports (freelancer_id);

ALTER TABLE public.freelancer_reports ENABLE ROW LEVEL SECURITY;

-- Public bucket, no storage policies: only the service role signs uploads.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'freelancers', 'freelancers', true, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Admin bell types, widened from the live definition.
DO $$
DECLARE
  def text;
  bell_type text;
BEGIN
  FOREACH bell_type IN ARRAY ARRAY['freelancer_service_submitted', 'freelancer_reported'] LOOP
    SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint WHERE conname = 'admin_notifications_type_check';
    IF def IS NOT NULL AND strpos(def, quote_literal(bell_type)) = 0 THEN
      EXECUTE 'ALTER TABLE public.admin_notifications DROP CONSTRAINT admin_notifications_type_check';
      EXECUTE 'ALTER TABLE public.admin_notifications ADD CONSTRAINT admin_notifications_type_check ' ||
        regexp_replace(def, '\]', ', ' || quote_literal(bell_type) || '::text]');
    END IF;
  END LOOP;
END $$;

-- A service starts waiting for review: new, sent again, or an edit of a live one.
CREATE OR REPLACE FUNCTION public.notify_admin_freelancer_service_submitted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    INSERT INTO public.admin_notifications (type, data, dedupe_key)
    SELECT
      'freelancer_service_submitted',
      jsonb_build_object(
        'serviceId', new.id,
        'freelancerId', new.freelancer_id,
        'freelancerName', f.display_name,
        'title', coalesce(new.pending_changes ->> 'title', new.title),
        'edit', new.status = 'approved'
      ),
      -- One bell row per service per minute, so sending it again later is a new row.
      'freelancer_service_submitted:' || new.id::text || ':' ||
        to_char(date_trunc('minute', now()), 'YYYYMMDDHH24MI')
    FROM public.freelancers f
    WHERE f.user_id = new.freelancer_id
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    -- The bell never blocks the save.
    RAISE WARNING 'notify_admin_freelancer_service_submitted: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.notify_admin_freelancer_service_submitted() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS freelancer_services_notify_admin_insert ON public.freelancer_services;
CREATE TRIGGER freelancer_services_notify_admin_insert
  AFTER INSERT ON public.freelancer_services
  FOR EACH ROW
  WHEN (new.status = 'pending')
  EXECUTE FUNCTION public.notify_admin_freelancer_service_submitted();

DROP TRIGGER IF EXISTS freelancer_services_notify_admin_update ON public.freelancer_services;
CREATE TRIGGER freelancer_services_notify_admin_update
  AFTER UPDATE OF status, pending_changes, changes_reject_reason ON public.freelancer_services
  FOR EACH ROW
  WHEN (
    new.deleted_at IS NULL AND (
      (new.status = 'pending' AND old.status <> 'pending')
      OR (
        new.status = 'approved' AND new.pending_changes IS NOT NULL AND new.changes_reject_reason IS NULL
        AND (old.pending_changes IS NULL OR old.changes_reject_reason IS NOT NULL)
      )
    )
  )
  EXECUTE FUNCTION public.notify_admin_freelancer_service_submitted();

-- A seller reported a freelancer.
CREATE OR REPLACE FUNCTION public.notify_admin_freelancer_reported()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    INSERT INTO public.admin_notifications (type, data, seller_id, dedupe_key)
    SELECT
      'freelancer_reported',
      jsonb_build_object(
        'reportId', new.id,
        'freelancerId', new.freelancer_id,
        'freelancerName', f.display_name,
        'sellerName', coalesce(nullif(s.display_name, ''), s.business_name)
      ),
      new.seller_id,
      'freelancer_reported:' || new.id::text
    FROM public.sellers s
    JOIN public.freelancers f ON f.user_id = new.freelancer_id
    WHERE s.id = new.seller_id
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'notify_admin_freelancer_reported: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.notify_admin_freelancer_reported() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS freelancer_reports_notify_admin ON public.freelancer_reports;
CREATE TRIGGER freelancer_reports_notify_admin
  AFTER INSERT ON public.freelancer_reports
  FOR EACH ROW EXECUTE FUNCTION public.notify_admin_freelancer_reported();

-- Reserve freelancers.tallaby.com and its singular. Replaces the whole 0200
-- list. Hold writes until then, so no seller, store or redirect can claim one
-- after the guard checked it.
DO $migration$
DECLARE
  hits text;
BEGIN
  LOCK TABLE public.sellers, public.stores, public.seller_subdomain_redirects
    IN SHARE ROW EXCLUSIVE MODE;

  SELECT string_agg(src || ': ' || subdomain, ', ' ORDER BY src, subdomain)
    INTO hits
  FROM (
    SELECT 'sellers ' || id::text AS src, subdomain
      FROM public.sellers WHERE lower(subdomain) IN ('freelancer', 'freelancers')
    UNION ALL
    SELECT 'stores ' || id::text, subdomain
      FROM public.stores WHERE lower(subdomain) IN ('freelancer', 'freelancers')
    UNION ALL
    SELECT 'seller_subdomain_redirects (seller ' || seller_id::text || ')', subdomain
      FROM public.seller_subdomain_redirects WHERE lower(subdomain) IN ('freelancer', 'freelancers')
  ) claims;

  IF hits IS NOT NULL THEN
    RAISE EXCEPTION '0223: reserved subdomain already in use (%); move it first', hits;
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
      'glow', 'souq', 'souk', 'theme', 'themes', 'apps', 'freelancer', 'freelancers'
    ]);
  $reserved$;
END $migration$;

COMMIT;

-- Rollback: DROP TABLE public.freelancer_reports, public.freelancer_ratings, public.freelancer_events,
--     public.freelancer_portfolio_items, public.freelancer_services, public.freelancers;
--   DROP FUNCTION public.notify_admin_freelancer_service_submitted();
--   DROP FUNCTION public.notify_admin_freelancer_reported();
--   DELETE FROM storage.buckets WHERE id = 'freelancers' (only when empty);
--   re-run the CREATE FUNCTION of 0200 to free the two names;
--   leave the two bell types in the check (a superset is harmless).
