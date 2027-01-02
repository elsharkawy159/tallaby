-- 0267_admin_activity.sql: everything that happens, in the admin's notifications (ROADMAP.md F-215).
--
--   1. admin_notifications takes three more types:
--        order_created    every real order, one row per order (`data` = { orderId, orderNumber,
--                         amount, currency, storeName, sellerName }). Not a test order, not an
--                         unpaid online payment, not a cancelled one, and not the order that
--                         already has a `first_order_received` row.
--        partner_joined   somebody joined Tallaby Partners (`data` = { partnerId }).
--        product_sign_in  somebody signed in to one of our products (`data` = { product, userId }).
--                         Written by the apps (recordProductSignIn), once a Cairo day per person
--                         and product. No name or email is stored: the admin reads them from
--                         `users` when it shows the row.
--   2. An index for the page's filters (type, newest first).
--   3. admin_push_subscriptions.muted_topics: what this device is not alerted about. Shoppers'
--      sign-ins are muted until an admin turns them on.
--
-- Same rules as 0098 and 0116: AFTER triggers, a `dedupe_key` per event, and every event
-- function swallows its own errors, so a notification can never block an order or a sign-up.
--
-- Must be applied BEFORE the deploy of its code. The code live before it works with it.
-- Idempotent. Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0267_admin_activity.sql
-- If a table stays busy for 5 s it stops, changing nothing: run it again.
--
-- Rollback (the column only while no app runs the code that selects it):
--   DROP TRIGGER order_items_notify_admin_order_created ON public.order_items;
--   DROP TRIGGER orders_notify_admin_order_created_paid ON public.orders;
--   DROP TRIGGER partners_notify_admin_joined ON public.partners;
--   DROP FUNCTION public.notify_admin_order_created_items(), public.notify_admin_order_created_paid(),
--     public.notify_admin_order_created(uuid), public.notify_admin_partner_joined();
--   DROP INDEX public.admin_notifications_type_created_idx;
--   ALTER TABLE public.admin_push_subscriptions DROP COLUMN muted_topics;
--   The three types can stay in the check: nothing writes them any more.

SET LOCAL lock_timeout = '5s';

