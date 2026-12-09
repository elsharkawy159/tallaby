-- 0207_seller_account_deletions.sql: Settings › Delete account in the seller
-- dashboard (Google Play's in-app account deletion for the Android app).
--
-- The seller confirms with a 6-digit code sent to their login email. The
-- account is then soft-deleted at once (every store offline, sign-in blocked)
-- and its permanent deletion is due 30 days later. Nothing is purged here or
-- by the code that ships with this: the purge is a later, owner-approved step
-- (order, invoice and fee records are kept 5 years; deleting the auth user
-- cascades through the ledger, 0134).
--
--   1. seller_account_deletions: one row per request. No foreign key on
--      seller_id, so the audit row outlives the purge. One `pending` row per
--      seller (partial unique index; the dashboard inserts with ON CONFLICT,
--      so a double submit keeps one row). `stores_unpublished` lists the
--      stores this request took offline, so a cancel restores exactly those.
--   2. seller_account_deletion_codes: the confirmation codes. Only an HMAC of
--      the code is stored, with its expiry (10 minutes in code) and a wrong-try
--      counter (5 in code). Rows go with the seller (CASCADE).
--   3. admin bell type `account_deletion_requested` (type check widened from
--      its LIVE definition, like 0176), filled by an AFTER INSERT trigger on
--      seller_account_deletions. data = { sellerName, email, purgeAfter,
--      storeCount }; dedupe `account_deletion_requested:<request id>`. Errors
--      are warnings: the bell never blocks the request. Older admin code shows
--      an unknown type as a plain notification, so deploy order doesn't matter.
--
-- Server-only (RLS on, no policies). Additive and idempotent, no row changes.
-- The dashboard works without it: the page says deleting from the app isn't
-- available yet. NOT applied anywhere yet: staging, then production with owner
-- approval, before or right after deploying the code that ships with it.
--
-- Rollback:
--   DROP TRIGGER IF EXISTS seller_account_deletions_notify_admin ON public.seller_account_deletions;
--   DROP FUNCTION IF EXISTS public.notify_admin_account_deletion_requested();
--   DROP TABLE IF EXISTS public.seller_account_deletion_codes;
--   DROP TABLE IF EXISTS public.seller_account_deletions;
--   DELETE FROM public.admin_notifications WHERE type = 'account_deletion_requested';
--   then rebuild admin_notifications_type_check without the new type.

BEGIN;

CREATE TABLE IF NOT EXISTS public.seller_account_deletions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id          uuid NOT NULL,
  email              text NOT NULL,
  requested_at       timestamptz NOT NULL DEFAULT now(),
  purge_after        timestamptz NOT NULL,
  status             text NOT NULL DEFAULT 'pending',
  cancelled_at       timestamptz,
  purged_at          timestamptz,
  stores_unpublished uuid[] NOT NULL DEFAULT '{}',
  CONSTRAINT seller_account_deletions_status_check CHECK (status IN ('pending', 'cancelled', 'purged')),
  CONSTRAINT seller_account_deletions_email_length CHECK (char_length(email) BETWEEN 1 AND 320),
  CONSTRAINT seller_account_deletions_purge_after_check CHECK (purge_after > requested_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS seller_account_deletions_one_pending
  ON public.seller_account_deletions (seller_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS seller_account_deletions_purge_after_idx
  ON public.seller_account_deletions (purge_after)
  WHERE status = 'pending';

ALTER TABLE public.seller_account_deletions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.seller_account_deletion_codes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id  uuid NOT NULL,
  code_hash  text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts   smallint NOT NULL DEFAULT 0,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seller_account_deletion_codes_seller_id_fkey FOREIGN KEY (seller_id)
    REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT seller_account_deletion_codes_attempts_check CHECK (attempts BETWEEN 0 AND 100),
  CONSTRAINT seller_account_deletion_codes_hash_length CHECK (char_length(code_hash) BETWEEN 1 AND 200)
);

CREATE INDEX IF NOT EXISTS seller_account_deletion_codes_seller_idx
  ON public.seller_account_deletion_codes (seller_id, created_at DESC);

ALTER TABLE public.seller_account_deletion_codes ENABLE ROW LEVEL SECURITY;

-- ── Admin bell type, widened from the live definition ───────────────────
DO $$
DECLARE
  def text;
  next_def text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint
   WHERE conname = 'admin_notifications_type_check' AND conrelid = 'public.admin_notifications'::regclass;
  IF def IS NULL THEN
    RETURN;
  END IF;
  next_def := def;
  IF position('''account_deletion_requested''' IN next_def) = 0 THEN
    next_def := regexp_replace(next_def, '\]', ', ''account_deletion_requested''::text]');
  END IF;
  IF next_def <> def THEN
    EXECUTE 'ALTER TABLE public.admin_notifications DROP CONSTRAINT admin_notifications_type_check';
    EXECUTE 'ALTER TABLE public.admin_notifications ADD CONSTRAINT admin_notifications_type_check ' || next_def;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.notify_admin_account_deletion_requested()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF new.status <> 'pending' THEN
    RETURN NULL;
  END IF;
  BEGIN
    INSERT INTO public.admin_notifications (type, data, seller_id, dedupe_key)
    SELECT
      'account_deletion_requested',
      jsonb_build_object(
        'sellerName', coalesce(nullif(s.display_name, ''), s.business_name),
        'email', new.email,
        'purgeAfter', new.purge_after,
        'storeCount', cardinality(new.stores_unpublished)
      ),
      s.id,
      'account_deletion_requested:' || new.id::text
    FROM (SELECT 1) AS one
    LEFT JOIN public.sellers s ON s.id = new.seller_id
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'notify_admin_account_deletion_requested: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS seller_account_deletions_notify_admin ON public.seller_account_deletions;
CREATE TRIGGER seller_account_deletions_notify_admin
  AFTER INSERT ON public.seller_account_deletions
  FOR EACH ROW EXECUTE FUNCTION public.notify_admin_account_deletion_requested();

COMMIT;
