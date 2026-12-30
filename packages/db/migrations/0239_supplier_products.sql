-- 0239_supplier_products.sql — Supplier apps, stage 1 (ROADMAP.md F-99,
-- docs/superpowers/specs/2026-12-30-supplier-apps-design.md).
--
-- Adds:
--   1. `supplier_products`: which of a store's products (or one option of a
--      product) comes from which supplier product, with the supplier's cost and
--      lowest price. Server-only (RLS on, no policies).
--   2. `store_integrations.provider` accepts 'taager'.
--   3. `products.added_via` accepts 'supplier'.
--   4. Seller bell types supplier_price_low and supplier_disconnected.
--   The checks are widened from their live definition, guarded.
--
-- Hand-written, additive and idempotent: safe to re-run. No row changes. Apply
-- BEFORE deploying its code: every order action reads the new table.

SET lock_timeout = '5s';

-- ── 1. supplier_products ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.supplier_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  seller_id uuid NOT NULL,
  provider text NOT NULL,
  supplier_product_id text NOT NULL,
  product_id uuid NOT NULL,
  -- NULL = the product has no options.
  variant_id uuid,
  -- The supplier's price less the profit it already holds, and the lowest price it accepts.
  cost numeric(10,2) NOT NULL,
  min_price numeric(10,2) NOT NULL,
  currency text NOT NULL,
  available boolean NOT NULL DEFAULT true,
  -- Set when the seller unlinks the product: an ordinary product from then on.
  unlinked_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT supplier_products_store_supplier_key UNIQUE (store_id, provider, supplier_product_id),
  CONSTRAINT supplier_products_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE,
  CONSTRAINT supplier_products_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT supplier_products_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE,
  CONSTRAINT supplier_products_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE CASCADE,
  CONSTRAINT supplier_products_cost_check CHECK (cost >= 0),
  CONSTRAINT supplier_products_min_price_check CHECK (min_price >= 0),
  CONSTRAINT supplier_products_currency_check CHECK (currency ~ '^[A-Z]{3}$')
);

ALTER TABLE public.supplier_products ENABLE ROW LEVEL SECURITY;

-- One link per product and option (an option-less product counts as one).
CREATE UNIQUE INDEX IF NOT EXISTS supplier_products_product_variant_key
  ON public.supplier_products (product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX IF NOT EXISTS supplier_products_variant_idx
  ON public.supplier_products (variant_id) WHERE variant_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS supplier_products_seller_idx ON public.supplier_products (seller_id);
CREATE INDEX IF NOT EXISTS supplier_products_sync_idx
  ON public.supplier_products (last_synced_at) WHERE unlinked_at IS NULL;

-- ── 2–4. Wider checks (from the live definition, guarded) ────────────────
DO $$
DECLARE
  item text[];
  def text;
BEGIN
  FOREACH item SLICE 1 IN ARRAY ARRAY[
    ['store_integrations', 'store_integrations_provider_check', 'taager'],
    ['products', 'products_added_via_check', 'supplier'],
    ['seller_notifications', 'seller_notifications_type_check', 'supplier_price_low'],
    ['seller_notifications', 'seller_notifications_type_check', 'supplier_disconnected']
  ] LOOP
    SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint
      WHERE conname = item[2] AND conrelid = ('public.' || item[1])::regclass;
    IF def IS NOT NULL AND def NOT LIKE '%''' || item[3] || '''%' THEN
      EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', item[1], item[2]);
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I ', item[1], item[2]) ||
        regexp_replace(def, '\]', ', ''' || item[3] || '''::text]');
    END IF;
  END LOOP;
END $$;
