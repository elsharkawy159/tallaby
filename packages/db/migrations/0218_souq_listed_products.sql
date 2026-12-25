-- 0218: Tallaby Souq listing snapshot (docs/plans/redis.md §3, Phase 0a).
--
-- Working out which stores and products Souq lists (activated sellers, the
-- content filter over every title, one copy per split product) takes about a
-- second, and every Souq page did it again: 98.8% of the production database's
-- query time (2026-12-25). These tables keep only that answer, as ids. The
-- backend rewrites them every 5 minutes with the same SQL
-- (packages/lib/src/souq/souq-snapshot.server.ts).
--
-- Prices, stock, titles, photos, status, Trash, "website live" and Souq hides
-- are NOT copied: the catalog still reads those live. No customer data.
--
-- `souq_listing_refresh` has one row: when the snapshot was last written. The
-- catalog falls back to the full query while it is missing or older than 30
-- minutes, so the code and this migration can go live in either order.
--
-- Additive and idempotent. Server-only (RLS on, no policies). No row changes
-- in existing tables. Applied on production
-- 2026-12-25 (owner-approved, after a rolled-back dry run).

CREATE TABLE IF NOT EXISTS public.souq_listed_stores (
  store_id  uuid PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.souq_listed_products (
  product_id  uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  store_id    uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS souq_listed_products_store_idx
  ON public.souq_listed_products (store_id);

CREATE TABLE IF NOT EXISTS public.souq_listing_refresh (
  id            smallint PRIMARY KEY DEFAULT 1,
  refreshed_at  timestamptz NOT NULL,
  CONSTRAINT souq_listing_refresh_one_row CHECK (id = 1)
);

ALTER TABLE public.souq_listed_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.souq_listed_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.souq_listing_refresh ENABLE ROW LEVEL SECURITY;

-- Rollback (the catalog goes back to the full query by itself):
--   DROP TABLE IF EXISTS public.souq_listing_refresh;
--   DROP TABLE IF EXISTS public.souq_listed_products;
--   DROP TABLE IF EXISTS public.souq_listed_stores;
