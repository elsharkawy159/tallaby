-- 0212_store_staff.sql: per-store staff (ROADMAP.md F-09b,
-- docs/superpowers/specs/2026-10-30-staff-accounts-design.md §0, Revision 2).
--
-- The owner of a store adds a person by email with a role. There is no invite
-- token and no accept page: if a Tallaby user with that confirmed email exists
-- the row is linked at once (status 'active'), otherwise it stays 'pending'
-- and is linked the first time that email signs in confirmed. The store is
-- then shown in that person's own store switcher, limited by the role.
--
--   1. store_staff: one row per store and email. seller_id is the store owner
--      (stores.seller_id, enforced by the guard trigger); user_id is NULL until
--      linked. Roles and their permissions live in code
--      (@workspace/lib/staff). Only one open ('pending' | 'active') row per
--      store and email and per store and user; ended rows ('removed' by the
--      owner, 'left' by the member) are kept as history, so a person can be
--      added again. seller_id, store_id and email never change on a row.
--   2. seller_audit_log: who did what in a seller's account (staff management
--      now, every staff write later, F-09c/F-09d). Written by server code in
--      the same transaction as the change, never by a trigger; metadata is a
--      small JSON object (no tokens or secrets).
--
-- Server-only (RLS on, no policies). Additive and idempotent, no row changes.
-- The code that reads it ships in F-09c and tolerates its absence. NOT applied
-- anywhere yet: staging, then production with owner approval, before
-- deploying the F-09c code.
--
-- Rollback:
--   DROP TABLE IF EXISTS public.seller_audit_log;
--   DROP TABLE IF EXISTS public.store_staff;
--   DROP FUNCTION IF EXISTS public.store_staff_guard();

BEGIN;

CREATE TABLE IF NOT EXISTS public.store_staff (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id  uuid NOT NULL,
  store_id   uuid NOT NULL,
  email      text NOT NULL,
  user_id    uuid,
  role       text NOT NULL,
  status     text NOT NULL DEFAULT 'pending',
  added_by   uuid,
  linked_at  timestamptz,
  ended_at   timestamptz,
  ended_by   uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_staff_seller_id_fkey FOREIGN KEY (seller_id)
    REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT store_staff_store_id_fkey FOREIGN KEY (store_id)
    REFERENCES public.stores(id) ON DELETE CASCADE,
  CONSTRAINT store_staff_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES public.users(id) ON DELETE CASCADE,
  CONSTRAINT store_staff_added_by_fkey FOREIGN KEY (added_by)
    REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT store_staff_ended_by_fkey FOREIGN KEY (ended_by)
    REFERENCES public.users(id) ON DELETE SET NULL
);

