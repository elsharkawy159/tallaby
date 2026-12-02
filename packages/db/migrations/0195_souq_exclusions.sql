-- 0195: Tallaby Souq exclusions (docs/plans/souq-marketplace.md §8, D8;
-- ROADMAP.md F-118f, F-118h).
--
-- Products are listed on Souq by default. A row in `souq_product_exclusions`
-- hides one product: `hidden_by = 'seller'` is the seller's switch in Store
-- settings › Tallaby Souq (the seller can turn it back on), `hidden_by =
-- 'admin'` is Tallaby hiding it (the seller can't undo it). A row in
-- `souq_store_exclusions` hides a whole store; only Admin writes it.
--
-- Separate tables rather than columns, so the deploy doesn't depend on this
-- migration (Drizzle selects every `products` and `stores` column): the Souq
-- catalog reads each table only once it exists, and the dashboard page says
-- the feature isn't available yet until then.
--
-- Additive and idempotent. Server-only (RLS on, no policies). No row changes.
-- Not applied anywhere yet; staging first, then production with owner
-- approval.

CREATE TABLE IF NOT EXISTS public.souq_product_exclusions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id   uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  store_id    uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  hidden_by   text NOT NULL DEFAULT 'seller',
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT souq_product_exclusions_hidden_by_check CHECK (hidden_by IN ('seller', 'admin'))
);

CREATE UNIQUE INDEX IF NOT EXISTS souq_product_exclusions_store_product_key
  ON public.souq_product_exclusions (store_id, product_id);
-- The catalog's NOT EXISTS probe is by product id.
CREATE INDEX IF NOT EXISTS souq_product_exclusions_product_idx
  ON public.souq_product_exclusions (product_id);

-- Tenant guard: the row's seller and store are the product's own.
CREATE OR REPLACE FUNCTION public.souq_product_exclusions_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM products p
    JOIN stores s ON s.id = NEW.store_id
    WHERE p.id = NEW.product_id
      AND p.seller_id = NEW.seller_id
      AND p.store_id = NEW.store_id
      AND s.seller_id = NEW.seller_id
  ) THEN
    RAISE EXCEPTION 'souq_product_exclusions: product % is not in store % of seller %',
      NEW.product_id, NEW.store_id, NEW.seller_id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS souq_product_exclusions_guard ON public.souq_product_exclusions;
CREATE TRIGGER souq_product_exclusions_guard
  BEFORE INSERT OR UPDATE OF seller_id, store_id, product_id ON public.souq_product_exclusions
  FOR EACH ROW EXECUTE FUNCTION public.souq_product_exclusions_guard();

ALTER TABLE public.souq_product_exclusions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.souq_store_exclusions (
  store_id    uuid PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
  hidden_by   text NOT NULL DEFAULT 'admin',
  reason      text,
  created_by  uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT souq_store_exclusions_hidden_by_check CHECK (hidden_by = 'admin'),
  CONSTRAINT souq_store_exclusions_reason_check CHECK (reason IS NULL OR char_length(reason) <= 500)
);

ALTER TABLE public.souq_store_exclusions ENABLE ROW LEVEL SECURITY;

-- Rollback:
--   DROP TABLE IF EXISTS public.souq_store_exclusions;
--   DROP TABLE IF EXISTS public.souq_product_exclusions;
--   DROP FUNCTION IF EXISTS public.souq_product_exclusions_guard();
