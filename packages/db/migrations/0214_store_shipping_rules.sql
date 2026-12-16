-- 0214_store_shipping_rules.sql: shipping rules and product weight
-- (ROADMAP.md F-150, docs/superpowers/specs/2026-12-16-shipping-rules-design.md §5.1).
--
-- A seller adds ordered "if ... then ..." rules on top of the zone delivery
-- price (item count, weight, order amount, category / product / brand, zone,
-- cash on delivery). The evaluator lives in code (@workspace/lib/shipping).
--
--   1. store_shipping_rules: one row per rule and store. seller_id is the store
--      owner (stores.seller_id, enforced by the guard trigger). name is a
--      localized object ({ar, en}), conditions an array, action an object;
--      their shape is validated in code (zod), the CHECKs only guard the JSON
--      type. Rules run by position, lowest first. Max 20 per store and 10
--      conditions per rule are enforced in code.
--   2. product_variants.weight_grams: optional weight of one variant in grams
--      (the product's own weight already exists). NULL = use the product's.
--
-- Store-level settings (default weight, price limits) live in
-- stores.settings.shippingRules, no column.
--
-- Server-only table (RLS on, no policies). Additive and idempotent, no row
-- changes. NOT applied anywhere yet: staging, then production with owner
-- approval, BEFORE deploying the code that ships with it, since Drizzle selects
-- every product_variants column.
--
-- Rollback:
--   ALTER TABLE public.product_variants DROP COLUMN IF EXISTS weight_grams;
--   DROP TABLE IF EXISTS public.store_shipping_rules;
--   DROP FUNCTION IF EXISTS public.store_shipping_rules_guard();

BEGIN;

CREATE TABLE IF NOT EXISTS public.store_shipping_rules (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id  uuid NOT NULL,
  store_id   uuid NOT NULL,
  name       jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled    boolean NOT NULL DEFAULT true,
  position   integer NOT NULL DEFAULT 0,
  conditions jsonb NOT NULL DEFAULT '[]'::jsonb,
  action     jsonb NOT NULL,
  stop_after boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_shipping_rules_seller_id_fkey FOREIGN KEY (seller_id)
    REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT store_shipping_rules_store_id_fkey FOREIGN KEY (store_id)
    REFERENCES public.stores(id) ON DELETE CASCADE
);

-- Constraints are added one by one, guarded, so a re-run never fails.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_shipping_rules_name_check' AND conrelid = 'public.store_shipping_rules'::regclass) THEN
    ALTER TABLE public.store_shipping_rules ADD CONSTRAINT store_shipping_rules_name_check
      CHECK (jsonb_typeof(name) = 'object');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_shipping_rules_conditions_check' AND conrelid = 'public.store_shipping_rules'::regclass) THEN
    ALTER TABLE public.store_shipping_rules ADD CONSTRAINT store_shipping_rules_conditions_check
      CHECK (jsonb_typeof(conditions) = 'array');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_shipping_rules_action_check' AND conrelid = 'public.store_shipping_rules'::regclass) THEN
    ALTER TABLE public.store_shipping_rules ADD CONSTRAINT store_shipping_rules_action_check
      CHECK (jsonb_typeof(action) = 'object');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS store_shipping_rules_store_idx
  ON public.store_shipping_rules (store_id, position);

-- Tenant guard: the row's seller owns the row's store. Keeps updated_at current.
CREATE OR REPLACE FUNCTION public.store_shipping_rules_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM stores s
    WHERE s.id = NEW.store_id
      AND s.seller_id = NEW.seller_id
  ) THEN
    RAISE EXCEPTION 'store_shipping_rules: store % does not belong to seller %',
      NEW.store_id, NEW.seller_id
      USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS store_shipping_rules_guard ON public.store_shipping_rules;
CREATE TRIGGER store_shipping_rules_guard
  BEFORE INSERT OR UPDATE ON public.store_shipping_rules
  FOR EACH ROW EXECUTE FUNCTION public.store_shipping_rules_guard();

ALTER TABLE public.store_shipping_rules ENABLE ROW LEVEL SECURITY;

-- Variant weight in grams (NULL = the product's weight).
ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS weight_grams integer;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_weight_grams_check' AND conrelid = 'public.product_variants'::regclass) THEN
    ALTER TABLE public.product_variants ADD CONSTRAINT product_variants_weight_grams_check
      CHECK (weight_grams IS NULL OR (weight_grams > 0 AND weight_grams <= 1000000));
  END IF;
END $$;

COMMIT;
