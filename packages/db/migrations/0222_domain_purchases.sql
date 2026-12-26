-- 0222_domain_purchases.sql — Buy a domain from the dashboard (ROADMAP.md F-133c,
-- docs/plans/buy-domain-namecom.md §5).
--
-- Adds:
--   1. `registered_domains`: domains Tallaby registered at name.com for a seller
--      (the seller is the registrant). Server-only (RLS on, no policies).
--   2. `domain_orders`: each purchase or renewal, one row per attempt, moving
--      through the states of plan §4.2. `id` is the name.com X-Idempotency-Key.
--      Server-only.
--   3. `namecom_webhook_events`: name.com webhook event ids already handled
--      (delivery is at-least-once). Server-only.
--   4. Seller bell types domain_live, domain_failed_refunded, domain_verify_email,
--      domain_renewal_due, domain_renewed, domain_renewal_failed, domain_expired;
--      admin bell types domain_order_stuck, registrar_credit_low, registrar_notice.
--      Both checks are widened from their live definition, guarded.
--
-- Seller and store keys are ON DELETE SET NULL, not CASCADE: the Reseller
-- Agreement (§17) makes us keep registration and payment records for 7 years,
-- and a deleted account must not take a paid registration's history with it.
--
-- Hand-written, additive and idempotent: safe to re-run. No row changes. The
-- `domain_purchase` platform switch needs no row (missing = off). Apply BEFORE
-- deploying the code that ships with it; that code treats missing tables as
-- "domain buying not available yet".

SET lock_timeout = '5s';

-- ── 1. registered_domains ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.registered_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid REFERENCES public.sellers(id) ON DELETE SET NULL,
  store_id uuid REFERENCES public.stores(id) ON DELETE SET NULL,
  domain text NOT NULL,
  registrar text NOT NULL DEFAULT 'namecom',
  registrar_order_id text,
  registered_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  auto_renew boolean NOT NULL DEFAULT true,
  -- What the next renewal costs the seller (piastres) and us (USD cents), refreshed 30 days before expiry.
  renewal_price_piastres integer,
  renewal_cost_cents integer,
  locked boolean NOT NULL DEFAULT true,
  privacy boolean NOT NULL DEFAULT true,
  -- The registrant contact as sent to name.com (snapshot).
  contact jsonb NOT NULL,
  contact_verified_at timestamptz,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT registered_domains_domain_key UNIQUE (domain),
  CONSTRAINT registered_domains_domain_lower CHECK (domain = lower(domain)),
  CONSTRAINT registered_domains_registrar_check CHECK (registrar IN ('namecom')),
  CONSTRAINT registered_domains_status_check CHECK (status IN ('active', 'expired', 'transferred_out', 'removed')),
  CONSTRAINT registered_domains_contact_object CHECK (jsonb_typeof(contact) = 'object'),
  CONSTRAINT registered_domains_renewal_price_check CHECK (renewal_price_piastres IS NULL OR renewal_price_piastres >= 0),
  CONSTRAINT registered_domains_renewal_cost_check CHECK (renewal_cost_cents IS NULL OR renewal_cost_cents >= 0)
);

ALTER TABLE public.registered_domains ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS registered_domains_seller_idx ON public.registered_domains (seller_id);
CREATE INDEX IF NOT EXISTS registered_domains_expires_idx ON public.registered_domains (expires_at) WHERE status = 'active';

