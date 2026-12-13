-- 0210_store_languages.sql: the database part of store languages
-- (ROADMAP.md F-144a, docs/superpowers/plans/2026-12-13-f144a-languages-foundation.md §2).
--
-- A store's content may be in any ISO 639-1 language, not only Arabic and
-- English. The code allow-list (`STORE_LANGUAGE_CODES` in
-- packages/store-sections/src/config/store-languages.ts) is the real gate; the
-- database only checks the format. Tallaby's own app languages (dashboard,
-- emails, WhatsApp, push, Mate, newsletter) stay ar/en and are not touched.
--
--   1. stores_default_locale_check and product_translations_locale_check
--      become a format check `^[a-z]{2,3}(-[A-Z]{2})?$` (was IN ('ar','en')).
--      Each is replaced only while its live definition isn't already the new
--      one, so a re-run changes nothing. Every existing row (ar/en) passes.
--   2. seller_product_categories.translations and
--      seller_product_brands.translations: jsonb NOT NULL DEFAULT '{}', a
--      guarded object CHECK. They hold names in languages OTHER than ar/en
--      ({ "fr": "..." }); `name` / `name_ar` stay the ar/en source.
--   3. storefront_ui_translations (locale × key): the shared storefront UI
--      words of each extra language, filled by AI or Admin. Platform data, no
--      seller or store column. ar/en never live here (they are code messages).
--   4. storefront_ui_languages (one row per extra language): its readiness
--      (`pending | running | ready | failed`) and the unique claim of the job
--      that fills it; `requested_by_seller_id` → sellers ON DELETE SET NULL.
--
-- Both new tables are server-only: RLS on, no policies. The code treats them
-- missing (42P01) as "no extra language ready".
--
-- Additive, idempotent (safe to run twice), no row changes. NOT applied
-- anywhere yet: staging, then production with owner approval, BEFORE deploying
-- the code that ships with it, since Drizzle selects every
-- seller_product_categories and seller_product_brands column.
--
-- Rollback (only while no store uses a language other than ar/en):
--   DROP TABLE IF EXISTS public.storefront_ui_translations;
--   DROP TABLE IF EXISTS public.storefront_ui_languages;
--   ALTER TABLE public.seller_product_categories DROP COLUMN IF EXISTS translations;
--   ALTER TABLE public.seller_product_brands DROP COLUMN IF EXISTS translations;
--   ALTER TABLE public.stores DROP CONSTRAINT IF EXISTS stores_default_locale_check;
--   ALTER TABLE public.stores ADD CONSTRAINT stores_default_locale_check
--     CHECK (default_locale IN ('ar', 'en'));
--   ALTER TABLE public.product_translations DROP CONSTRAINT IF EXISTS product_translations_locale_check;
--   ALTER TABLE public.product_translations ADD CONSTRAINT product_translations_locale_check
--     CHECK (locale = ANY (ARRAY['en'::text, 'ar'::text]));

BEGIN;

-- 1. The two content-language CHECKs become a format check.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'stores_default_locale_check'
      AND conrelid = 'public.stores'::regclass
      AND pg_get_constraintdef(oid) LIKE '%^[a-z]{2,3}(-[A-Z]{2})?$%'
  ) THEN
    ALTER TABLE public.stores DROP CONSTRAINT IF EXISTS stores_default_locale_check;
    ALTER TABLE public.stores ADD CONSTRAINT stores_default_locale_check
      CHECK (default_locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'product_translations_locale_check'
      AND conrelid = 'public.product_translations'::regclass
      AND pg_get_constraintdef(oid) LIKE '%^[a-z]{2,3}(-[A-Z]{2})?$%'
  ) THEN
    ALTER TABLE public.product_translations DROP CONSTRAINT IF EXISTS product_translations_locale_check;
    ALTER TABLE public.product_translations ADD CONSTRAINT product_translations_locale_check
      CHECK (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$');
  END IF;
END $$;

-- 2. Category and brand names in other languages.
ALTER TABLE public.seller_product_categories
  ADD COLUMN IF NOT EXISTS translations jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.seller_product_brands
  ADD COLUMN IF NOT EXISTS translations jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'seller_product_categories_translations_check'
      AND conrelid = 'public.seller_product_categories'::regclass
  ) THEN
    ALTER TABLE public.seller_product_categories ADD CONSTRAINT seller_product_categories_translations_check
      CHECK (jsonb_typeof(translations) = 'object');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'seller_product_brands_translations_check'
      AND conrelid = 'public.seller_product_brands'::regclass
  ) THEN
    ALTER TABLE public.seller_product_brands ADD CONSTRAINT seller_product_brands_translations_check
      CHECK (jsonb_typeof(translations) = 'object');
  END IF;
END $$;

-- 3. Shared storefront UI words of each extra language (server-only).
CREATE TABLE IF NOT EXISTS public.storefront_ui_translations (
  locale      text NOT NULL,
  key         text NOT NULL,
  value       text NOT NULL,
  source_hash text NOT NULL,
  origin      text NOT NULL DEFAULT 'ai',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT storefront_ui_translations_pkey PRIMARY KEY (locale, key),
  CONSTRAINT storefront_ui_translations_locale_check
    CHECK (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$' AND locale NOT IN ('ar', 'en')),
  CONSTRAINT storefront_ui_translations_key_length CHECK (char_length(key) BETWEEN 1 AND 200),
  CONSTRAINT storefront_ui_translations_value_length CHECK (char_length(value) <= 4000),
  CONSTRAINT storefront_ui_translations_origin_check CHECK (origin IN ('ai', 'admin'))
);

ALTER TABLE public.storefront_ui_translations ENABLE ROW LEVEL SECURITY;

-- 4. Readiness and the unique fill claim of each extra language (server-only).
CREATE TABLE IF NOT EXISTS public.storefront_ui_languages (
  locale                 text PRIMARY KEY,
  status                 text NOT NULL DEFAULT 'pending',
  source_set_hash        text,
  key_count              integer NOT NULL DEFAULT 0,
  attempts               integer NOT NULL DEFAULT 0,
  claimed_at             timestamptz,
  ready_at               timestamptz,
  requested_by_seller_id uuid,
  last_error             text,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT storefront_ui_languages_requested_by_seller_id_fkey FOREIGN KEY (requested_by_seller_id)
    REFERENCES public.sellers(id) ON DELETE SET NULL,
  CONSTRAINT storefront_ui_languages_locale_check
    CHECK (locale ~ '^[a-z]{2,3}$' AND locale NOT IN ('ar', 'en')),
  CONSTRAINT storefront_ui_languages_status_check
    CHECK (status IN ('pending', 'running', 'ready', 'failed')),
  CONSTRAINT storefront_ui_languages_last_error_length CHECK (char_length(last_error) <= 500)
);

ALTER TABLE public.storefront_ui_languages ENABLE ROW LEVEL SECURITY;

COMMIT;
