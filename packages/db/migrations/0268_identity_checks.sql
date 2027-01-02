-- 0268_identity_checks.sql: ID checks with photos, one for every product (ROADMAP.md F-217,
-- docs/plans/identity-checks.md).
--
--   1. Private bucket `identity-documents`: 10 MB, JPEG/PNG/WebP, NO storage policies. Only the
--      service role signs uploads and links. Path: <userId>/<checkId>/<front|back>.<ext>.
--   2. Table `identity_checks` (RLS on, no policies): one row per submission.
--   3. Copies `partner_identities` (0242) and `tallaby_pay_kyc` (0175) into it (`legacy`), and keeps
--      copying what the code live before the deploy writes there. Both tables stay as they are.
--   4. Forgets a person's checks when the last account that uses them closes.
--   5. Admin bell: a check with photos rings as `partner_identity_submitted`,
--      `tallaby_pay_kyc_submitted` or the new `talent_identity_submitted`. Never the legal name.
--
-- Only adds. Run it BEFORE deploying its code; the code live before it works with it.
-- Idempotent: a second run never changes a row somebody decided on. Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0268_identity_checks.sql
-- If a table stays busy for 5 s it stops, changing nothing: run it again.
--
-- Rollback: deploy the old code first. It reads the old tables, so a check approved only with photos
-- must be done again. First carry over what was decided here about the copied rows:
--   UPDATE public.partner_identities o SET status = c.status, reviewed_at = c.reviewed_at, reviewed_by = c.reviewed_by,
--     rejection_reason = c.rejection_reason FROM public.identity_checks c
--     WHERE c.legacy = 'partner' AND c.user_id = o.partner_id AND c.status <> o.status;
--   UPDATE public.tallaby_pay_kyc o SET status = c.status, verified_at = CASE c.status WHEN 'verified' THEN c.reviewed_at END,
--     verified_by = CASE c.status WHEN 'verified' THEN c.reviewed_by END, rejection_reason = c.rejection_reason, updated_at = now()
--     FROM public.identity_checks c WHERE c.legacy = 'seller' AND c.user_id = o.seller_id AND c.status <> o.status;
-- Then empty the bucket, and:
--   DROP TRIGGER partner_identities_copy_check ON public.partner_identities;
--   DROP TRIGGER tallaby_pay_kyc_copy_check ON public.tallaby_pay_kyc;
--   DROP TRIGGER partners_forget_identity ON public.partners;
--   DROP TRIGGER sellers_forget_identity ON public.sellers;
--   DROP TRIGGER freelancers_forget_identity ON public.freelancers;
--   DROP TRIGGER freelancers_forget_identity_deleted ON public.freelancers;
--   DROP TABLE public.identity_checks;
--   DROP FUNCTION public.copy_partner_identity(), public.copy_tallaby_pay_kyc(), public.forget_identity_of_account(),
--     public.forget_identity_checks(uuid), public.notify_admin_identity_check();

SET LOCAL lock_timeout = '5s';

-- ── 1. Bucket ────────────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('identity-documents', 'identity-documents', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- ── 2. Table ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.identity_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  -- Where it was sent: that product tells the person the answer.
  source text NOT NULL,
  id_type text NOT NULL,
  legal_name text NOT NULL,
  -- Typed by the admin from the photo. A copied row has the number the person typed.
  id_number text,
  front_path text,
  back_path text,
  status text NOT NULL DEFAULT 'submitted',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid,
  rejection_reason text,
  -- partner | seller: copied from the old table, without photos.
  legacy text,
  CONSTRAINT identity_checks_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE,
  CONSTRAINT identity_checks_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT identity_checks_source_check CHECK (source IN ('partners', 'tallaby_pay', 'talent')),
  CONSTRAINT identity_checks_id_type_check CHECK (id_type IN ('national_id', 'passport', 'commercial_register')),
  CONSTRAINT identity_checks_business_check CHECK (id_type <> 'commercial_register' OR source = 'tallaby_pay'),
  CONSTRAINT identity_checks_legal_name_check CHECK (char_length(btrim(legal_name)) BETWEEN 2 AND 200),
  CONSTRAINT identity_checks_id_number_check CHECK (
    CASE id_type
      WHEN 'national_id' THEN id_number ~ '^[0-9]{14}$'
      WHEN 'passport' THEN id_number ~ '^[A-Z0-9]{6,20}$'
      ELSE char_length(btrim(id_number)) BETWEEN 1 AND 40
    END
  ),
  CONSTRAINT identity_checks_paths_check CHECK (char_length(front_path) <= 200 AND char_length(back_path) <= 200),
  CONSTRAINT identity_checks_photos_check CHECK (
    legacy IS NOT NULL OR status = 'rejected'
    OR (front_path IS NOT NULL AND (id_type <> 'national_id' OR back_path IS NOT NULL))
  ),
  CONSTRAINT identity_checks_status_check CHECK (status IN ('submitted', 'verified', 'rejected')),
  CONSTRAINT identity_checks_verified_check CHECK (status <> 'verified' OR id_number IS NOT NULL),
  CONSTRAINT identity_checks_rejected_check CHECK (status <> 'rejected' OR rejection_reason IS NOT NULL),
  CONSTRAINT identity_checks_legacy_check CHECK (legacy IN ('partner', 'seller'))
);