-- ── 1. Types ─────────────────────────────────────────────────────────────
-- From the live definition, so no type another migration added is lost.
DO $$
DECLARE
  v_def text;
  v_new text;
  v_type text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO v_def FROM pg_constraint
   WHERE conname = 'admin_notifications_type_check' AND conrelid = 'public.admin_notifications'::regclass;
  IF v_def IS NULL THEN
    RAISE EXCEPTION '0267: admin_notifications_type_check not found';
  END IF;
  v_new := v_def;
  FOREACH v_type IN ARRAY ARRAY['order_created', 'partner_joined', 'product_sign_in'] LOOP
    IF v_new NOT LIKE '%''' || v_type || '''%' THEN
      v_new := regexp_replace(v_new, '\]', ', ''' || v_type || '''::text]');
    END IF;
  END LOOP;
  IF v_new <> v_def THEN
    EXECUTE 'ALTER TABLE public.admin_notifications DROP CONSTRAINT admin_notifications_type_check';
    EXECUTE 'ALTER TABLE public.admin_notifications ADD CONSTRAINT admin_notifications_type_check ' || v_new;
  END IF;
END $$;

-- ── 2. Index ─────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS admin_notifications_type_created_idx
  ON public.admin_notifications (type, created_at DESC);

-- ── 3. What a device is alerted about ────────────────────────────────────
ALTER TABLE public.admin_push_subscriptions
  ADD COLUMN IF NOT EXISTS muted_topics text[] NOT NULL DEFAULT '{shoppers}'::text[];

-- ── 4. Every order ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.notify_admin_order_created(p_order_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  INSERT INTO public.admin_notifications (type, data, seller_id, store_id, dedupe_key)
  SELECT
    'order_created',
    jsonb_build_object(
      'orderId', o.id,
      'orderNumber', o.order_number,
      'amount', o.total_amount::text,
      'currency', o.currency,
      'storeName', st.name,
      'sellerName', coalesce(nullif(s.display_name, ''), s.business_name)
    ),
    s.id,
    o.store_id,
    'order_created:' || o.id::text
  FROM public.orders o
  LEFT JOIN public.stores st ON st.id = o.store_id
  -- A marketplace order has no store: the seller of its first line.
  LEFT JOIN public.sellers s ON s.id = coalesce(
    st.seller_id,
    (SELECT oi.seller_id FROM public.order_items oi WHERE oi.order_id = o.id ORDER BY oi.id LIMIT 1)
  )
  WHERE o.id = p_order_id
    AND o.status IS DISTINCT FROM 'payment_processing'
    AND o.status IS DISTINCT FROM 'cancelled'
    AND o.is_test IS NOT TRUE
    AND NOT EXISTS (
      SELECT 1 FROM public.admin_notifications f
      WHERE f.dedupe_key = 'first_order_received:' || s.id::text
        AND f.data->>'orderId' = o.id::text
    )
  ON CONFLICT (dedupe_key) DO NOTHING;
$fn$;

-- Once per statement, after 0116's row trigger wrote the seller's first order. An order older
-- than a day is an import, not news.
CREATE OR REPLACE FUNCTION public.notify_admin_order_created_items()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    PERFORM public.notify_admin_order_created(o.id)
    FROM public.orders o
    WHERE o.id IN (SELECT ni.order_id FROM new_items ni)
      AND o.created_at > now() - interval '1 day';
  EXCEPTION WHEN others THEN
    RAISE WARNING 'notify_admin_order_created_items: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS order_items_notify_admin_order_created ON public.order_items;
CREATE TRIGGER order_items_notify_admin_order_created
  AFTER INSERT ON public.order_items
  REFERENCING NEW TABLE AS new_items
  FOR EACH STATEMENT EXECUTE FUNCTION public.notify_admin_order_created_items();

-- An online payment succeeded. Fires after orders_notify_admin_first_order_paid (by name).
CREATE OR REPLACE FUNCTION public.notify_admin_order_created_paid()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    PERFORM public.notify_admin_order_created(new.id);
  EXCEPTION WHEN others THEN
    RAISE WARNING 'notify_admin_order_created_paid: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS orders_notify_admin_order_created_paid ON public.orders;
CREATE TRIGGER orders_notify_admin_order_created_paid
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  WHEN (
    old.status = 'payment_processing'
    AND new.status IS DISTINCT FROM 'payment_processing'
    AND new.status IS DISTINCT FROM 'cancelled'
  )
  EXECUTE FUNCTION public.notify_admin_order_created_paid();

-- ── 5. New partners ──────────────────────────────────────────────────────
-- A seller has a `partners` row before joining: they joined when they accept the terms.
CREATE OR REPLACE FUNCTION public.notify_admin_partner_joined()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF new.terms_accepted_at IS NULL OR (TG_OP = 'UPDATE' AND old.terms_accepted_at IS NOT NULL) THEN
    RETURN NULL;
  END IF;
  BEGIN
    INSERT INTO public.admin_notifications (type, data, dedupe_key)
    VALUES ('partner_joined', jsonb_build_object('partnerId', new.id), 'partner_joined:' || new.id::text)
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'notify_admin_partner_joined: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS partners_notify_admin_joined ON public.partners;
CREATE TRIGGER partners_notify_admin_joined
  AFTER INSERT OR UPDATE OF terms_accepted_at ON public.partners
  FOR EACH ROW EXECUTE FUNCTION public.notify_admin_partner_joined();

REVOKE ALL ON FUNCTION public.notify_admin_order_created(uuid), public.notify_admin_order_created_items(),
  public.notify_admin_order_created_paid(), public.notify_admin_partner_joined()
  FROM PUBLIC, anon, authenticated;
