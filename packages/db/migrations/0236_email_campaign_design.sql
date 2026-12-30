-- 0236_email_campaign_design.sql (ROADMAP.md F-198, dashboard upgrade Phase 8)
--
-- The email editor: a campaign keeps its design, and can show up to 10 products.
--
--   * store_email_campaigns.design: the blocks and look, cleaned by
--     packages/lib/src/email-campaigns/email-design.lib.ts. NULL = made before
--     the editor; it is still sent from its text. `body` and `product_ids` stay
--     filled, so older code and the campaign list keep working.
--   * products check: 4 -> 10.
--
-- Additive and idempotent; no row changes. Apply BEFORE deploying the code that
-- reads it (every campaign read selects the column).

BEGIN;

ALTER TABLE public.store_email_campaigns ADD COLUMN IF NOT EXISTS design jsonb;

ALTER TABLE public.store_email_campaigns DROP CONSTRAINT IF EXISTS store_email_campaigns_design_check;
ALTER TABLE public.store_email_campaigns
  ADD CONSTRAINT store_email_campaigns_design_check
  CHECK (design IS NULL OR (jsonb_typeof(design) = 'object' AND pg_column_size(design) <= 65536));

ALTER TABLE public.store_email_campaigns DROP CONSTRAINT IF EXISTS store_email_campaigns_products_check;
ALTER TABLE public.store_email_campaigns
  ADD CONSTRAINT store_email_campaigns_products_check CHECK (cardinality(product_ids) <= 10);

COMMIT;

-- Rollback (after rolling the code back): DROP the design column and its check.
-- Leave the products check at 10: a campaign may already hold more than 4.
