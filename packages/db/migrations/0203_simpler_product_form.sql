-- 0203: what the simpler product form needs (ROADMAP.md F-128, owner 2026-12-04).
--
-- 1. Pre-order delivery is optional: a date (0179), or a number of days after
--    each order ("arrives within 15 days of the order"), or neither.
--      products.preorder_ships_in_days   1-365, null = not set
--      order_items.is_preorder           the line was sold as a pre-order, also
--                                        when it has no date. Set by the server
--                                        only (placeOrderFromCart), which still
--                                        writes the date the shopper was promised
--                                        to preorder_ships_at.
--    0179's "a date is required" check goes; the new one allows at most one of
--    the two.
-- 2. Product videos: products.videos, storage paths in the seller's folder of
--    the public `products` bucket (like products.images, which stays photos
--    only, so every photo reader keeps working). The bucket gets a 50 MB limit.
-- 3. "Hide when out of stock": products.hide_when_out_of_stock (default false).
--    When a tracked product's last unit goes, it becomes a draft and
--    out_of_stock_hidden_at is set; when stock comes back (restock, cancel,
--    return) or the switch goes off, it is active again. The seller publishing
--    or unpublishing it by hand always wins and clears the mark, so a product
--    the seller hid is never published by a restock. Stock is written in many
--    places (checkout, cancel, form, bulk edit, Excel, Inventory, API), so this
--    is triggers, not app code.
--
-- 4. "Advanced settings" of a product's page (F-128b): products.page_options
--    (jsonb, validated by @workspace/lib/products/page-options; null changes
--    nothing) and products.hide_from_listings (default false: sold only through
--    its own link). Skipping the cart is the existing direct_checkout column.
--
-- Additive: nullable columns and constant defaults, no row changes; the
-- triggers do nothing until a seller turns the switch on. The app code selects
-- every products and order_items column, so apply this BEFORE deploying it.
-- Idempotent.

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS preorder_ships_in_days integer;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS videos jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS hide_when_out_of_stock boolean NOT NULL DEFAULT false;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS out_of_stock_hidden_at timestamptz;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS page_options jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS hide_from_listings boolean NOT NULL DEFAULT false;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS is_preorder boolean NOT NULL DEFAULT false;

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_preorder_date_check;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_preorder_days_check') THEN
    ALTER TABLE public.products ADD CONSTRAINT products_preorder_days_check
      CHECK (preorder_ships_in_days IS NULL OR (preorder_ships_in_days BETWEEN 1 AND 365 AND preorder_ships_at IS NULL)) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_videos_check') THEN
    ALTER TABLE public.products ADD CONSTRAINT products_videos_check
      CHECK (videos IS NULL OR jsonb_typeof(videos) = 'array') NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_page_options_check') THEN
    ALTER TABLE public.products ADD CONSTRAINT products_page_options_check
      CHECK (page_options IS NULL OR jsonb_typeof(page_options) = 'object') NOT VALID;
  END IF;
END $$;

ALTER TABLE public.products VALIDATE CONSTRAINT products_preorder_days_check;
ALTER TABLE public.products VALIDATE CONSTRAINT products_videos_check;
ALTER TABLE public.products VALIDATE CONSTRAINT products_page_options_check;

-- The bucket had no limit; photos are stored far below this.
UPDATE storage.buckets SET file_size_limit = 52428800 WHERE id = 'products' AND file_size_limit IS NULL;

-- ── Hide when out of stock ────────────────────────────────────────────────

