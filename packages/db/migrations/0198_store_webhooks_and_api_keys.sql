-- 0198: store webhooks and the public API's activity log source (ROADMAP.md
-- F-17a, F-17c; design: docs/superpowers/specs/2026-12-03-public-api-design.md).
--
-- 1. `agent_tool_calls.source` also accepts 'api' (a REST call made with an API
--    key). Like an MCP row, an API row always has its grant. API keys need no
--    table: a key is an `agent_tokens` row of kind 'pat' (0133) under its own
--    grant for one store.
-- 2. `store_webhooks`: up to 5 addresses per store (the limit is in code) that
--    Tallaby posts events to. The signing secret is stored encrypted
--    (INTEGRATIONS_ENCRYPTION_KEY); `include_customer` says whether orders are
--    sent with the customer's details. `disabled_at` = off: by the seller, after
--    3 days of only failures, or because the API key that made it was stopped
--    (`created_grant_id`; a trigger on agent_grants, whatever revokes the grant).
-- 3. `store_webhook_events`: the outbox and delivery state, one row per webhook
--    and event. Triggers write it in the order's or product's own transaction;
--    the worker in apps/backend builds the payload when it sends, so no
--    customer data is stored here. Kept 30 days (purged by the worker).
-- 4. Triggers on orders, order_items, shipments, user_addresses, products and
--    product_variants, and an index on orders.shipping_address_id (an edited
--    address finds its orders; deleting one did a full scan).
--
-- 5. `seller_image_imports`: how many photos, and how many bytes, a seller's API
--    keys and assistants made Tallaby download on a day (limits in code).
--
-- Rules of the triggers:
--   * They never block a write: every function catches its own errors and only
--     raises a warning.
--   * Nothing is written when the store has no active webhook for the event.
--   * One event per real change: the unique (webhook_id, dedupe_key) gives one
--     `order.created` per order, whatever its number of lines, and one
--     `*.updated` per transaction and object, whatever the number of columns,
--     lines or variants it touched. What happens in the transaction that
--     created an order or product is part of `*.created`.
--   * The outbox can't be filled. An `*.updated` is skipped while that webhook
--     still has a never-tried event of the same order or product: the payload is
--     built when it is sent, so it already says the new state. (That row is
--     locked until this transaction ends, so the worker can't send the old state
--     in between.) And a webhook has at most 2,000 waiting order events and 2,000
--     waiting product events; over that, new ones of that kind aren't queued,
--     and the receiver catches up with `updatedSince`.
--   * An order that waits for an online payment is invisible to the seller, so
--     `order.created` is written when it leaves `payment_processing`, and never
--     when it goes from there to `cancelled`.
--   * Moving a product to Trash is `product.deleted`; bringing it back is
--     `product.updated`; deleting it from Trash for good is no second event.
--   * `order.updated` covers what the API shows of an order: status, payment,
--     deposit, delivery, notes, address, coupon, amounts and the lines' quantity
--     and price, whoever edits them (seller, admin, customer). An address lives in
--     its own row, so editing it also stamps `orders.updated_at` of its open
--     orders: `updatedSince` must find what the event told. Orders that are over
--     are left alone.
--   * Test orders (`orders.is_test`) are sent too; the payload says `isTest`.
--
-- Additive and idempotent, no row changes. Server-only tables: RLS on, no
-- policies. The code works without it: webhooks answer "not available yet" and
-- API calls are logged with the source 'mcp'. Creating the triggers takes a
-- short lock on six busy tables: lock_timeout makes it give up, not queue.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- 1 ────────────────────────────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'agent_tool_calls_source_check'
      AND conrelid = 'public.agent_tool_calls'::regclass
      AND pg_get_constraintdef(oid) LIKE '%''api''%'
  ) THEN
    ALTER TABLE public.agent_tool_calls DROP CONSTRAINT IF EXISTS agent_tool_calls_source_check;
    ALTER TABLE public.agent_tool_calls
      ADD CONSTRAINT agent_tool_calls_source_check CHECK (source IN ('mcp', 'in_app', 'builder', 'api'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'agent_tool_calls_api_grant_check' AND conrelid = 'public.agent_tool_calls'::regclass
  ) THEN
    ALTER TABLE public.agent_tool_calls
      ADD CONSTRAINT agent_tool_calls_api_grant_check CHECK (source <> 'api' OR grant_id IS NOT NULL);
  END IF;
END $$;

-- 2 ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.store_webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  url text NOT NULL,
  events text[] NOT NULL,
  include_customer boolean NOT NULL DEFAULT false,
  secret_encrypted text NOT NULL,
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  -- The API key's grant, when a key made it.
  created_grant_id uuid REFERENCES public.agent_grants(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  disabled_at timestamptz,
  disabled_reason text,
  -- First failure since the last success; NULL while it works.
  failing_since timestamptz,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  -- HTTP status of the last attempt; NULL when no answer came.
  last_status integer,
  last_error text,
  CONSTRAINT store_webhooks_url_check CHECK (url LIKE 'https://%' AND char_length(url) <= 2000),
  CONSTRAINT store_webhooks_events_check CHECK (
    cardinality(events) BETWEEN 1 AND 5
    AND events <@ ARRAY['order.created', 'order.updated', 'product.created', 'product.updated', 'product.deleted']::text[]
  ),
  CONSTRAINT store_webhooks_disabled_reason_check CHECK (
    (disabled_at IS NULL AND disabled_reason IS NULL)
    OR (disabled_at IS NOT NULL AND disabled_reason IS NOT NULL AND disabled_reason IN ('seller', 'failures', 'key_stopped'))
  ),
  CONSTRAINT store_webhooks_last_error_length CHECK (last_error IS NULL OR char_length(last_error) <= 200)
);

CREATE INDEX IF NOT EXISTS store_webhooks_store_idx ON public.store_webhooks (store_id, created_at);
CREATE INDEX IF NOT EXISTS store_webhooks_seller_idx ON public.store_webhooks (seller_id);
CREATE INDEX IF NOT EXISTS store_webhooks_grant_idx ON public.store_webhooks (created_grant_id) WHERE created_grant_id IS NOT NULL;

ALTER TABLE public.store_webhooks ENABLE ROW LEVEL SECURITY;

-- 3 ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.store_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id uuid NOT NULL REFERENCES public.store_webhooks(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  type text NOT NULL,
  -- The order or product (no foreign key: the row outlives a deleted product).
  resource_id uuid,
  -- Only for `product.deleted`: what is left to say about it (id, sku).
  data jsonb,
  dedupe_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  attempts smallint NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  last_attempt_at timestamptz,
  delivered_at timestamptz,
  response_status integer,
  -- First 1 KB of the last answer.
  response_body text,
  error text,
  duration_ms integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_webhook_events_type_check CHECK (
    type IN ('order.created', 'order.updated', 'product.created', 'product.updated', 'product.deleted', 'webhook.test')
  ),
  CONSTRAINT store_webhook_events_status_check CHECK (
    status IN ('pending', 'sending', 'delivered', 'failed', 'skipped')
  ),
  CONSTRAINT store_webhook_events_attempts_check CHECK (attempts >= 0),
  CONSTRAINT store_webhook_events_text_length CHECK (
    char_length(dedupe_key) BETWEEN 1 AND 200
    AND (error IS NULL OR char_length(error) <= 200)
    AND (response_body IS NULL OR char_length(response_body) <= 1024)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS store_webhook_events_dedupe_key
  ON public.store_webhook_events (webhook_id, dedupe_key);
-- The worker's claim, per webhook: orders before products. Also counts the waiting ones of a kind.
CREATE INDEX IF NOT EXISTS store_webhook_events_due_idx
  ON public.store_webhook_events (webhook_id, (type LIKE 'product.%'), next_attempt_at) WHERE status = 'pending';
-- "Is an event of this order or product already waiting?"
CREATE INDEX IF NOT EXISTS store_webhook_events_waiting_idx
  ON public.store_webhook_events (webhook_id, resource_id);
CREATE INDEX IF NOT EXISTS store_webhook_events_sending_idx
  ON public.store_webhook_events (claimed_at) WHERE status = 'sending';
-- Recent deliveries of a webhook; the 30-day purge.
CREATE INDEX IF NOT EXISTS store_webhook_events_webhook_created_idx
  ON public.store_webhook_events (webhook_id, created_at DESC);
CREATE INDEX IF NOT EXISTS store_webhook_events_created_idx
  ON public.store_webhook_events (created_at);
-- Foreign keys that cascade.
CREATE INDEX IF NOT EXISTS store_webhook_events_store_idx ON public.store_webhook_events (store_id);
CREATE INDEX IF NOT EXISTS store_webhook_events_seller_idx ON public.store_webhook_events (seller_id);

ALTER TABLE public.store_webhook_events ENABLE ROW LEVEL SECURITY;

-- 4 ────────────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS orders_shipping_address_idx
  ON public.orders (shipping_address_id) WHERE shipping_address_id IS NOT NULL;

-- One outbox row per active webhook of the store that wants `p_type`.
CREATE OR REPLACE FUNCTION public.enqueue_store_webhook_event(
  p_store_id uuid, p_type text, p_resource_id uuid, p_data jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_webhook record;
BEGIN
  FOR v_webhook IN
    SELECT w.id, w.seller_id, w.store_id
    FROM public.store_webhooks w
    WHERE w.store_id = p_store_id AND w.disabled_at IS NULL AND p_type = ANY (w.events)
  LOOP
    IF p_type LIKE '%.updated' THEN
      -- A row the worker is taking now is skipped, not waited for: then this change gets its own event.
      PERFORM 1 FROM public.store_webhook_events e
      WHERE e.webhook_id = v_webhook.id AND e.resource_id = p_resource_id AND e.status = 'pending' AND e.attempts = 0
        AND e.type NOT LIKE '%.deleted'
        -- Back from Trash while its product.deleted is on the way: the last word must be this one.
        AND NOT EXISTS (
          SELECT 1 FROM public.store_webhook_events d
          WHERE d.webhook_id = e.webhook_id AND d.resource_id = e.resource_id
            AND d.type = 'product.deleted' AND d.created_at >= e.created_at
        )
      LIMIT 1
      FOR SHARE OF e SKIP LOCKED;
      CONTINUE WHEN FOUND;
    END IF;
    -- At most 2,000 waiting of each kind (WEBHOOK_MAX_WAITING in the code).
    PERFORM 1 FROM public.store_webhook_events e
    WHERE e.webhook_id = v_webhook.id AND e.status = 'pending' AND (e.type LIKE 'product.%') = (p_type LIKE 'product.%')
    OFFSET 1999 LIMIT 1;
    CONTINUE WHEN FOUND;

    INSERT INTO public.store_webhook_events (webhook_id, seller_id, store_id, type, resource_id, data, dedupe_key)
    VALUES (
      v_webhook.id, v_webhook.seller_id, v_webhook.store_id, p_type, p_resource_id, p_data,
      p_type || ':' || p_resource_id::text
        -- Created once, ever; the rest once per transaction.
        || CASE WHEN p_type LIKE '%.created' THEN '' ELSE ':' || pg_current_xact_id()::text END
    )
    ON CONFLICT (webhook_id, dedupe_key) DO NOTHING;
  END LOOP;
END;
$fn$;

REVOKE ALL ON FUNCTION public.enqueue_store_webhook_event(uuid, text, uuid, jsonb) FROM PUBLIC, anon, authenticated;

-- The store(s) of an order: its own, or the stores of its products for a
-- marketplace order that has none.
CREATE OR REPLACE FUNCTION public.enqueue_order_webhook_event(p_order_id uuid, p_store_id uuid, p_type text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_store_id uuid;
BEGIN
  IF p_store_id IS NOT NULL THEN
    PERFORM public.enqueue_store_webhook_event(p_store_id, p_type, p_order_id);
    RETURN;
  END IF;
  FOR v_store_id IN
    SELECT DISTINCT p.store_id
    FROM public.order_items oi
    JOIN public.products p ON p.id = oi.product_id
    WHERE oi.order_id = p_order_id AND p.store_id IS NOT NULL
  LOOP
    PERFORM public.enqueue_store_webhook_event(v_store_id, p_type, p_order_id);
  END LOOP;
END;
$fn$;

REVOKE ALL ON FUNCTION public.enqueue_order_webhook_event(uuid, uuid, text) FROM PUBLIC, anon, authenticated;

-- ── order.created ─────────────────────────────────────────────────────────
-- On the lines, not the order: the order's store may come from its products,
-- and the lines are inserted in the order's own transaction.
CREATE OR REPLACE FUNCTION public.order_items_webhook_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_store_id uuid;
BEGIN
  BEGIN
    SELECT o.store_id INTO v_store_id
    FROM public.orders o
    WHERE o.id = new.order_id
      AND o.status IS DISTINCT FROM 'payment_processing'
      -- A line added to an old order is not a new order.
      AND o.created_at > now() - interval '10 minutes';
    IF NOT FOUND THEN
      RETURN NULL;
    END IF;
    PERFORM public.enqueue_order_webhook_event(new.order_id, v_store_id, 'order.created');
  EXCEPTION WHEN others THEN
    RAISE WARNING 'order_items_webhook_event: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS order_items_webhook_event ON public.order_items;
CREATE TRIGGER order_items_webhook_event
  AFTER INSERT ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.order_items_webhook_event();

-- ── order.updated (the order's own row), and order.created after a payment ──
CREATE OR REPLACE FUNCTION public.orders_webhook_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    -- Still waiting for the online payment: the seller doesn't see it yet.
    IF new.status = 'payment_processing' THEN
      RETURN NULL;
    END IF;
    IF old.status = 'payment_processing' THEN
      IF new.status = 'cancelled' THEN
        RETURN NULL;
      END IF;
      PERFORM public.enqueue_order_webhook_event(new.id, new.store_id, 'order.created');
      RETURN NULL;
    END IF;
    -- Placed in this transaction: part of order.created.
    IF new.created_at = now() THEN
      RETURN NULL;
    END IF;
    PERFORM public.enqueue_order_webhook_event(new.id, new.store_id, 'order.updated');
  EXCEPTION WHEN others THEN
    RAISE WARNING 'orders_webhook_event: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS orders_webhook_event ON public.orders;
CREATE TRIGGER orders_webhook_event
  AFTER UPDATE OF status, payment_status, payment_method, deposit_status, deposit_amount, notes, shipping_address_id,
    coupon_code, subtotal, shipping_cost, discount_amount, payment_fee_amount, total_amount ON public.orders
  FOR EACH ROW
  WHEN (
    old.status IS DISTINCT FROM new.status
    OR old.payment_status IS DISTINCT FROM new.payment_status
    OR old.payment_method IS DISTINCT FROM new.payment_method
    OR old.deposit_status IS DISTINCT FROM new.deposit_status
    OR old.deposit_amount IS DISTINCT FROM new.deposit_amount
    OR old.notes IS DISTINCT FROM new.notes
    OR old.shipping_address_id IS DISTINCT FROM new.shipping_address_id
    OR old.coupon_code IS DISTINCT FROM new.coupon_code
    OR old.subtotal IS DISTINCT FROM new.subtotal
    OR old.shipping_cost IS DISTINCT FROM new.shipping_cost
    OR old.discount_amount IS DISTINCT FROM new.discount_amount
    OR old.payment_fee_amount IS DISTINCT FROM new.payment_fee_amount
    OR old.total_amount IS DISTINCT FROM new.total_amount
  )
  EXECUTE FUNCTION public.orders_webhook_event();

-- ── order.updated (a line's quantity or price) ────────────────────────────
CREATE OR REPLACE FUNCTION public.order_items_webhook_update_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_store_id uuid;
BEGIN
  BEGIN
    SELECT o.store_id INTO v_store_id
    FROM public.orders o
    WHERE o.id = new.order_id
      AND o.status IS DISTINCT FROM 'payment_processing'
      AND o.created_at IS DISTINCT FROM now();
    IF FOUND THEN
      PERFORM public.enqueue_order_webhook_event(new.order_id, v_store_id, 'order.updated');
    END IF;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'order_items_webhook_update_event: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS order_items_webhook_update_event ON public.order_items;
CREATE TRIGGER order_items_webhook_update_event
  AFTER UPDATE OF quantity, price, total ON public.order_items
  FOR EACH ROW
  WHEN (
    old.quantity IS DISTINCT FROM new.quantity
    OR old.price IS DISTINCT FROM new.price
    OR old.total IS DISTINCT FROM new.total
  )
  EXECUTE FUNCTION public.order_items_webhook_update_event();

-- ── order.updated (the delivery address) ──────────────────────────────────
CREATE OR REPLACE FUNCTION public.user_addresses_webhook_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_order record;
BEGIN
  BEGIN
    FOR v_order IN
      -- The address is saved before the order at checkout: nothing to find there.
      UPDATE public.orders o
      SET updated_at = now()
      WHERE o.shipping_address_id = new.id
        AND o.created_at IS DISTINCT FROM now()
        AND coalesce(o.status::text, 'pending')
          NOT IN ('payment_processing', 'delivered', 'cancelled', 'refund_requested', 'refunded', 'returned')
      RETURNING o.id, o.store_id
    LOOP
      PERFORM public.enqueue_order_webhook_event(v_order.id, v_order.store_id, 'order.updated');
    END LOOP;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'user_addresses_webhook_event: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS user_addresses_webhook_event ON public.user_addresses;
CREATE TRIGGER user_addresses_webhook_event
  AFTER UPDATE OF full_name, phone, address_line1, address_line2, city, state, country, delivery_instructions ON public.user_addresses
  FOR EACH ROW
  WHEN (
    old.full_name IS DISTINCT FROM new.full_name
    OR old.phone IS DISTINCT FROM new.phone
    OR old.address_line1 IS DISTINCT FROM new.address_line1
    OR old.address_line2 IS DISTINCT FROM new.address_line2
    OR old.city IS DISTINCT FROM new.city
    OR old.state IS DISTINCT FROM new.state
    OR old.country IS DISTINCT FROM new.country
    OR old.delivery_instructions IS DISTINCT FROM new.delivery_instructions
  )
  EXECUTE FUNCTION public.user_addresses_webhook_event();

-- ── order.updated (delivery) ──────────────────────────────────────────────
-- A failed attempt or a new tracking number changes the shipment only.
CREATE OR REPLACE FUNCTION public.shipments_webhook_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_store_id uuid;
BEGIN
  BEGIN
    IF tg_op = 'UPDATE'
       AND old.status IS NOT DISTINCT FROM new.status
       AND old.tracking_number IS NOT DISTINCT FROM new.tracking_number THEN
      RETURN NULL;
    END IF;
    SELECT o.store_id INTO v_store_id
    FROM public.orders o
    WHERE o.id = new.order_id
      AND o.status IS DISTINCT FROM 'payment_processing'
      AND o.created_at IS DISTINCT FROM now();
    IF NOT FOUND THEN
      RETURN NULL;
    END IF;
    PERFORM public.enqueue_order_webhook_event(new.order_id, v_store_id, 'order.updated');
  EXCEPTION WHEN others THEN
    RAISE WARNING 'shipments_webhook_event: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS shipments_webhook_event ON public.shipments;
CREATE TRIGGER shipments_webhook_event
  AFTER INSERT OR UPDATE OF status, tracking_number ON public.shipments
  FOR EACH ROW EXECUTE FUNCTION public.shipments_webhook_event();

-- ── product.created / product.updated / product.deleted ───────────────────
CREATE OR REPLACE FUNCTION public.products_webhook_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    IF tg_op = 'INSERT' THEN
      IF new.deleted_at IS NULL THEN
        PERFORM public.enqueue_store_webhook_event(new.store_id, 'product.created', new.id);
      END IF;
    ELSIF tg_op = 'DELETE' THEN
      IF old.deleted_at IS NULL THEN
        PERFORM public.enqueue_store_webhook_event(
          old.store_id, 'product.deleted', old.id, jsonb_build_object('id', old.id, 'sku', old.sku));
      END IF;
    ELSIF old.deleted_at IS NULL AND new.deleted_at IS NOT NULL THEN
      PERFORM public.enqueue_store_webhook_event(
        new.store_id, 'product.deleted', new.id, jsonb_build_object('id', new.id, 'sku', new.sku));
    ELSIF new.deleted_at IS NULL AND new.created_at IS DISTINCT FROM now() THEN
      PERFORM public.enqueue_store_webhook_event(new.store_id, 'product.updated', new.id);
    END IF;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'products_webhook_event: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS products_webhook_event_write ON public.products;
CREATE TRIGGER products_webhook_event_write
  AFTER INSERT OR DELETE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.products_webhook_event();

-- Every save stamps updated_at (a change of only the texts too); ratings and
-- question counts don't, and are not product changes.
DROP TRIGGER IF EXISTS products_webhook_event_update ON public.products;
CREATE TRIGGER products_webhook_event_update
  AFTER UPDATE ON public.products
  FOR EACH ROW
  WHEN (
    old.updated_at IS DISTINCT FROM new.updated_at
    OR old.deleted_at IS DISTINCT FROM new.deleted_at
    OR old.status IS DISTINCT FROM new.status
    OR old.price IS DISTINCT FROM new.price
    OR old.quantity IS DISTINCT FROM new.quantity
    OR old.track_stock IS DISTINCT FROM new.track_stock
    OR old.sku IS DISTINCT FROM new.sku
    OR old.images IS DISTINCT FROM new.images
  )
  EXECUTE FUNCTION public.products_webhook_event();

-- An order or a stock edit of a product with variants touches only the variant.
CREATE OR REPLACE FUNCTION public.product_variants_webhook_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_store_id uuid;
BEGIN
  BEGIN
    SELECT p.store_id INTO v_store_id
    FROM public.products p
    WHERE p.id = new.product_id AND p.deleted_at IS NULL AND p.created_at IS DISTINCT FROM now();
    IF FOUND THEN
      PERFORM public.enqueue_store_webhook_event(v_store_id, 'product.updated', new.product_id);
    END IF;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'product_variants_webhook_event: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS product_variants_webhook_event ON public.product_variants;
CREATE TRIGGER product_variants_webhook_event
  AFTER UPDATE OF stock, price, sku ON public.product_variants
  FOR EACH ROW
  WHEN (
    old.stock IS DISTINCT FROM new.stock
    OR old.price IS DISTINCT FROM new.price
    OR old.sku IS DISTINCT FROM new.sku
  )
  EXECUTE FUNCTION public.product_variants_webhook_event();

-- ── A stopped key turns its webhooks off ──────────────────────────────────
-- Not caught: a key must not look stopped while its webhooks still send.
CREATE OR REPLACE FUNCTION public.agent_grants_stop_webhooks()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  WITH off AS (
    UPDATE public.store_webhooks w
    SET disabled_at = new.revoked_at, disabled_reason = 'key_stopped', updated_at = now()
    WHERE w.created_grant_id = new.id AND w.disabled_at IS NULL
    RETURNING w.id
  )
  UPDATE public.store_webhook_events e
  SET status = 'skipped', error = 'webhook_off'
  FROM off
  WHERE e.webhook_id = off.id AND e.status = 'pending';
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS agent_grants_stop_webhooks ON public.agent_grants;
CREATE TRIGGER agent_grants_stop_webhooks
  AFTER UPDATE OF revoked_at ON public.agent_grants
  FOR EACH ROW
  WHEN (old.revoked_at IS NULL AND new.revoked_at IS NOT NULL)
  EXECUTE FUNCTION public.agent_grants_stop_webhooks();

-- 5 ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.seller_image_imports (
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  day date NOT NULL,
  images integer NOT NULL DEFAULT 0,
  bytes bigint NOT NULL DEFAULT 0,
  CONSTRAINT seller_image_imports_pkey PRIMARY KEY (seller_id, day),
  CONSTRAINT seller_image_imports_counts_check CHECK (images >= 0 AND bytes >= 0)
);

CREATE INDEX IF NOT EXISTS seller_image_imports_day_idx ON public.seller_image_imports (day);

ALTER TABLE public.seller_image_imports ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Rollback:
--   DROP TABLE seller_image_imports;
--   DROP TRIGGER agent_grants_stop_webhooks ON agent_grants;
--   DROP FUNCTION agent_grants_stop_webhooks();
--   DROP TRIGGER product_variants_webhook_event ON product_variants;
--   DROP TRIGGER products_webhook_event_update ON products;
--   DROP TRIGGER products_webhook_event_write ON products;
--   DROP TRIGGER shipments_webhook_event ON shipments;
--   DROP TRIGGER user_addresses_webhook_event ON user_addresses;
--   DROP TRIGGER order_items_webhook_update_event ON order_items;
--   DROP TRIGGER orders_webhook_event ON orders;
--   DROP TRIGGER order_items_webhook_event ON order_items;
--   DROP FUNCTION product_variants_webhook_event(), products_webhook_event(), shipments_webhook_event(),
--     user_addresses_webhook_event(), order_items_webhook_update_event(),
--     orders_webhook_event(), order_items_webhook_event(),
--     enqueue_order_webhook_event(uuid, uuid, text), enqueue_store_webhook_event(uuid, text, uuid, jsonb);
--   DROP INDEX orders_shipping_address_idx;
--   DROP TABLE store_webhook_events, store_webhooks;
--   DELETE FROM agent_tool_calls WHERE source = 'api';
--   ALTER TABLE agent_tool_calls DROP CONSTRAINT agent_tool_calls_api_grant_check;
--   re-create agent_tool_calls_source_check as in 0158.
