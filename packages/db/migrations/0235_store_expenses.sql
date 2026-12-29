-- 0235_store_expenses.sql (ROADMAP.md F-197, dashboard upgrade Phase 7)
--
-- What a store spends besides its product costs (ads, packaging, salaries...),
-- typed in by its owner on Reports > Expenses and taken off net profit.
--
--   * store_expenses: server-only (RLS on, no policies). It never touches the
--     wallet, the ledger or an order.
--   * spent_on: a Cairo day, like every report.
--   * currency: the store's when it was saved. A store can change its currency,
--     and an expense is never taken off sales in another one.
--
-- Additive and idempotent; no row changes. Apply BEFORE deploying the code that
-- reads it (the dashboard home and Reports).

BEGIN;

CREATE TABLE IF NOT EXISTS public.store_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL,
  store_id uuid NOT NULL,
  spent_on date NOT NULL,
  category text NOT NULL,
  amount numeric(10,2) NOT NULL,
  currency text NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_expenses_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT store_expenses_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE,
  CONSTRAINT store_expenses_amount_check CHECK (amount > 0),
  CONSTRAINT store_expenses_currency_check CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT store_expenses_category_check CHECK (category IN ('ads', 'shipping', 'packaging', 'salaries', 'rent', 'tools', 'other')),
  CONSTRAINT store_expenses_note_check CHECK (char_length(note) <= 200)
);

CREATE INDEX IF NOT EXISTS store_expenses_store_day_idx ON public.store_expenses (store_id, spent_on DESC);
CREATE INDEX IF NOT EXISTS store_expenses_seller_day_idx ON public.store_expenses (seller_id, spent_on DESC);

ALTER TABLE public.store_expenses ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Rollback (after rolling the code back): DROP TABLE public.store_expenses;
