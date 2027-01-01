-- 0256_store_chat.sql: Tallaby Chat, the AI sales agent of a store
-- (ROADMAP.md F-206b).
--
--   0. chat_accounts and chat_sites: whose chat it is. A store on Tallaby today,
--      an outside website later (F-206f). The tables below belong to a site.
--   1. store_chat_settings: one row per site: the pilot list, the pause and
--      the seller's settings.
--   2. store_chat_knowledge: the seller's own questions and answers.
--   3. store_chat_conversations and store_chat_messages: chats with shoppers,
--      deleted after 90 days. No names or addresses are asked for, and phone
--      numbers are masked before a message is saved.
--   4. store_chat_periods and store_chat_claims: the replies an account
--      used in a month, and the claim behind each one, so a message is never
--      counted twice and an unanswered one is given back.
--   5. Reserves the address `chat`.
--
-- All server-only (RLS on, no policies). Only adds: nothing live reads these
-- tables. Stops without changing anything if a store already uses `chat`.
-- Idempotent. Run it BEFORE deploying its code, as one transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0256_store_chat.sql
--
-- Rollback: turn the switch `tallaby_chat` off; the tables can stay. To remove
-- them, drop the eight tables and put back is_reserved_subdomain as in 0244.

SET LOCAL lock_timeout = '5s';

-- Who a chat belongs to. A seller's account and a store's site carry the seller's
-- and the store's own ids. A person with an outside website has an account of
-- their own, also when they are a seller too: the two never share replies.
CREATE TABLE IF NOT EXISTS public.chat_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid CONSTRAINT chat_accounts_seller_key UNIQUE CONSTRAINT chat_accounts_seller_id_fkey REFERENCES public.sellers(id) ON DELETE CASCADE,
  user_id uuid CONSTRAINT chat_accounts_user_key UNIQUE CONSTRAINT chat_accounts_user_id_fkey REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_accounts_owner_check CHECK (num_nonnulls(seller_id, user_id) = 1 AND (seller_id IS NULL OR seller_id = id))
);

CREATE TABLE IF NOT EXISTS public.chat_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL CONSTRAINT chat_sites_account_id_fkey REFERENCES public.chat_accounts(id) ON DELETE CASCADE,
  -- Null for an outside website.
  store_id uuid CONSTRAINT chat_sites_store_key UNIQUE CONSTRAINT chat_sites_store_id_fkey REFERENCES public.stores(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_sites_store_check CHECK (store_id IS NULL OR store_id = id),
  -- The tables below point at the pair, so no row can name another account's site.
  CONSTRAINT chat_sites_id_account_key UNIQUE (id, account_id)
);
CREATE INDEX IF NOT EXISTS chat_sites_account_idx ON public.chat_sites (account_id);

