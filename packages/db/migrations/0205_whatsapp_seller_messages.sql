-- 0205_whatsapp_seller_messages.sql: WhatsApp messages to SELLERS
-- (ROADMAP.md F-138, docs/whatsapp.md "Seller messages").
--
-- The first seller event, `seller_store_offline`: one message, once ever per
-- seller, when their stores are offline because the trial ended without a
-- top-up. Its rows name the seller but no store and no order.
--  1. whatsapp_messages_event_check: widened with 'seller_store_offline',
--     rebuilt from its LIVE definition (every value already allowed stays).
--  2. whatsapp_messages_order_event_check: an order event still needs its
--     seller, store and order; the seller event needs its seller and no order.
--  3. A partial index on created_at for that event (the daily cap count).
--
-- NOT applied anywhere. Additive and idempotent, no row changes. Apply on
-- staging, then production with owner approval, before or right after
-- deploying the code that ships with it; the code reports `migration_missing`
-- and queues nothing without it. Needs 0180 (raises if it is missing).
--
-- Rollback (only while no seller row exists): restore 0180's two checks and
-- drop whatsapp_messages_seller_offline_created_idx.

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.whatsapp_messages') IS NULL THEN
    RAISE EXCEPTION '0205 needs 0180 first';
  END IF;
END $$;

-- ── 1. The event list, from its live definition ──────────────────────────
DO $$
DECLARE
  def text;
  vals text[];
BEGIN
  SELECT pg_get_constraintdef(oid) INTO def
    FROM pg_constraint
   WHERE conrelid = 'public.whatsapp_messages'::regclass AND conname = 'whatsapp_messages_event_check';

  IF def IS NOT NULL AND def LIKE '%''seller_store_offline''%' THEN
    RETURN;
  END IF;

  -- Every quoted value of the live check (or 0180's list when there is none), plus the new one.
  SELECT array_agg(DISTINCT v ORDER BY v) INTO vals
    FROM (
      SELECT m[1] AS v FROM regexp_matches(coalesce(def, ''), '''([a-z_]+)''', 'g') AS m
      UNION
      SELECT unnest(ARRAY['order_placed', 'order_confirmed', 'order_shipped', 'order_out_for_delivery',
                          'order_delivered', 'order_cancelled', 'reply', 'seller_store_offline'])
    ) x;

  IF def IS NOT NULL THEN
    ALTER TABLE public.whatsapp_messages DROP CONSTRAINT whatsapp_messages_event_check;
  END IF;
  EXECUTE format(
    'ALTER TABLE public.whatsapp_messages ADD CONSTRAINT whatsapp_messages_event_check CHECK (event IN (%s))',
    (SELECT string_agg(quote_literal(v), ', ' ORDER BY v) FROM unnest(vals) AS v)
  );
END $$;

-- ── 2. Who a row must name ───────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.whatsapp_messages'::regclass AND conname = 'whatsapp_messages_order_event_check'
       AND pg_get_constraintdef(oid) LIKE '%seller_store_offline%'
  ) THEN
    ALTER TABLE public.whatsapp_messages DROP CONSTRAINT IF EXISTS whatsapp_messages_order_event_check;
    ALTER TABLE public.whatsapp_messages ADD CONSTRAINT whatsapp_messages_order_event_check CHECK (
      event = 'reply'
      OR (event = 'seller_store_offline' AND seller_id IS NOT NULL AND order_id IS NULL)
      OR (seller_id IS NOT NULL AND store_id IS NOT NULL AND order_id IS NOT NULL)
    );
  END IF;
END $$;

-- ── 3. The daily cap count ───────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS whatsapp_messages_seller_offline_created_idx
  ON public.whatsapp_messages (created_at)
  WHERE event = 'seller_store_offline';

COMMIT;
