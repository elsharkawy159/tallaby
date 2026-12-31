-- 0256_store_chat.sql: Tallaby Chat, the AI sales agent of a store
-- (ROADMAP.md F-206b).
--
--   1. store_chat_settings: one row per store: the pilot list, the pause and
--      the seller's settings.
--   2. store_chat_knowledge: the seller's own questions and answers.
--   3. store_chat_conversations and store_chat_messages: chats with shoppers,
--      deleted after 90 days. No names or addresses are asked for, and phone
--      numbers are masked before a message is saved.
--   4. store_chat_periods and store_chat_claims: the replies a seller account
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
-- them, drop the six tables and put back is_reserved_subdomain as in 0244.

SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.store_chat_settings (
  store_id uuid PRIMARY KEY CONSTRAINT store_chat_settings_store_id_fkey REFERENCES public.stores(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL CONSTRAINT store_chat_settings_seller_id_fkey REFERENCES public.sellers(id) ON DELETE CASCADE,
  -- Set in Admin only.
  pilot boolean NOT NULL DEFAULT false,
  paused boolean NOT NULL DEFAULT false,
  config jsonb NOT NULL DEFAULT '{}'::jsonb CONSTRAINT store_chat_settings_config_check CHECK (jsonb_typeof(config) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_chat_settings_seller_idx ON public.store_chat_settings (seller_id);

CREATE TABLE IF NOT EXISTS public.store_chat_knowledge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL CONSTRAINT store_chat_knowledge_store_id_fkey REFERENCES public.stores(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL CONSTRAINT store_chat_knowledge_seller_id_fkey REFERENCES public.sellers(id) ON DELETE CASCADE,
  question text NOT NULL CONSTRAINT store_chat_knowledge_question_check CHECK (char_length(question) BETWEEN 1 AND 200),
  answer text NOT NULL CONSTRAINT store_chat_knowledge_answer_check CHECK (char_length(answer) BETWEEN 1 AND 1000),
  -- Shown as a button on the chat's first screen.
  is_button boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_chat_knowledge_store_idx ON public.store_chat_knowledge (store_id, position);
CREATE INDEX IF NOT EXISTS store_chat_knowledge_seller_idx ON public.store_chat_knowledge (seller_id);

CREATE TABLE IF NOT EXISTS public.store_chat_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL CONSTRAINT store_chat_conversations_store_id_fkey REFERENCES public.stores(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL CONSTRAINT store_chat_conversations_seller_id_fkey REFERENCES public.sellers(id) ON DELETE CASCADE,
  -- SHA-256, hex, of the random id in the shopper's cookie.
  visitor_hash text NOT NULL CONSTRAINT store_chat_conversations_visitor_check CHECK (visitor_hash ~ '^[0-9a-f]{64}$'),
  locale text NOT NULL CONSTRAINT store_chat_conversations_locale_check CHECK (locale IN ('ar', 'en')),
  needs_human boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_chat_conversations_visitor_idx ON public.store_chat_conversations (store_id, visitor_hash, last_message_at DESC);
CREATE INDEX IF NOT EXISTS store_chat_conversations_store_idx ON public.store_chat_conversations (store_id, last_message_at DESC, id);
CREATE INDEX IF NOT EXISTS store_chat_conversations_seller_idx ON public.store_chat_conversations (seller_id);
CREATE INDEX IF NOT EXISTS store_chat_conversations_last_idx ON public.store_chat_conversations (last_message_at);

CREATE TABLE IF NOT EXISTS public.store_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL CONSTRAINT store_chat_messages_conversation_id_fkey REFERENCES public.store_chat_conversations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL CONSTRAINT store_chat_messages_store_id_fkey REFERENCES public.stores(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL CONSTRAINT store_chat_messages_seller_id_fkey REFERENCES public.sellers(id) ON DELETE CASCADE,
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
CREATE UNIQUE INDEX IF NOT EXISTS store_chat_messages_turn_key ON public.store_chat_messages (store_id, turn_id, role);
CREATE INDEX IF NOT EXISTS store_chat_messages_conversation_idx ON public.store_chat_messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS store_chat_messages_unanswered_idx ON public.store_chat_messages (store_id, created_at DESC) WHERE needs_human;
CREATE INDEX IF NOT EXISTS store_chat_messages_seller_idx ON public.store_chat_messages (seller_id);

-- The quota belongs to the account and is shared by its stores.
CREATE TABLE IF NOT EXISTS public.store_chat_periods (
  seller_id uuid NOT NULL CONSTRAINT store_chat_periods_seller_id_fkey REFERENCES public.sellers(id) ON DELETE CASCADE,
  -- A Cairo month ('2026-12'), or 'once' for the Free plan.
  period text NOT NULL CONSTRAINT store_chat_periods_period_check CHECK (period = 'once' OR period ~ '^\d{4}-\d{2}$'),
  used integer NOT NULL DEFAULT 0 CONSTRAINT store_chat_periods_used_check CHECK (used >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_chat_periods_pkey PRIMARY KEY (seller_id, period)
);

CREATE TABLE IF NOT EXISTS public.store_chat_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL CONSTRAINT store_chat_claims_store_id_fkey REFERENCES public.stores(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL CONSTRAINT store_chat_claims_seller_id_fkey REFERENCES public.sellers(id) ON DELETE CASCADE,
  turn_id uuid NOT NULL,
  period text NOT NULL,
  -- open: the AI is answering. spent: the shopper got an answer. returned: given back.
  state text NOT NULL DEFAULT 'open' CONSTRAINT store_chat_claims_state_check CHECK (state IN ('open', 'spent', 'returned')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_chat_claims_turn_key UNIQUE (store_id, turn_id)
);
CREATE INDEX IF NOT EXISTS store_chat_claims_store_idx ON public.store_chat_claims (store_id, created_at) WHERE state <> 'returned';
CREATE INDEX IF NOT EXISTS store_chat_claims_open_idx ON public.store_chat_claims (created_at) WHERE state = 'open';
CREATE INDEX IF NOT EXISTS store_chat_claims_seller_idx ON public.store_chat_claims (seller_id);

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