-- ── 2. domain_orders ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.domain_orders (
  -- Also the X-Idempotency-Key sent to name.com.
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid REFERENCES public.sellers(id) ON DELETE SET NULL,
  store_id uuid REFERENCES public.stores(id) ON DELETE SET NULL,
  registered_domain_id uuid REFERENCES public.registered_domains(id) ON DELETE SET NULL,
  kind text NOT NULL,
  domain text NOT NULL,
  years integer NOT NULL DEFAULT 1,
  -- What the seller paid (piastres) and what name.com quoted us (USD cents, before VAT).
  price_piastres integer NOT NULL,
  cost_cents integer NOT NULL,
  -- What name.com really took (USD cents, VAT included), once known.
  total_paid_cents integer,
  registrar_order_id text,
  status text NOT NULL,
  error_code text,
  error_message text,
  -- Renewals: the expiry date being renewed (one renewal per period).
  period_key date,
  -- Registrations: the registrant contact and the seller's acceptance of the
  -- name.com Registration Agreement (Reseller Agreement §2: keep a record).
  contact jsonb,
  agreement_accepted_at timestamptz,
  agreement_url text,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT domain_orders_kind_check CHECK (kind IN ('register', 'renew')),
  CONSTRAINT domain_orders_status_check CHECK (status IN (
    'charged', 'registering', 'unknown', 'registered', 'connecting', 'connected', 'connect_failed', 'failed', 'refunded'
  )),
  CONSTRAINT domain_orders_domain_lower CHECK (domain = lower(domain)),
  CONSTRAINT domain_orders_years_check CHECK (years BETWEEN 1 AND 10),
  CONSTRAINT domain_orders_price_check CHECK (price_piastres > 0),
  CONSTRAINT domain_orders_cost_check CHECK (cost_cents >= 0),
  CONSTRAINT domain_orders_total_paid_check CHECK (total_paid_cents IS NULL OR total_paid_cents >= 0),
  CONSTRAINT domain_orders_contact_object CHECK (contact IS NULL OR jsonb_typeof(contact) = 'object'),
  CONSTRAINT domain_orders_register_fields CHECK (
    kind <> 'register' OR (contact IS NOT NULL AND agreement_accepted_at IS NOT NULL)
  ),
  CONSTRAINT domain_orders_renew_fields CHECK (kind <> 'renew' OR (period_key IS NOT NULL AND registered_domain_id IS NOT NULL))
);

ALTER TABLE public.domain_orders ENABLE ROW LEVEL SECURITY;

-- One open registration per seller (a double click can't buy twice).
CREATE UNIQUE INDEX IF NOT EXISTS domain_orders_one_open_register
  ON public.domain_orders (seller_id)
  WHERE kind = 'register' AND status IN ('charged', 'registering', 'unknown', 'registered', 'connecting');

-- One open registration per name across all sellers.
CREATE UNIQUE INDEX IF NOT EXISTS domain_orders_one_open_domain
  ON public.domain_orders (domain)
  WHERE kind = 'register' AND status IN ('charged', 'registering', 'unknown', 'registered', 'connecting');

-- One renewal per domain and period.
CREATE UNIQUE INDEX IF NOT EXISTS domain_orders_one_renewal_per_period
  ON public.domain_orders (registered_domain_id, period_key)
  WHERE kind = 'renew' AND registered_domain_id IS NOT NULL;

-- The cron's queue.
CREATE INDEX IF NOT EXISTS domain_orders_open_idx
  ON public.domain_orders (next_attempt_at)
  WHERE status IN ('charged', 'registering', 'unknown', 'registered', 'connecting', 'connect_failed');

CREATE INDEX IF NOT EXISTS domain_orders_seller_created_idx ON public.domain_orders (seller_id, created_at DESC);

-- ── 3. namecom_webhook_events ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.namecom_webhook_events (
  event_id text PRIMARY KEY,
  event_name text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.namecom_webhook_events ENABLE ROW LEVEL SECURITY;

-- ── 4. Bell types (widened from the live definition, guarded) ───────────
DO $$
DECLARE
  def text;
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'domain_live', 'domain_failed_refunded', 'domain_verify_email', 'domain_renewal_due',
    'domain_renewed', 'domain_renewal_failed', 'domain_expired'
  ] LOOP
    SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint WHERE conname = 'seller_notifications_type_check';
    IF def IS NOT NULL AND def NOT LIKE '%''' || t || '''%' THEN
      EXECUTE 'ALTER TABLE public.seller_notifications DROP CONSTRAINT seller_notifications_type_check';
      EXECUTE 'ALTER TABLE public.seller_notifications ADD CONSTRAINT seller_notifications_type_check ' ||
        regexp_replace(def, '\]', ', ''' || t || '''::text]');
    END IF;
  END LOOP;

  FOREACH t IN ARRAY ARRAY['domain_order_stuck', 'registrar_credit_low', 'registrar_notice'] LOOP
    SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint WHERE conname = 'admin_notifications_type_check';
    IF def IS NOT NULL AND def NOT LIKE '%''' || t || '''%' THEN
      EXECUTE 'ALTER TABLE public.admin_notifications DROP CONSTRAINT admin_notifications_type_check';
      EXECUTE 'ALTER TABLE public.admin_notifications ADD CONSTRAINT admin_notifications_type_check ' ||
        regexp_replace(def, '\]', ', ''' || t || '''::text]');
    END IF;
  END LOOP;
END $$;
