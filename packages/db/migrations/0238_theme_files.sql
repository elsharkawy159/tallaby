-- 0238_theme_files.sql (ROADMAP.md F-148)
--
-- Theme files: a store's draft holds its theme's shared files, and one page per
-- shop route the theme draws.
--
--   * store_design_systems.theme: section files, snippets, words, settings and
--     stylesheet, checked by packages/store-sections/src/config/theme-files.ts.
--     NULL = no theme files, as every store is today. `version` counts its
--     changes too. A published site keeps its own copy in store_site_revisions.
--   * store_pages.kind: the other shop pages beside 'product', one of each for a store.
--
-- Additive and idempotent; no row changes. Apply BEFORE deploying the code that
-- reads it (every design-system read of a whole row selects the column).

BEGIN;

ALTER TABLE public.store_design_systems ADD COLUMN IF NOT EXISTS theme jsonb;

ALTER TABLE public.store_design_systems DROP CONSTRAINT IF EXISTS store_design_systems_theme_check;
ALTER TABLE public.store_design_systems
  ADD CONSTRAINT store_design_systems_theme_check CHECK (theme IS NULL OR jsonb_typeof(theme) = 'object');

ALTER TABLE public.store_pages DROP CONSTRAINT IF EXISTS store_pages_kind_check;
ALTER TABLE public.store_pages
  ADD CONSTRAINT store_pages_kind_check CHECK (
    kind IN ('page', 'product', 'collection', 'list-collections', 'search', 'cart', 'blog', 'article', 'not-found', 'login', 'account')
  );

-- `store_pages_one_product` (0100) stays: older code relies on it.
CREATE UNIQUE INDEX IF NOT EXISTS store_pages_one_template ON public.store_pages (store_id, kind) WHERE kind <> 'page';

COMMIT;

-- Rollback (after rolling the code back and turning `theme_files` off):
--   DELETE FROM store_pages WHERE kind NOT IN ('page', 'product'); put 0100's check back;
--   DROP INDEX store_pages_one_template; DROP the theme column and its check.
