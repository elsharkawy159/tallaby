-- 0224_product_costs.sql (owner approved 2026-12-27; ROADMAP.md F-183b)
--
-- What a product costs its seller, for the net profit on the dashboard home.
--
--   * product_costs: server-only (RLS on, no policies). It can't be a column of
--     `products`: shoppers may read that table.
--   * One row per product and Cairo day the cost changed, so an order keeps the
--     cost of its own day and checkout isn't touched. Saving again on the same
--     day replaces that day's row (a typing mistake).
--   * cost NULL: the seller emptied the field that day.
--   * currency: the store's when it was saved. A store can change its currency,
--     and a cost is never taken off sales in another one.
--
-- Additive and idempotent; no row changes. Apply BEFORE deploying the code that
-- reads it (the home page and the product edit page).

BEGIN;

CREATE TABLE IF NOT EXISTS public.product_costs (
  product_id uuid NOT NULL,
  effective_from date NOT NULL,
  cost numeric(10,2),
  currency text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_costs_pkey PRIMARY KEY (product_id, effective_from),
  CONSTRAINT product_costs_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE,
  CONSTRAINT product_costs_cost_check CHECK (cost >= 0),
  CONSTRAINT product_costs_currency_check CHECK (currency ~ '^[A-Z]{3}$')
);

ALTER TABLE public.product_costs ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Rollback (after rolling the code back): DROP TABLE public.product_costs;
