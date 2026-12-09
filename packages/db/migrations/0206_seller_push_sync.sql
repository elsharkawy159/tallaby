-- 0206_seller_push_sync.sql: every seller bell row is also a Web Push, at once
-- (ROADMAP.md F-06; apps/dashboard/lib/push/push-alerts.server.ts).
--
--  1. seller_push_subscriptions: `device_label` ("Android · Chrome", from the
--     user agent, at most 80 characters) and `last_seen_at` (the last time
--     the device saved its subscription). Both nullable; old rows keep NULL
--     labels.
--  2. An AFTER INSERT ... FOR EACH STATEMENT trigger on seller_notifications
--     that asks the dashboard dispatcher (/api/cron/seller-push) to run, via
--     pg_net. One request per insert statement that added rows, sent after
--     commit (pg_net queues it), so the dispatcher sees the new rows. The
--     dispatcher claims rows itself (pushed_at, FOR UPDATE SKIP LOCKED), so a
--     duplicate or a lost request never double-sends or loses a push; the
--     every-minute cron is the safety net.
--
-- The trigger reads its URL and bearer secret from Supabase Vault at run
-- time. Without both secrets, without pg_net or Vault, or on any error, it
-- does nothing: it never blocks or fails a notification insert.
--
-- One-time setup per environment (values are NOT in this file; the secret is
-- the dashboard's SELLER_PUSH_DISPATCH_SECRET env, 32+ characters, which the
-- dispatcher accepts next to CRON_SECRET):
--
--   select vault.create_secret('https://dashboard.tallaby.com/api/cron/seller-push', 'seller_push_dispatch_url');
--   select vault.create_secret('<SELLER_PUSH_DISPATCH_SECRET>', 'seller_push_dispatch_secret');
--
-- NOT applied anywhere. Additive and idempotent, no row changes. Apply on
-- staging, then production with owner approval, BEFORE deploying the code
-- that ships with it: that code writes device_label and last_seen_at when a
-- device subscribes, which fails without the columns. Older code ignores
-- them, and the trigger only calls the existing dispatcher route.
--
-- Rollback: DROP TRIGGER seller_notifications_push_dispatch ON
-- public.seller_notifications; DROP FUNCTION
-- public.seller_notifications_push_dispatch(); the two columns can stay.

BEGIN;

-- ── 1. Device columns ────────────────────────────────────────────────────
ALTER TABLE public.seller_push_subscriptions ADD COLUMN IF NOT EXISTS device_label text;
ALTER TABLE public.seller_push_subscriptions ADD COLUMN IF NOT EXISTS last_seen_at timestamptz DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.seller_push_subscriptions'::regclass
       AND conname = 'seller_push_subscriptions_device_label_length'
  ) THEN
    ALTER TABLE public.seller_push_subscriptions
      ADD CONSTRAINT seller_push_subscriptions_device_label_length
      CHECK (device_label IS NULL OR char_length(device_label) <= 80);
  END IF;
END $$;

-- ── 2. Dispatch on insert ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.seller_notifications_push_dispatch()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_url text;
  v_secret text;
BEGIN
  -- An INSERT ... ON CONFLICT DO NOTHING that added no row (dedupe_key) asks for nothing.
  IF NOT EXISTS (SELECT 1 FROM new_rows) THEN
    RETURN NULL;
  END IF;

  IF to_regnamespace('net') IS NULL OR to_regclass('vault.decrypted_secrets') IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT decrypted_secret INTO v_url
    FROM vault.decrypted_secrets WHERE name = 'seller_push_dispatch_url' LIMIT 1;
  SELECT decrypted_secret INTO v_secret
    FROM vault.decrypted_secrets WHERE name = 'seller_push_dispatch_secret' LIMIT 1;

  -- The bearer secret never goes over plain HTTP.
  IF v_url IS NULL OR v_secret IS NULL OR v_secret = '' OR v_url !~ '^https://' THEN
    RETURN NULL;
  END IF;

  -- Fire-and-forget: pg_net queues the request and sends it after commit.
  PERFORM net.http_post(
    url := v_url,
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    timeout_milliseconds := 5000
  );
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- A push is a convenience: it must never roll back a bell row.
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.seller_notifications_push_dispatch() FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.seller_notifications_push_dispatch() FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION public.seller_notifications_push_dispatch() FROM authenticated;
  END IF;
END $$;

DROP TRIGGER IF EXISTS seller_notifications_push_dispatch ON public.seller_notifications;
CREATE TRIGGER seller_notifications_push_dispatch
  AFTER INSERT ON public.seller_notifications
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.seller_notifications_push_dispatch();

COMMIT;
