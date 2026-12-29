-- 0234_staff_switches.sql: switches per team member and the media buyer role
-- (ROADMAP.md F-196, docs/superpowers/specs/2026-12-29-dashboard-upgrade-design.md, Phase 6).
--
--   1. store_staff.permissions: the switches the owner chose for this person.
--      NULL (every row today) = what the role gives, so nobody's access
--      changes. The keys live in code (@workspace/lib/staff STAFF_SWITCHES);
--      an unknown key grants nothing.
--   2. store_staff.role also takes 'media_buyer'.
--
-- Additive and idempotent, no row changes. Apply BEFORE deploying its code:
-- every membership read selects the column.
--
-- Rollback (first give every 'media_buyer' row another role):
--   ALTER TABLE public.store_staff DROP COLUMN IF EXISTS permissions;
--   then store_staff_role_check as in 0212.

BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.store_staff ADD COLUMN IF NOT EXISTS permissions text[];

ALTER TABLE public.store_staff DROP CONSTRAINT IF EXISTS store_staff_permissions_size;
ALTER TABLE public.store_staff ADD CONSTRAINT store_staff_permissions_size
  CHECK (permissions IS NULL OR cardinality(permissions) <= 60);

ALTER TABLE public.store_staff DROP CONSTRAINT IF EXISTS store_staff_role_check;
ALTER TABLE public.store_staff ADD CONSTRAINT store_staff_role_check
  CHECK (role IN ('manager', 'orders', 'products', 'website', 'media_buyer'));

COMMIT;