-- Runs after products_bundle_untracked and products_preorder_untracked (BEFORE
-- triggers fire by name), so it sees the track_stock that will be saved.
CREATE OR REPLACE FUNCTION public.products_stock_visibility()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_out boolean;
BEGIN
  -- A status set by a person (or the API): it wins, and forgets the mark.
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.out_of_stock_hidden_at := NULL;
    RETURN NEW;
  END IF;

  IF NOT NEW.hide_when_out_of_stock AND NEW.out_of_stock_hidden_at IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.hide_when_out_of_stock AND NEW.track_stock THEN
    -- A product with variants sells from them; a variant with no count never runs out.
    SELECT NOT bool_or(v.stock IS NULL OR v.stock > 0) INTO v_out
    FROM public.product_variants v
    WHERE v.product_id = NEW.id;
    v_out := coalesce(v_out, coalesce(NEW.quantity, 0) <= 0);
  ELSE
    v_out := false;
  END IF;

  IF v_out AND NEW.status = 'active' AND NEW.deleted_at IS NULL THEN
    NEW.status := 'draft';
    NEW.out_of_stock_hidden_at := now();
  ELSIF NOT v_out AND NEW.out_of_stock_hidden_at IS NOT NULL AND NEW.deleted_at IS NULL THEN
    IF NEW.status = 'draft' THEN
      NEW.status := 'active';
    END IF;
    NEW.out_of_stock_hidden_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS products_stock_visibility ON public.products;
CREATE TRIGGER products_stock_visibility
  BEFORE UPDATE OF quantity, track_stock, preorder_enabled, hide_when_out_of_stock, status, deleted_at ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.products_stock_visibility();

-- A variant's stock changed: let the product's own trigger decide. Two orders
-- taking the last units of two variants meet on the product's row lock, and
-- the second one's count then sees the first. Never blocks the stock write.
CREATE OR REPLACE FUNCTION public.product_variants_stock_visibility()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  BEGIN
    UPDATE public.products p
    SET hide_when_out_of_stock = p.hide_when_out_of_stock
    WHERE p.id = (CASE WHEN TG_OP = 'DELETE' THEN OLD.product_id ELSE NEW.product_id END)
      AND p.hide_when_out_of_stock;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'product_variants_stock_visibility: %', sqlerrm;
  END;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS product_variants_stock_visibility ON public.product_variants;
CREATE TRIGGER product_variants_stock_visibility
  AFTER INSERT OR DELETE OR UPDATE OF stock ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.product_variants_stock_visibility();

COMMENT ON COLUMN public.products.preorder_ships_in_days IS
  'Pre-order (F-128, 0203): expected delivery as days after each order; null when a date or nothing is set.';
COMMENT ON COLUMN public.products.videos IS
  'Product videos (F-128, 0203): storage paths in the products bucket, shown after the photos.';
COMMENT ON COLUMN public.products.hide_when_out_of_stock IS
  'F-128, 0203: a tracked product becomes a draft at zero stock and active again when stock comes back.';
COMMENT ON COLUMN public.products.out_of_stock_hidden_at IS
  'F-128, 0203: when hide_when_out_of_stock hid the product; null when the seller set its status.';
COMMENT ON COLUMN public.products.page_options IS
  'F-128b, 0203: the product page''s advanced settings, validated by @workspace/lib/products/page-options; null = none.';
COMMENT ON COLUMN public.products.hide_from_listings IS
  'F-128b, 0203: left out of the store''s lists, search, sitemap and Tallaby Souq; its own link still opens and sells it.';
COMMENT ON COLUMN public.order_items.is_preorder IS
  'F-128, 0203: the line was sold as a pre-order (its date, if any, is in preorder_ships_at).';

-- Rollback:
--   DROP TRIGGER product_variants_stock_visibility ON public.product_variants;
--   DROP TRIGGER products_stock_visibility ON public.products;
--   DROP FUNCTION public.product_variants_stock_visibility(), public.products_stock_visibility();
--   UPDATE storage.buckets SET file_size_limit = NULL WHERE id = 'products';
--   ALTER TABLE public.products DROP COLUMN preorder_ships_in_days, DROP COLUMN videos,
--     DROP COLUMN hide_when_out_of_stock, DROP COLUMN out_of_stock_hidden_at,
--     DROP COLUMN page_options, DROP COLUMN hide_from_listings;
--   ALTER TABLE public.order_items DROP COLUMN is_preorder;
--   (0179's check can only come back once every pre-order product has a date.)