CREATE TABLE IF NOT EXISTS public.store_chat_settings (
  site_id uuid PRIMARY KEY,
  account_id uuid NOT NULL,
  CONSTRAINT store_chat_settings_site_fkey FOREIGN KEY (site_id, account_id) REFERENCES public.chat_sites(id, account_id) ON DELETE CASCADE,
  -- Set in Admin only.
  pilot boolean NOT NULL DEFAULT false,
  paused boolean NOT NULL DEFAULT false,
  config jsonb NOT NULL DEFAULT '{}'::jsonb CONSTRAINT store_chat_settings_config_check CHECK (jsonb_typeof(config) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_chat_settings_account_idx ON public.store_chat_settings (account_id);

CREATE TABLE IF NOT EXISTS public.store_chat_knowledge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL,
  account_id uuid NOT NULL,
  CONSTRAINT store_chat_knowledge_site_fkey FOREIGN KEY (site_id, account_id) REFERENCES public.chat_sites(id, account_id) ON DELETE CASCADE,
  question text NOT NULL CONSTRAINT store_chat_knowledge_question_check CHECK (char_length(question) BETWEEN 1 AND 200),
  answer text NOT NULL CONSTRAINT store_chat_knowledge_answer_check CHECK (char_length(answer) BETWEEN 1 AND 1000),
  -- Shown as a button on the chat's first screen.
  is_button boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_chat_knowledge_site_idx ON public.store_chat_knowledge (site_id, position);
CREATE INDEX IF NOT EXISTS store_chat_knowledge_account_idx ON public.store_chat_knowledge (account_id);

CREATE TABLE IF NOT EXISTS public.store_chat_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL,
  account_id uuid NOT NULL,
  CONSTRAINT store_chat_conversations_site_fkey FOREIGN KEY (site_id, account_id) REFERENCES public.chat_sites(id, account_id) ON DELETE CASCADE,
  -- SHA-256, hex, of the random id in the shopper's cookie.
  visitor_hash text NOT NULL CONSTRAINT store_chat_conversations_visitor_check CHECK (visitor_hash ~ '^[0-9a-f]{64}$'),
  locale text NOT NULL CONSTRAINT store_chat_conversations_locale_check CHECK (locale IN ('ar', 'en')),
  needs_human boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_chat_conversations_visitor_idx ON public.store_chat_conversations (site_id, visitor_hash, last_message_at DESC);
CREATE INDEX IF NOT EXISTS store_chat_conversations_site_idx ON public.store_chat_conversations (site_id, last_message_at DESC, id);
CREATE INDEX IF NOT EXISTS store_chat_conversations_account_idx ON public.store_chat_conversations (account_id);
CREATE INDEX IF NOT EXISTS store_chat_conversations_last_idx ON public.store_chat_conversations (last_message_at);

CREATE TABLE IF NOT EXISTS public.store_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL CONSTRAINT store_chat_messages_conversation_id_fkey REFERENCES public.store_chat_conversations(id) ON DELETE CASCADE,
  site_id uuid NOT NULL,
  account_id uuid NOT NULL,
  CONSTRAINT store_chat_messages_site_fkey FOREIGN KEY (site_id, account_id) REFERENCES public.chat_sites(id, account_id) ON DELETE CASCADE,
  -- Made by the page for each message: its question and its answer share it.
  turn_id uuid NOT NULL,
  role text NOT NULL CONSTRAINT store_chat_messages_role_check CHECK (role IN ('user', 'assistant')),
  -- 'user' for a question; how it was answered for an answer.
  kind text NOT NULL CONSTRAINT store_chat_messages_kind_check CHECK (kind IN ('user', 'ready', 'ai', 'failed')),
  body text NOT NULL CONSTRAINT store_chat_messages_body_check CHECK (char_length(body) <= 4000),
  topic text,
  product_ids uuid[] NOT NULL DEFAULT '{}',
  -- The AI didn't know, and sent the shopper to the store.
  needs_human boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- One question and one answer per message, whatever the page sends twice.
CREATE UNIQUE INDEX IF NOT EXISTS store_chat_messages_turn_key ON public.store_chat_messages (site_id, turn_id, role);
CREATE INDEX IF NOT EXISTS store_chat_messages_conversation_idx ON public.store_chat_messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS store_chat_messages_unanswered_idx ON public.store_chat_messages (site_id, created_at DESC) WHERE needs_human;
CREATE INDEX IF NOT EXISTS store_chat_messages_account_idx ON public.store_chat_messages (account_id);

-- The quota belongs to the account and is shared by its sites.
CREATE TABLE IF NOT EXISTS public.store_chat_periods (
  account_id uuid NOT NULL CONSTRAINT store_chat_periods_account_id_fkey REFERENCES public.chat_accounts(id) ON DELETE CASCADE,
  -- A Cairo month ('2026-12'), 'once' for the Free plan, and for an outside
  -- website 'trial', 'packs' (bought replies) or the first day of a paid month ('p-2027-01-31').
  period text NOT NULL CONSTRAINT store_chat_periods_period_check CHECK (period IN ('once', 'trial', 'packs') OR period ~ '^\d{4}-\d{2}$' OR period ~ '^p-\d{4}-\d{2}-\d{2}$'),
  used integer NOT NULL DEFAULT 0 CONSTRAINT store_chat_periods_used_check CHECK (used >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_chat_periods_pkey PRIMARY KEY (account_id, period)
);

CREATE TABLE IF NOT EXISTS public.store_chat_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL,
  account_id uuid NOT NULL,
  CONSTRAINT store_chat_claims_site_fkey FOREIGN KEY (site_id, account_id) REFERENCES public.chat_sites(id, account_id) ON DELETE CASCADE,
  turn_id uuid NOT NULL,
  period text NOT NULL,
  -- open: the AI is answering. spent: the shopper got an answer. returned: given back.
  state text NOT NULL DEFAULT 'open' CONSTRAINT store_chat_claims_state_check CHECK (state IN ('open', 'spent', 'returned')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_chat_claims_turn_key UNIQUE (site_id, turn_id)
);
CREATE INDEX IF NOT EXISTS store_chat_claims_site_idx ON public.store_chat_claims (site_id, created_at) WHERE state <> 'returned';
CREATE INDEX IF NOT EXISTS store_chat_claims_open_idx ON public.store_chat_claims (created_at) WHERE state = 'open';
CREATE INDEX IF NOT EXISTS store_chat_claims_account_idx ON public.store_chat_claims (account_id);

ALTER TABLE public.chat_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_chat_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_chat_knowledge ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_chat_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_chat_claims ENABLE ROW LEVEL SECURITY;

-- ── Reserved address ─────────────────────────────────────────────────────
-- The full 0244 list plus the new name; mirrors packages/lib/src/storefront/index.ts.
DO $migration$
DECLARE
  hits text;
BEGIN
  SELECT string_agg(src || ': ' || subdomain, ', ' ORDER BY src, subdomain)
    INTO hits
  FROM (
    SELECT 'sellers ' || id::text AS src, subdomain FROM public.sellers WHERE lower(subdomain) = 'chat'
    UNION ALL
    SELECT 'stores ' || id::text, subdomain FROM public.stores WHERE lower(subdomain) = 'chat'
    UNION ALL
    SELECT 'seller_subdomain_redirects (seller ' || seller_id::text || ')', subdomain
      FROM public.seller_subdomain_redirects WHERE lower(subdomain) = 'chat'
  ) claims;

  IF hits IS NOT NULL THEN
    RAISE EXCEPTION '0256: reserved subdomain already in use (%); move it first', hits;
  END IF;

  CREATE OR REPLACE FUNCTION public.is_reserved_subdomain(sub text)
  RETURNS boolean
  LANGUAGE sql
  IMMUTABLE
  AS $reserved$
    SELECT sub = ANY (ARRAY[
      'www', 'api', 'app', 'admin', 'dashboard', 'seller', 'sellers', 'shipping',
      'driver', 'drivers', 'store', 'stores', 'shop', 'shops', 'mail', 'email',
      'smtp', 'imap', 'pop', 'ftp', 'cdn', 'static', 'assets', 'media', 'img',
      'images', 'files', 'blog', 'help', 'support', 'docs', 'status', 'auth',
      'login', 'account', 'accounts', 'checkout', 'cart', 'pay', 'payment',
      'payments', 'billing', 'affiliate', 'affiliates', 'dev', 'staging', 'test',
      'preview', 'beta', 'demo', 'ns1', 'ns2', 'tallaby',
      'glow', 'souq', 'souk', 'theme', 'themes', 'apps', 'freelancer', 'freelancers',
      'talent', 'partner', 'partners', 'careers', 'chat'
    ]);
  $reserved$;
END $migration$;
