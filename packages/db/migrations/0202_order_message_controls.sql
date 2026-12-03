-- 0202_order_message_controls.sql: who gets order messages (ROADMAP.md F-127).
--
-- The order confirmation goes out by default, by email and on WhatsApp, until
-- the seller removes the app or stops messages to one customer. The paid
-- "order status messages" pack of each app is a `store_app_installs` row
-- (0139) and needs nothing here.
--
--   1. store_order_email_settings: the email app per store. No row = installed
--      with the confirmation on. (WhatsApp has its own store_whatsapp_settings,
--      0180.)
--   2. store_message_mutes: customers of a store who get no order messages.
--      customer_key is the Customers page key of store_customer_notes (0121):
--      'p:<phone>' or 'u:<user uuid>'.
--
-- Server-only (RLS on, no policies). Additive and idempotent, no row changes.
-- The code works without it: every store keeps the defaults and nobody is muted.

BEGIN;

CREATE TABLE IF NOT EXISTS public.store_order_email_settings (
  store_id     uuid PRIMARY KEY,
  seller_id    uuid NOT NULL,
  enabled      boolean NOT NULL DEFAULT true,
  confirmation boolean NOT NULL DEFAULT true,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_order_email_settings_store_id_fkey FOREIGN KEY (store_id)
    REFERENCES public.stores(id) ON DELETE CASCADE,
  CONSTRAINT store_order_email_settings_seller_id_fkey FOREIGN KEY (seller_id)
    REFERENCES public.sellers(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS store_order_email_settings_seller_idx
  ON public.store_order_email_settings (seller_id);

ALTER TABLE public.store_order_email_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.store_message_mutes (
  store_id     uuid NOT NULL,
  customer_key text NOT NULL,
  created_by   uuid,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_message_mutes_pkey PRIMARY KEY (store_id, customer_key),
  CONSTRAINT store_message_mutes_store_id_fkey FOREIGN KEY (store_id)
    REFERENCES public.stores(id) ON DELETE CASCADE,
  CONSTRAINT store_message_mutes_created_by_fkey FOREIGN KEY (created_by)
    REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT store_message_mutes_key_format CHECK (
    customer_key ~ '^p:[0-9]{6,20}$'
    OR customer_key ~ '^u:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  )
);

ALTER TABLE public.store_message_mutes ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Rollback:
--   DROP TABLE IF EXISTS public.store_message_mutes;
--   DROP TABLE IF EXISTS public.store_order_email_settings;
