-- 0259_chat_external.sql: Tallaby Chat for websites outside Tallaby
-- (ROADMAP.md F-206f). Needs 0256.
--
--   1. chat_accounts: the trial, the plan, what is paid and the bought replies
--      of a person with an outside website. A Tallaby seller's row stays empty:
--      their replies come from their Tallaby plan.
--   2. chat_sites: an outside website's address and public key, and when our code was
--      found on it.
--   3. chat_trials: the websites that used their free trial, as a hash, kept
--      when the account is deleted so a website gets one trial only.
--   4. ai_usage_logs: seller_id becomes optional beside a neutral owner_ref,
--      so the AI calls of an outside account are logged too. Exactly one is set.
--      Existing rows and every seller's numbers stay the same.
--
-- All server-only (RLS on, no policies). Idempotent. Run it after 0256 and
-- BEFORE deploying its code, as one transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0259_chat_external.sql
--
-- Rollback: turn the switch `tallaby_chat_external` off; everything can stay.

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.chat_accounts
  ADD COLUMN IF NOT EXISTS locale text NOT NULL DEFAULT 'ar',
  ADD COLUMN IF NOT EXISTS trial_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS plan text,
  -- The Cairo day the paid months are counted from, and when they end.
  ADD COLUMN IF NOT EXISTS paid_from date,
  ADD COLUMN IF NOT EXISTS paid_until timestamptz,
  -- Every reply ever bought in packs. What was used is store_chat_periods 'packs'.
  ADD COLUMN IF NOT EXISTS bought_replies integer NOT NULL DEFAULT 0;

ALTER TABLE public.chat_accounts
  DROP CONSTRAINT IF EXISTS chat_accounts_locale_check,
  DROP CONSTRAINT IF EXISTS chat_accounts_trial_check,
  DROP CONSTRAINT IF EXISTS chat_accounts_plan_check,
  DROP CONSTRAINT IF EXISTS chat_accounts_bought_check,
  DROP CONSTRAINT IF EXISTS chat_accounts_seller_plan_check;
ALTER TABLE public.chat_accounts
  ADD CONSTRAINT chat_accounts_locale_check CHECK (locale IN ('ar', 'en')),
  ADD CONSTRAINT chat_accounts_trial_check CHECK ((trial_started_at IS NULL) = (trial_ends_at IS NULL)),
  ADD CONSTRAINT chat_accounts_plan_check CHECK ((plan IS NULL AND paid_from IS NULL AND paid_until IS NULL) OR (plan IN ('start', 'grow', 'scale') AND paid_from IS NOT NULL AND paid_until IS NOT NULL)),
  ADD CONSTRAINT chat_accounts_bought_check CHECK (bought_replies >= 0),
  ADD CONSTRAINT chat_accounts_seller_plan_check CHECK (seller_id IS NULL OR (plan IS NULL AND trial_started_at IS NULL AND bought_replies = 0));

ALTER TABLE public.chat_sites
  ADD COLUMN IF NOT EXISTS website text,
  -- The website's address without "www.", in lower case.
  ADD COLUMN IF NOT EXISTS host text,
  -- In the line of code on the website. Not a secret.
  ADD COLUMN IF NOT EXISTS public_key text,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz;

ALTER TABLE public.chat_sites
  DROP CONSTRAINT IF EXISTS chat_sites_website_check;
ALTER TABLE public.chat_sites
  ADD CONSTRAINT chat_sites_website_check CHECK (
    (store_id IS NOT NULL AND website IS NULL AND host IS NULL AND public_key IS NULL AND verified_at IS NULL)
    OR (store_id IS NULL AND website IS NOT NULL AND host IS NOT NULL AND host = lower(host) AND public_key IS NOT NULL)
  );
CREATE UNIQUE INDEX IF NOT EXISTS chat_sites_public_key_key ON public.chat_sites (public_key);
-- Two accounts may add the same website: only its owner can put our code on it.
CREATE UNIQUE INDEX IF NOT EXISTS chat_sites_account_host_key ON public.chat_sites (account_id, host);

CREATE TABLE IF NOT EXISTS public.chat_trials (
  host_hash text PRIMARY KEY CONSTRAINT chat_trials_hash_check CHECK (host_hash ~ '^[0-9a-f]{64}$'),
  -- No foreign key: the row outlives its account.
  account_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Today's replies of every trial together, counted under a lock with each claim.
CREATE INDEX IF NOT EXISTS store_chat_claims_trial_idx ON public.store_chat_claims (created_at) WHERE period = 'trial' AND state <> 'returned';

ALTER TABLE public.ai_usage_logs ADD COLUMN IF NOT EXISTS owner_ref uuid;
ALTER TABLE public.ai_usage_logs ALTER COLUMN seller_id DROP NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ai_usage_logs_owner_check' AND conrelid = 'public.ai_usage_logs'::regclass) THEN
    ALTER TABLE public.ai_usage_logs ADD CONSTRAINT ai_usage_logs_owner_check CHECK (num_nonnulls(seller_id, owner_ref) = 1);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS ai_usage_logs_owner_created_idx ON public.ai_usage_logs (owner_ref, created_at DESC) WHERE owner_ref IS NOT NULL;

ALTER TABLE public.chat_trials ENABLE ROW LEVEL SECURITY;
