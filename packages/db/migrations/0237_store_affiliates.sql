-- 0237_store_affiliates.sql (ROADMAP.md F-199, dashboard upgrade Phase 9)
--
-- A store's own affiliates: people who share its links for a commission. Not the
-- marketplace's `affiliates` / `affiliate_commissions`, and not the seller referrals
-- of F-37 (`referral_*`); neither is touched.
--
--   * store_affiliates: one row per person and store. `code` ends their link
--     (?aff=<code>). `currency` is the store's when the commission was typed.
--   * store_affiliate_clicks: visits per affiliate and Cairo day. No visitor data.
--   * store_affiliate_orders: the order an affiliate brought and the commission that
--     applied that day. Earned or cancelled is never stored: it is read from the
--     order's own status, so no status change can be missed or counted twice.
--   * store_affiliate_payouts: what the seller says they paid. No wallet is involved.
--   * affiliate_sign_in_codes, affiliate_sessions: signing in to affiliate.tallaby.com
--     with a code sent by email. Only hashes are stored.
--
-- Server-only (RLS on, no policies). Additive and idempotent; no row changes.
-- `affiliate` is already in is_reserved_subdomain. Apply BEFORE deploying the code
-- that reads it (Marketing > Affiliates, affiliate.tallaby.com). Checkout works without
-- it: an order is then only not linked to an affiliate.

BEGIN;

CREATE TABLE IF NOT EXISTS public.store_affiliates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL,
  store_id uuid NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  code text NOT NULL,
  commission_type text NOT NULL,
  commission_value numeric(10,2) NOT NULL,
  currency text NOT NULL,
  cookie_days integer NOT NULL DEFAULT 30,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_affiliates_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT store_affiliates_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE,
  CONSTRAINT store_affiliates_name_check CHECK (char_length(name) BETWEEN 1 AND 100),
  CONSTRAINT store_affiliates_email_check CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 320),
  CONSTRAINT store_affiliates_phone_check CHECK (char_length(phone) <= 32),
  CONSTRAINT store_affiliates_code_check CHECK (code ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  CONSTRAINT store_affiliates_commission_type_check CHECK (commission_type IN ('percent', 'fixed')),
  CONSTRAINT store_affiliates_commission_value_check CHECK (commission_value > 0 AND (commission_type <> 'percent' OR commission_value <= 100)),
  CONSTRAINT store_affiliates_currency_check CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT store_affiliates_cookie_days_check CHECK (cookie_days BETWEEN 1 AND 365),
  CONSTRAINT store_affiliates_status_check CHECK (status IN ('active', 'inactive'))
);
CREATE UNIQUE INDEX IF NOT EXISTS store_affiliates_store_code_key ON public.store_affiliates (store_id, code);
CREATE UNIQUE INDEX IF NOT EXISTS store_affiliates_store_email_key ON public.store_affiliates (store_id, email);
CREATE INDEX IF NOT EXISTS store_affiliates_email_idx ON public.store_affiliates (email);
CREATE INDEX IF NOT EXISTS store_affiliates_seller_id_idx ON public.store_affiliates (seller_id);

CREATE TABLE IF NOT EXISTS public.store_affiliate_clicks (
  affiliate_id uuid NOT NULL,
  day date NOT NULL,
  clicks integer NOT NULL DEFAULT 0,
  CONSTRAINT store_affiliate_clicks_pkey PRIMARY KEY (affiliate_id, day),
  CONSTRAINT store_affiliate_clicks_affiliate_id_fkey FOREIGN KEY (affiliate_id) REFERENCES public.store_affiliates(id) ON DELETE CASCADE,
  CONSTRAINT store_affiliate_clicks_clicks_check CHECK (clicks >= 0)
);

CREATE TABLE IF NOT EXISTS public.store_affiliate_orders (
  order_id uuid PRIMARY KEY,
  affiliate_id uuid NOT NULL,
  commission_type text NOT NULL,
  commission_value numeric(10,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_affiliate_orders_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE,
  CONSTRAINT store_affiliate_orders_affiliate_id_fkey FOREIGN KEY (affiliate_id) REFERENCES public.store_affiliates(id) ON DELETE CASCADE,
  CONSTRAINT store_affiliate_orders_commission_type_check CHECK (commission_type IN ('percent', 'fixed')),
  CONSTRAINT store_affiliate_orders_commission_value_check CHECK (commission_value > 0)
);
CREATE INDEX IF NOT EXISTS store_affiliate_orders_affiliate_idx ON public.store_affiliate_orders (affiliate_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.store_affiliate_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL,
  amount numeric(10,2) NOT NULL,
  currency text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_affiliate_payouts_affiliate_id_fkey FOREIGN KEY (affiliate_id) REFERENCES public.store_affiliates(id) ON DELETE CASCADE,
  CONSTRAINT store_affiliate_payouts_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT store_affiliate_payouts_amount_check CHECK (amount > 0),
  CONSTRAINT store_affiliate_payouts_currency_check CHECK (currency ~ '^[A-Z]{3}$')
);
CREATE INDEX IF NOT EXISTS store_affiliate_payouts_affiliate_idx ON public.store_affiliate_payouts (affiliate_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.affiliate_sign_in_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  code_hash text NOT NULL,
  attempts smallint NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT affiliate_sign_in_codes_email_check CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 320),
  CONSTRAINT affiliate_sign_in_codes_attempts_check CHECK (attempts BETWEEN 0 AND 100)
);
CREATE INDEX IF NOT EXISTS affiliate_sign_in_codes_email_idx ON public.affiliate_sign_in_codes (email, created_at DESC);
CREATE INDEX IF NOT EXISTS affiliate_sign_in_codes_expires_idx ON public.affiliate_sign_in_codes (expires_at);

CREATE TABLE IF NOT EXISTS public.affiliate_sessions (
  token_hash text PRIMARY KEY,
  email text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT affiliate_sessions_email_check CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 320)
);
CREATE INDEX IF NOT EXISTS affiliate_sessions_expires_idx ON public.affiliate_sessions (expires_at);

ALTER TABLE public.store_affiliates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_affiliate_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_affiliate_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_affiliate_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_sign_in_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_sessions ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Rollback (after rolling the code back):
--   DROP TABLE public.affiliate_sessions, public.affiliate_sign_in_codes, public.store_affiliate_payouts,
--     public.store_affiliate_orders, public.store_affiliate_clicks, public.store_affiliates;
