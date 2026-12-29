-- 0227_talent_public_pages.sql (owner approved step 2 on 2026-12-29; ROADMAP.md F-189b)
-- docs/superpowers/specs/2026-12-29-tallaby-talent-design.md §7
--
-- Public freelancer profiles and services on talent.tallaby.com.
--
--   * talent_categories: the service categories, managed in Admin. Starts with
--     the 12 keys of 0223, so existing services keep theirs. `parent_key` makes
--     a subcategory, one level deep.
--   * talent_settings: one row, how many services a freelancer may have and
--     Admin's own blocked words.
--   * freelancers: username (the public address), city, languages, cover
--     picture, availability.
--   * freelancer_services: short_id (ends the public address, so a new title
--     never breaks a link), delivery days, revisions, questions and answers.
--
-- Server-only tables: RLS on, no policies. Additive and idempotent. Apply after
-- 0223, BEFORE deploying the code that reads these columns. Production only
-- with owner approval. Undo: drop the two tables and the new columns.

BEGIN;

CREATE TABLE IF NOT EXISTS public.talent_categories (
  key text PRIMARY KEY
    CONSTRAINT talent_categories_key_check CHECK (key ~ '^[a-z][a-z_]{1,39}$'),
  name_ar text NOT NULL
    CONSTRAINT talent_categories_name_ar_check CHECK (char_length(btrim(name_ar)) BETWEEN 2 AND 60),
  name_en text NOT NULL
    CONSTRAINT talent_categories_name_en_check CHECK (char_length(btrim(name_en)) BETWEEN 2 AND 60),
  slug text NOT NULL
    CONSTRAINT talent_categories_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 60),
  parent_key text
    CONSTRAINT talent_categories_parent_key_fkey REFERENCES public.talent_categories(key) ON DELETE RESTRICT,
  position integer NOT NULL DEFAULT 0,
  -- Off: nobody can pick it for a service. Services that have it stay as they are.
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT talent_categories_not_own_parent_check CHECK (parent_key IS DISTINCT FROM key)
);
CREATE UNIQUE INDEX IF NOT EXISTS talent_categories_slug_idx ON public.talent_categories (slug);
ALTER TABLE public.talent_categories ENABLE ROW LEVEL SECURITY;

INSERT INTO public.talent_categories (key, name_ar, name_en, slug, position) VALUES
  ('media_buying', 'الإعلانات الممولة', 'Paid ads', 'paid-ads', 1),
  ('marketing', 'التسويق', 'Marketing', 'marketing', 2),
  ('landing_pages', 'صفحات الهبوط', 'Landing pages', 'landing-pages', 3),
  ('store_setup', 'تجهيز المتاجر', 'Store setup', 'store-setup', 4),
  ('development', 'البرمجة', 'Development', 'development', 5),
  ('design', 'التصميم', 'Design', 'design', 6),
  ('product_photos', 'تصوير المنتجات', 'Product photos', 'product-photos', 7),
  ('video', 'الفيديو والمونتاج', 'Video editing', 'video-editing', 8),
  ('ugc', 'محتوى UGC', 'UGC', 'ugc', 9),
  ('page_moderation', 'إدارة الصفحات والرد على العملاء', 'Page moderation and replies', 'page-moderation', 10),
  ('business_advice', 'استشارات الأعمال', 'Business advice', 'business-advice', 11),
  ('accounting', 'المحاسبة', 'Accounting', 'accounting', 12)
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.talent_settings (
  id boolean PRIMARY KEY DEFAULT true
    CONSTRAINT talent_settings_one_row_check CHECK (id),
  max_services integer NOT NULL DEFAULT 3
    CONSTRAINT talent_settings_max_services_check CHECK (max_services BETWEEN 1 AND 20),
  -- Added to the list in code (packages/lib/src/freelancers/text-check.lib.ts).
  blocked_words text[] NOT NULL DEFAULT '{}'
    CONSTRAINT talent_settings_blocked_words_check CHECK (cardinality(blocked_words) <= 300),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.talent_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.talent_settings DEFAULT VALUES ON CONFLICT DO NOTHING;

-- A random name until the freelancer picks one. A volatile default gives each existing row its own.
ALTER TABLE public.freelancers
  ADD COLUMN IF NOT EXISTS username text NOT NULL DEFAULT ('user-' || substr(md5(gen_random_uuid()::text), 1, 10))
    CONSTRAINT freelancers_username_check CHECK (username ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(username) BETWEEN 3 AND 30),
  ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT ''
    CONSTRAINT freelancers_city_check CHECK (char_length(city) <= 60),
  -- Two-letter codes.
  ADD COLUMN IF NOT EXISTS languages text[] NOT NULL DEFAULT '{}'
    CONSTRAINT freelancers_languages_check CHECK (cardinality(languages) <= 8),
  ADD COLUMN IF NOT EXISTS cover_path text
    CONSTRAINT freelancers_cover_path_check CHECK (char_length(cover_path) <= 200),
  ADD COLUMN IF NOT EXISTS is_available boolean NOT NULL DEFAULT true;
CREATE UNIQUE INDEX IF NOT EXISTS freelancers_username_idx ON public.freelancers (username);

ALTER TABLE public.freelancer_services
  ADD COLUMN IF NOT EXISTS short_id text NOT NULL DEFAULT substr(md5(gen_random_uuid()::text), 1, 10)
    CONSTRAINT freelancer_services_short_id_check CHECK (short_id ~ '^[0-9a-f]{10}$'),
  ADD COLUMN IF NOT EXISTS delivery_days integer
    CONSTRAINT freelancer_services_delivery_days_check CHECK (delivery_days BETWEEN 1 AND 365),
  ADD COLUMN IF NOT EXISTS revisions integer
    CONSTRAINT freelancer_services_revisions_check CHECK (revisions BETWEEN 0 AND 50),
  -- [{ "q": text, "a": text }], reviewed by Admin like the description.
  ADD COLUMN IF NOT EXISTS faqs jsonb NOT NULL DEFAULT '[]'::jsonb
    CONSTRAINT freelancer_services_faqs_check CHECK (jsonb_typeof(faqs) = 'array' AND jsonb_array_length(faqs) <= 6);
CREATE UNIQUE INDEX IF NOT EXISTS freelancer_services_short_id_idx ON public.freelancer_services (short_id);

COMMIT;
