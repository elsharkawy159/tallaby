-- 0221_category_page_text.sql: a store category's description and search text
-- (ROADMAP.md F-165a).
--
-- seller_product_categories.page_text: jsonb NOT NULL DEFAULT '{}', a guarded
-- object CHECK. Per language of the page:
--   { "ar": { "description": "...", "seoTitle": "...", "seoDescription": "..." }, "en": { ... } }
-- Every key is optional; an empty text is left out. The code
-- (packages/lib/src/store-sites/category-page-text.lib.ts) cleans it on write
-- and on read.
--
-- Additive, idempotent (safe to run twice), no row changes. Apply it BEFORE
-- deploying the code that ships with it: the storefront's category list
-- (storeCategoryGroups) selects the column.
--
-- Rollback (after rolling the code back):
--   ALTER TABLE public.seller_product_categories DROP COLUMN IF EXISTS page_text;

BEGIN;

ALTER TABLE public.seller_product_categories
  ADD COLUMN IF NOT EXISTS page_text jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'seller_product_categories_page_text_check'
      AND conrelid = 'public.seller_product_categories'::regclass
  ) THEN
    ALTER TABLE public.seller_product_categories ADD CONSTRAINT seller_product_categories_page_text_check
      CHECK (jsonb_typeof(page_text) = 'object');
  END IF;
END $$;

COMMIT;