-- Constraints are added one by one, guarded, so a re-run never fails.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_staff_email_check' AND conrelid = 'public.store_staff'::regclass) THEN
    ALTER TABLE public.store_staff ADD CONSTRAINT store_staff_email_check
      CHECK (email = lower(email) AND char_length(email) BETWEEN 3 AND 254);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_staff_role_check' AND conrelid = 'public.store_staff'::regclass) THEN
    ALTER TABLE public.store_staff ADD CONSTRAINT store_staff_role_check
      CHECK (role IN ('manager', 'orders', 'products', 'website'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_staff_status_check' AND conrelid = 'public.store_staff'::regclass) THEN
    ALTER TABLE public.store_staff ADD CONSTRAINT store_staff_status_check
      CHECK (status IN ('pending', 'active', 'removed', 'left'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_staff_active_has_user' AND conrelid = 'public.store_staff'::regclass) THEN
    ALTER TABLE public.store_staff ADD CONSTRAINT store_staff_active_has_user
      CHECK (status <> 'active' OR user_id IS NOT NULL);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_staff_not_owner' AND conrelid = 'public.store_staff'::regclass) THEN
    ALTER TABLE public.store_staff ADD CONSTRAINT store_staff_not_owner
      CHECK (user_id IS NULL OR user_id <> seller_id);
  END IF;
END $$;

-- One open row per store and email, and per store and linked user.
CREATE UNIQUE INDEX IF NOT EXISTS store_staff_store_email_open_key
  ON public.store_staff (store_id, email)
  WHERE status IN ('pending', 'active');

CREATE UNIQUE INDEX IF NOT EXISTS store_staff_store_user_open_key
  ON public.store_staff (store_id, user_id)
  WHERE status IN ('pending', 'active') AND user_id IS NOT NULL;

-- A member's shared stores (store switcher, every authorization check).
CREATE INDEX IF NOT EXISTS store_staff_user_active_idx
  ON public.store_staff (user_id)
  WHERE status = 'active';

-- Linking pending rows when an email signs in confirmed.
CREATE INDEX IF NOT EXISTS store_staff_email_pending_idx
  ON public.store_staff (email)
  WHERE status = 'pending';

-- Seat count per owner account.
CREATE INDEX IF NOT EXISTS store_staff_seller_idx
  ON public.store_staff (seller_id);

-- Tenant guard: the row's seller owns the row's store. seller_id, store_id and
-- email never change on a row. Keeps updated_at current.
CREATE OR REPLACE FUNCTION public.store_staff_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.seller_id IS DISTINCT FROM OLD.seller_id
       OR NEW.store_id IS DISTINCT FROM OLD.store_id
       OR NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'store_staff: seller_id, store_id and email of row % cannot change', OLD.id
        USING ERRCODE = 'check_violation';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM stores s
    WHERE s.id = NEW.store_id
      AND s.seller_id = NEW.seller_id
  ) THEN
    RAISE EXCEPTION 'store_staff: store % does not belong to seller %',
      NEW.store_id, NEW.seller_id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS store_staff_guard ON public.store_staff;
CREATE TRIGGER store_staff_guard
  BEFORE INSERT OR UPDATE ON public.store_staff
  FOR EACH ROW EXECUTE FUNCTION public.store_staff_guard();

ALTER TABLE public.store_staff ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.seller_audit_log (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id     uuid NOT NULL,
  store_id      uuid,
  actor_user_id uuid,
  actor_kind    text NOT NULL,
  action        text NOT NULL,
  target_type   text,
  target_id     text,
  metadata      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seller_audit_log_seller_id_fkey FOREIGN KEY (seller_id)
    REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT seller_audit_log_store_id_fkey FOREIGN KEY (store_id)
    REFERENCES public.stores(id) ON DELETE SET NULL,
  CONSTRAINT seller_audit_log_actor_user_id_fkey FOREIGN KEY (actor_user_id)
    REFERENCES public.users(id) ON DELETE SET NULL
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'seller_audit_log_actor_kind_check' AND conrelid = 'public.seller_audit_log'::regclass) THEN
    ALTER TABLE public.seller_audit_log ADD CONSTRAINT seller_audit_log_actor_kind_check
      CHECK (actor_kind IN ('owner', 'staff', 'system'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'seller_audit_log_action_length' AND conrelid = 'public.seller_audit_log'::regclass) THEN
    ALTER TABLE public.seller_audit_log ADD CONSTRAINT seller_audit_log_action_length
      CHECK (char_length(action) BETWEEN 1 AND 80);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'seller_audit_log_target_length' AND conrelid = 'public.seller_audit_log'::regclass) THEN
    ALTER TABLE public.seller_audit_log ADD CONSTRAINT seller_audit_log_target_length
      CHECK ((target_type IS NULL OR char_length(target_type) <= 40)
         AND (target_id IS NULL OR char_length(target_id) <= 80));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'seller_audit_log_metadata_check' AND conrelid = 'public.seller_audit_log'::regclass) THEN
    ALTER TABLE public.seller_audit_log ADD CONSTRAINT seller_audit_log_metadata_check
      CHECK (jsonb_typeof(metadata) = 'object' AND pg_column_size(metadata) <= 4096);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS seller_audit_log_seller_created_idx
  ON public.seller_audit_log (seller_id, created_at DESC);

ALTER TABLE public.seller_audit_log ENABLE ROW LEVEL SECURITY;

COMMIT;
