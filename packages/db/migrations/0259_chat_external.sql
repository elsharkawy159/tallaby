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
--   5. chat_site_reads, chat_products, chat_texts: reading a website, and what
--      was found there. Each reading writes its own rows; the chat uses those of
--      `live_run`, so a bad reading changes nothing.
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

CREATE TABLE IF NOT EXISTS public.chat_site_reads (
  site_id uuid PRIMARY KEY,
  account_id uuid NOT NULL,
  -- waiting | reading | done | stopped
  state text NOT NULL DEFAULT 'waiting',
  -- The reading going on or last ended, and the one the chat answers from.
  run uuid NOT NULL DEFAULT gen_random_uuid(),
  live_run uuid,
  -- Where the next slice goes on. Null before the first and after the last.
  position jsonb,
  products integer NOT NULL DEFAULT 0,
  pages integer NOT NULL DEFAULT 0,
  reason text,
  -- Held by one worker at a time; free again when the time passes.
  lease uuid,
  lease_until timestamptz,
  -- The website was too busy: not before this.
  next_at timestamptz,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  live_at timestamptz,
  -- `live_run` is the seller's own product file, not a reading: no page to check.
  from_file boolean NOT NULL DEFAULT false,
  CONSTRAINT chat_site_reads_site_fkey FOREIGN KEY (site_id, account_id) REFERENCES public.chat_sites (id, account_id) ON DELETE CASCADE,
  CONSTRAINT chat_site_reads_state_check CHECK (state IN ('waiting', 'reading', 'done', 'stopped')),
  CONSTRAINT chat_site_reads_reason_check CHECK (reason IS NULL OR reason IN ('unreachable', 'blocked', 'moved', 'needs_browser', 'sitemap_off', 'no_products', 'too_few')),
  CONSTRAINT chat_site_reads_lease_check CHECK ((lease IS NULL) = (lease_until IS NULL))
);
ALTER TABLE public.chat_site_reads ADD COLUMN IF NOT EXISTS from_file boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS chat_site_reads_open_idx ON public.chat_site_reads (started_at) WHERE state IN ('waiting', 'reading');

CREATE TABLE IF NOT EXISTS public.chat_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  site_id uuid NOT NULL,
  run uuid NOT NULL,
  url text NOT NULL,
  title text NOT NULL,
  -- What the website showed at seen_at. Three decimals: Kuwait, Jordan. Null = not sure.
  price numeric(12,3),
  -- Choices cost different amounts, and price is the lowest.
  price_from boolean NOT NULL DEFAULT false,
  list_price numeric(12,3),
  currency text,
  available boolean,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  image text,
  summary text NOT NULL DEFAULT '',
  search_text text NOT NULL,
  -- The seller doesn't want it in the chat. Kept by the next reading.
  hidden boolean NOT NULL DEFAULT false,
  seen_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_products_site_fkey FOREIGN KEY (site_id, account_id) REFERENCES public.chat_sites (id, account_id) ON DELETE CASCADE,
  CONSTRAINT chat_products_url_check CHECK (url ~ '^https?://' AND length(url) <= 2000),
  CONSTRAINT chat_products_price_check CHECK ((price IS NULL AND list_price IS NULL) OR (price > 0 AND (list_price IS NULL OR list_price > price))),
  CONSTRAINT chat_products_run_url_key UNIQUE (site_id, run, url)
);

CREATE TABLE IF NOT EXISTS public.chat_texts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  site_id uuid NOT NULL,
  run uuid NOT NULL,
  url text NOT NULL,
  title text NOT NULL DEFAULT '',
  -- Which piece of the page this is, from 0.
  piece integer NOT NULL,
  body text NOT NULL,
  search_text text NOT NULL,
  CONSTRAINT chat_texts_site_fkey FOREIGN KEY (site_id, account_id) REFERENCES public.chat_sites (id, account_id) ON DELETE CASCADE,
  CONSTRAINT chat_texts_url_check CHECK (length(url) <= 2000),
  CONSTRAINT chat_texts_run_url_key UNIQUE (site_id, run, url, piece)
);

-- Questions and answers the AI found on the website's own pages, waiting for the
-- seller's yes, and a hash of the pages they came from.
ALTER TABLE public.chat_site_reads
  ADD COLUMN IF NOT EXISTS suggestions jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS suggested_for text;

-- A document the seller added. We keep its text, never the file.
CREATE TABLE IF NOT EXISTS public.chat_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  site_id uuid NOT NULL,
  name text NOT NULL,
  kind text NOT NULL,
  chars integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_documents_site_fkey FOREIGN KEY (site_id, account_id) REFERENCES public.chat_sites (id, account_id) ON DELETE CASCADE,
  CONSTRAINT chat_documents_kind_check CHECK (kind IN ('pdf', 'word', 'sheet', 'text'))
);
CREATE INDEX IF NOT EXISTS chat_documents_site_idx ON public.chat_documents (site_id, created_at);

-- A document's pieces live beside the pages' ones, outside every reading
-- (`run` is the document's id). `roots`: the words a question can find it by.
ALTER TABLE public.chat_texts
  ADD COLUMN IF NOT EXISTS document_id uuid CONSTRAINT chat_texts_document_id_fkey REFERENCES public.chat_documents (id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS roots text[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS chat_texts_document_idx ON public.chat_texts (document_id) WHERE document_id IS NOT NULL;

-- What shoppers did on a website, one row a day: numbers only.
CREATE TABLE IF NOT EXISTS public.chat_daily (
  site_id uuid NOT NULL,
  account_id uuid NOT NULL,
  day date NOT NULL,
  opened integer NOT NULL DEFAULT 0,
  clicked integer NOT NULL DEFAULT 0,
  CONSTRAINT chat_daily_pkey PRIMARY KEY (site_id, day),
  CONSTRAINT chat_daily_site_fkey FOREIGN KEY (site_id, account_id) REFERENCES public.chat_sites (id, account_id) ON DELETE CASCADE
);

ALTER TABLE public.chat_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_site_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_texts ENABLE ROW LEVEL SECURITY;
