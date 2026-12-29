-- 0232_order_delivery_method.sql: how the customer gets an order, and pickup
-- from the shop (ROADMAP.md F-194,
-- docs/superpowers/specs/2026-12-29-dashboard-upgrade-design.md, Phase 4).
--
--   1. orders.delivery_method: 'delivery' (every order so far) or 'pickup'.
--      Digital orders stay marked by is_digital_only.
--   2. user_addresses.is_pickup: the row a pickup order saves, holding the
--      customer's name and phone with the shop's address. It is never one of
--      the customer's own saved addresses, so no address list shows it.
--
-- Additive and idempotent. Both defaults are constants, so no table is
-- rewritten and no row changes. Apply BEFORE deploying the code that ships
-- with it: Drizzle selects every column of both tables.
--
-- Rollback (after rolling the code back):
--   ALTER TABLE public.orders DROP COLUMN IF EXISTS delivery_method;
--   ALTER TABLE public.user_addresses DROP COLUMN IF EXISTS is_pickup;

BEGIN;

-- Behind one slow read, checkouts would wait too: give up and run it again.
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_method text NOT NULL DEFAULT 'delivery';

ALTER TABLE public.user_addresses
  ADD COLUMN IF NOT EXISTS is_pickup boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'orders_delivery_method_check'
      AND conrelid = 'public.orders'::regclass
  ) THEN
    -- NOT VALID skips the scan while the table is locked: every row holds the default.
    ALTER TABLE public.orders ADD CONSTRAINT orders_delivery_method_check
      CHECK (delivery_method IN ('delivery', 'pickup')) NOT VALID;
  END IF;
END $$;

COMMIT;

ALTER TABLE public.orders VALIDATE CONSTRAINT orders_delivery_method_check;
