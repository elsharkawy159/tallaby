-- 0192: COD deposit, any whole percent from 1 to 90 (ROADMAP.md F-21, owner 2026-11-28).
--
-- The seller now picks 10, 20 or 50 % or types their own percent, and can limit
-- the deposit to some places or to orders from a total (stores.settings.codDeposit,
-- JSON, no column; packages/lib/src/orders/cod-deposit.lib.ts). Only the order
-- snapshot needs a change: 0166's orders_deposit_check allowed
-- deposit_percent IN (10, 20, 30, 50); this widens it to 1–90. Every existing
-- row (NULL or 10/20/30/50) passes the new check.
--
-- Widens a CHECK only; no row changes. Apply on staging, then production with
-- owner approval, BEFORE deploying the code that ships with it: a store with a
-- custom percent would otherwise fail every deposit order insert. Idempotent:
-- skipped once the live definition already allows 1–90.

DO $$
DECLARE
  current_def text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO current_def
  FROM pg_constraint
  WHERE conname = 'orders_deposit_check' AND conrelid = 'public.orders'::regclass;

  IF current_def IS NOT NULL AND current_def LIKE '%deposit_percent >= 1%' THEN
    RAISE NOTICE '0192: orders_deposit_check already allows 1-90, nothing to do';
    RETURN;
  END IF;

  IF current_def IS NOT NULL THEN
    ALTER TABLE public.orders DROP CONSTRAINT orders_deposit_check;
  END IF;

  ALTER TABLE public.orders ADD CONSTRAINT orders_deposit_check CHECK (
    (deposit_status IS NULL OR deposit_status IN ('awaiting', 'reported', 'paid'))
    AND (deposit_percent IS NULL OR (deposit_percent >= 1 AND deposit_percent <= 90))
    AND (deposit_amount IS NULL OR deposit_amount >= 0)
    AND ((deposit_status IS NULL) = (deposit_amount IS NULL))
  ) NOT VALID;
  ALTER TABLE public.orders VALIDATE CONSTRAINT orders_deposit_check;
END $$;
