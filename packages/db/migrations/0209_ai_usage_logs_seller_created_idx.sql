-- 0209: index for the AI daily dollar cap (ROADMAP.md F-142r).
--
-- `checkDailySpend` (packages/ai/src/usage.server.ts) sums one seller's
-- `cost_micro_usd` since the Cairo day start on every metered AI turn. The only
-- seller index so far is (seller_id, feature, created_at DESC), which cannot
-- serve a seller + created_at range without a feature, so the sum scanned the
-- seller's whole history. This index makes it a short range read.
--
-- Additive, no row changes, idempotent. The code works without it (slower).
-- On production run the statement with CONCURRENTLY, outside a transaction:
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS ai_usage_logs_seller_created_idx
--     ON public.ai_usage_logs (seller_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ai_usage_logs_seller_created_idx
  ON public.ai_usage_logs (seller_id, created_at DESC);
