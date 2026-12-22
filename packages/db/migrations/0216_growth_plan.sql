-- 0216_growth_plan.sql: the Basic plan columns (file name kept: the plan was called growth before the 2026-12-22 rename; 0216 was never applied, so no row holds that id)
-- (docs/superpowers/specs/2026-12-19-growth-plan-localized-pricing-design.md).
--
--   1. sellers.plan_interval: 'monthly' | 'yearly', the billing interval of the
--      current plan period (default 'monthly'; existing rows stay monthly).
--   2. sellers.plan_next / sellers.plan_next_interval: the plan (and interval)
--      that takes over at the end of the current period (a downgrade or a
--      cancel to 'free'); NULL = nothing pending.
--   3. sellers.plan may now be 'basic'. Migration 0050 added the column with no
--      CHECK, so normally nothing needs widening. If a live database does carry
--      a CHECK on sellers.plan that lacks 'basic', it is rebuilt from its live
--      definition with 'basic' added (a guarded swap, so a re-run is a no-op).
--
-- Additive and idempotent, no row changes (ADD COLUMN with a constant default
-- is not a table rewrite on Postgres 11+). NOT applied anywhere yet: apply on
-- production only with owner approval (rolled-back dry run first), BEFORE
-- deploying the code that ships with it, since Drizzle selects every sellers
-- column.
--
-- Rollback:
--   ALTER TABLE public.sellers DROP COLUMN IF EXISTS plan_interval,
--     DROP COLUMN IF EXISTS plan_next, DROP COLUMN IF EXISTS plan_next_interval;

BEGIN;

-- 0214 precedent: a stalled read query held a lock, so give up instead of queueing.
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.sellers
  ADD COLUMN IF NOT EXISTS plan_interval text NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS plan_next text,
  ADD COLUMN IF NOT EXISTS plan_next_interval text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sellers_plan_interval_check' AND conrelid = 'public.sellers'::regclass) THEN
    ALTER TABLE public.sellers ADD CONSTRAINT sellers_plan_interval_check
      CHECK (plan_interval IN ('monthly', 'yearly'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sellers_plan_next_check' AND conrelid = 'public.sellers'::regclass) THEN
    ALTER TABLE public.sellers ADD CONSTRAINT sellers_plan_next_check
      CHECK (plan_next IS NULL OR plan_next IN ('free', 'basic', 'pro'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sellers_plan_next_interval_check' AND conrelid = 'public.sellers'::regclass) THEN
    ALTER TABLE public.sellers ADD CONSTRAINT sellers_plan_next_interval_check
      CHECK (plan_next_interval IS NULL OR plan_next_interval IN ('monthly', 'yearly'));
  END IF;
END $$;

-- Widen a live CHECK on sellers.plan (if any) to allow 'basic'.
DO $$
DECLARE
  c record;
  def text;
BEGIN
  FOR c IN
    SELECT conname, pg_get_constraintdef(oid) AS d
    FROM pg_constraint
    WHERE conrelid = 'public.sellers'::regclass
      AND contype = 'c'
      AND conname NOT IN ('sellers_plan_interval_check', 'sellers_plan_next_check', 'sellers_plan_next_interval_check')
      AND pg_get_constraintdef(oid) ~ '\(plan = ANY|\(plan IN'
      AND pg_get_constraintdef(oid) NOT LIKE '%basic%'
  LOOP
    def := c.d;
    IF def LIKE '%''pro''::text%' THEN
      EXECUTE format('ALTER TABLE public.sellers DROP CONSTRAINT %I', c.conname);
      EXECUTE format(
        'ALTER TABLE public.sellers ADD CONSTRAINT %I %s',
        c.conname,
        replace(def, '''pro''::text', '''pro''::text, ''basic''::text')
      );
    ELSE
      RAISE NOTICE 'sellers constraint % checks plan but has no pro value; left unchanged: %', c.conname, def;
    END IF;
  END LOOP;
END $$;

COMMIT;
