-- 0199: how a product was added, for Admin › Products ("Added via").
--
-- `added_via`: 'manual' (typed in the product form), 'url' (product link, one
-- or many), 'ai' (filled by AI in the form, the AI Store Builder, the in-app
-- assistant or a connected one such as Claude), 'file' (Excel, CSV or PDF),
-- 'shopify' (Shopify import) or 'api' (the REST API). Written once, when the
-- product is created, and never changed by an edit. `ai_source` (0112) is
-- separate: it says the AI helped, also on a later edit.
--
-- Products saved before this migration stay NULL: no backfill, since an UPDATE
-- would fire the products triggers. Admin works out the method of an older
-- product where its SKU or AI mark shows it, and says "not recorded" otherwise.
--
-- Additive and idempotent: old code never writes the column. The app code
-- selects and inserts every products column, so apply this BEFORE deploying it.

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS added_via text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_added_via_check') THEN
    ALTER TABLE public.products ADD CONSTRAINT products_added_via_check
      CHECK (added_via IS NULL OR added_via IN ('manual', 'url', 'ai', 'file', 'shopify', 'api'));
  END IF;
END $$;

-- Rollback: ALTER TABLE public.products DROP COLUMN added_via;
