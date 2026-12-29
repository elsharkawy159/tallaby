-- 0233_plan_periods_and_billing_details.sql: plans paid every 3 or 6 months,
-- and what an invoice is made out to (ROADMAP.md F-195,
-- docs/superpowers/specs/2026-12-29-dashboard-upgrade-design.md, Phase 5).
--
--   1. sellers.plan_interval and sellers.plan_next_interval also take
--      'quarterly' and 'half_yearly'. Both checks only get wider, so every
--      row already passes them.
--   2. sellers.billing_details: company name, address and tax number the
--      seller typed for their invoices. NULL = nothing typed.
--
-- Idempotent, no row changes. Apply BEFORE deploying the code that ships with
-- it: Drizzle selects every column of sellers. The code live today works with it.
--
-- Rollback (after rolling the code back, and only while no seller is on a
-- 3 or 6 month period): put the two checks of 0216 back, then
--   ALTER TABLE public.sellers DROP COLUMN IF EXISTS billing_details;

BEGIN;

-- Behind one slow read, every page that reads sellers would wait too: give up and run it again.
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.sellers DROP CONSTRAINT IF EXISTS sellers_plan_interval_check;
ALTER TABLE public.sellers ADD CONSTRAINT sellers_plan_interval_check
  CHECK (plan_interval IN ('monthly', 'quarterly', 'half_yearly', 'yearly'));

ALTER TABLE public.sellers DROP CONSTRAINT IF EXISTS sellers_plan_next_interval_check;
ALTER TABLE public.sellers ADD CONSTRAINT sellers_plan_next_interval_check
  CHECK (plan_next_interval IS NULL OR plan_next_interval IN ('monthly', 'quarterly', 'half_yearly', 'yearly'));

ALTER TABLE public.sellers ADD COLUMN IF NOT EXISTS billing_details jsonb;

COMMIT;