CREATE INDEX IF NOT EXISTS identity_checks_user_idx ON public.identity_checks (user_id);
CREATE INDEX IF NOT EXISTS identity_checks_submitted_idx ON public.identity_checks (submitted_at) WHERE status = 'submitted';
CREATE INDEX IF NOT EXISTS identity_checks_reviewed_idx ON public.identity_checks (reviewed_at DESC) WHERE status <> 'submitted';
CREATE INDEX IF NOT EXISTS identity_checks_number_idx ON public.identity_checks (id_number) WHERE id_number IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS identity_checks_legacy_key ON public.identity_checks (user_id, legacy) WHERE legacy IS NOT NULL;
-- One waiting at a time: a personal document and a business one.
CREATE UNIQUE INDEX IF NOT EXISTS identity_checks_waiting_key
  ON public.identity_checks (user_id, (id_type = 'commercial_register')) WHERE status = 'submitted' AND legacy IS NULL;

ALTER TABLE public.identity_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.identity_checks FROM anon, authenticated;

-- ── 3. The old tables ────────────────────────────────────────────────────
-- A refusal there may have no reason (0242 doesn't ask for one).
CREATE OR REPLACE FUNCTION public.copy_partner_identity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.identity_checks
    (user_id, source, id_type, legal_name, id_number, status, submitted_at, reviewed_at, reviewed_by, rejection_reason, legacy)
  SELECT u.id, 'partners', new.id_type, new.legal_name, new.id_number, new.status, new.submitted_at, new.reviewed_at, new.reviewed_by,
         CASE new.status WHEN 'rejected' THEN coalesce(new.rejection_reason, '-') END, 'partner'
    FROM public.users u WHERE u.id = new.partner_id
  ON CONFLICT (user_id, legacy) WHERE legacy IS NOT NULL DO UPDATE
    SET id_type = excluded.id_type, legal_name = excluded.legal_name, id_number = excluded.id_number, status = excluded.status,
        submitted_at = excluded.submitted_at, reviewed_at = excluded.reviewed_at, reviewed_by = excluded.reviewed_by,
        rejection_reason = excluded.rejection_reason;
  RETURN NULL;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.copy_tallaby_pay_kyc()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.identity_checks
    (user_id, source, id_type, legal_name, id_number, status, submitted_at, reviewed_at, reviewed_by, rejection_reason, legacy)
  SELECT u.id, 'tallaby_pay', new.id_type, new.legal_name, new.id_number, new.status, new.submitted_at,
         CASE new.status WHEN 'verified' THEN new.verified_at WHEN 'rejected' THEN new.updated_at END,
         new.verified_by, CASE new.status WHEN 'rejected' THEN new.rejection_reason END, 'seller'
    FROM public.users u WHERE u.id = new.seller_id
  ON CONFLICT (user_id, legacy) WHERE legacy IS NOT NULL DO UPDATE
    SET id_type = excluded.id_type, legal_name = excluded.legal_name, id_number = excluded.id_number, status = excluded.status,
        submitted_at = excluded.submitted_at, reviewed_at = excluded.reviewed_at, reviewed_by = excluded.reviewed_by,
        rejection_reason = excluded.rejection_reason;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.copy_partner_identity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.copy_tallaby_pay_kyc() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER partner_identities_copy_check
  AFTER INSERT OR UPDATE ON public.partner_identities
  FOR EACH ROW EXECUTE FUNCTION public.copy_partner_identity();
CREATE OR REPLACE TRIGGER tallaby_pay_kyc_copy_check
  AFTER INSERT OR UPDATE ON public.tallaby_pay_kyc
  FOR EACH ROW EXECUTE FUNCTION public.copy_tallaby_pay_kyc();

INSERT INTO public.identity_checks
  (user_id, source, id_type, legal_name, id_number, status, submitted_at, reviewed_at, reviewed_by, rejection_reason, legacy)
SELECT u.id, 'partners', i.id_type, i.legal_name, i.id_number, i.status, i.submitted_at, i.reviewed_at, i.reviewed_by,
       CASE i.status WHEN 'rejected' THEN coalesce(i.rejection_reason, '-') END, 'partner'
  FROM public.partner_identities i JOIN public.users u ON u.id = i.partner_id
ON CONFLICT (user_id, legacy) WHERE legacy IS NOT NULL DO NOTHING;

INSERT INTO public.identity_checks
  (user_id, source, id_type, legal_name, id_number, status, submitted_at, reviewed_at, reviewed_by, rejection_reason, legacy)
SELECT u.id, 'tallaby_pay', k.id_type, k.legal_name, k.id_number, k.status, k.submitted_at,
       CASE k.status WHEN 'verified' THEN k.verified_at WHEN 'rejected' THEN k.updated_at END,
       k.verified_by, CASE k.status WHEN 'rejected' THEN k.rejection_reason END, 'seller'
  FROM public.tallaby_pay_kyc k JOIN public.users u ON u.id = k.seller_id
ON CONFLICT (user_id, legacy) WHERE legacy IS NOT NULL DO NOTHING;

-- ── 4. Forgetting ────────────────────────────────────────────────────────
-- The photos have no row after this, so the sweep deletes them.
CREATE OR REPLACE FUNCTION public.forget_identity_checks(p_user uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  DELETE FROM public.identity_checks c
   WHERE c.user_id = p_user
     AND NOT EXISTS (SELECT 1 FROM public.partners p WHERE p.id = p_user AND p.status <> 'closed')
     AND NOT EXISTS (SELECT 1 FROM public.freelancers f WHERE f.user_id = p_user AND f.deleted_at IS NULL)
     AND NOT EXISTS (
       SELECT 1 FROM public.sellers s
        WHERE s.id = p_user
          AND (EXISTS (SELECT 1 FROM public.tallaby_pay_wallets w WHERE w.seller_id = s.id)
            OR EXISTS (SELECT 1 FROM public.identity_checks t WHERE t.user_id = s.id AND t.source = 'tallaby_pay'))
     );
$fn$;

-- The argument names the column with the login id.
CREATE OR REPLACE FUNCTION public.forget_identity_of_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.forget_identity_checks((to_jsonb(old) ->> tg_argv[0])::uuid);
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.forget_identity_checks(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.forget_identity_of_account() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER partners_forget_identity
  AFTER UPDATE OF status ON public.partners
  FOR EACH ROW WHEN (new.status = 'closed' AND old.status <> 'closed')
  EXECUTE FUNCTION public.forget_identity_of_account('id');
CREATE OR REPLACE TRIGGER sellers_forget_identity
  AFTER DELETE ON public.sellers
  FOR EACH ROW EXECUTE FUNCTION public.forget_identity_of_account('id');
CREATE OR REPLACE TRIGGER freelancers_forget_identity
  AFTER UPDATE OF deleted_at ON public.freelancers
  FOR EACH ROW WHEN (new.deleted_at IS NOT NULL AND old.deleted_at IS NULL)
  EXECUTE FUNCTION public.forget_identity_of_account('user_id');
CREATE OR REPLACE TRIGGER freelancers_forget_identity_deleted
  AFTER DELETE ON public.freelancers
  FOR EACH ROW EXECUTE FUNCTION public.forget_identity_of_account('user_id');

-- ── 5. Admin bell ────────────────────────────────────────────────────────
-- From the live definition, so no type another migration added is lost.
DO $$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO v_def FROM pg_constraint
   WHERE conname = 'admin_notifications_type_check' AND conrelid = 'public.admin_notifications'::regclass;
  IF v_def IS NULL THEN
    RAISE EXCEPTION '0268: admin_notifications_type_check not found';
  END IF;
  IF v_def NOT LIKE '%''talent_identity_submitted''%' THEN
    EXECUTE 'ALTER TABLE public.admin_notifications DROP CONSTRAINT admin_notifications_type_check';
    EXECUTE 'ALTER TABLE public.admin_notifications ADD CONSTRAINT admin_notifications_type_check '
      || regexp_replace(v_def, '\]', ', ''talent_identity_submitted''::text]');
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.notify_admin_identity_check()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  kind text := CASE new.source WHEN 'partners' THEN 'partner_identity_submitted'
                               WHEN 'tallaby_pay' THEN 'tallaby_pay_kyc_submitted'
                               ELSE 'talent_identity_submitted' END;
BEGIN
  BEGIN
    INSERT INTO public.admin_notifications (type, data, seller_id, dedupe_key)
    VALUES (
      kind,
      CASE new.source
        WHEN 'partners' THEN jsonb_build_object('partnerId', new.user_id, 'partnerName', (SELECT p.name FROM public.partners p WHERE p.id = new.user_id))
        WHEN 'tallaby_pay' THEN jsonb_build_object('sellerName', (SELECT coalesce(nullif(btrim(s.display_name), ''), s.business_name) FROM public.sellers s WHERE s.id = new.user_id))
        ELSE jsonb_build_object('freelancerId', new.user_id)
      END,
      CASE WHEN new.source <> 'talent' THEN (SELECT s.id FROM public.sellers s WHERE s.id = new.user_id) END,
      kind || ':' || new.id::text
    )
    ON CONFLICT (dedupe_key) DO NOTHING;
  EXCEPTION WHEN others THEN
    -- A bell never blocks the check.
    RAISE WARNING 'notify_admin_identity_check: %', sqlerrm;
  END;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.notify_admin_identity_check() FROM PUBLIC, anon, authenticated;

-- A copied row already rang from its own table.
CREATE OR REPLACE TRIGGER identity_checks_notify_admin
  AFTER INSERT ON public.identity_checks
  FOR EACH ROW WHEN (new.status = 'submitted' AND new.legacy IS NULL)
  EXECUTE FUNCTION public.notify_admin_identity_check();
