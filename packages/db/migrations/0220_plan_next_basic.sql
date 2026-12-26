-- 0220_plan_next_basic.sql: a pending plan change may be 'basic'.
--
-- 0216 reached production in its first version, when the plan was called
-- 'growth', so the live sellers_plan_next_check rejects 'basic' and a seller
-- who moves from Pro down to Basic gets an error. This makes the check the one
-- 0216 has today. A no-op where the check already allows 'basic'.
--
-- Constraint only, no row changes, idempotent. If a row still holds 'growth',
-- the new check fails and the transaction changes nothing. No deploy order.
--
-- Rollback: the same swap with ('free', 'growth', 'pro').

BEGIN;

SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'sellers_plan_next_check'
      AND conrelid = 'public.sellers'::regclass
      AND pg_get_constraintdef(oid) LIKE '%''basic''%'
  ) THEN
    ALTER TABLE public.sellers DROP CONSTRAINT IF EXISTS sellers_plan_next_check;
    ALTER TABLE public.sellers ADD CONSTRAINT sellers_plan_next_check
      CHECK (plan_next IS NULL OR plan_next IN ('free', 'basic', 'pro'));
  END IF;
END $$;

COMMIT;
