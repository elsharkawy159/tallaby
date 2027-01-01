-- 0264_partner_terms.sql: a partner's own percentage and months (ROADMAP.md F-202d).
--
--   1. partner_terms: what an admin set for a partner, one row per change, never edited. A
--      payment reads the newest row that had started when the payment started, and that is for
--      all their merchants or started before this one signed up. No row: 20% for 12 months.
--   2. partner_notifications.type takes 'terms_changed', the bell of a change.
--
-- Adds a table and loosens one check; no existing row changes, and nobody's commission does.
-- Idempotent: a second run adds nothing and keeps every row. Must be on production after 0254
-- and BEFORE the deploy of its code: every commission, every partner page and Admin › Partners
-- read the table. Without it no top-up fails, but its commission waits for the daily repair.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0264_partner_terms.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code; it forgets every partner's own terms):
--   DROP TABLE public.partner_terms;
--   DROP FUNCTION public.partner_terms_guard();
--   The bell's type can stay.

SET lock_timeout = '5s';

-- `admin_id` has no foreign key: emptying it with a deleted admin would edit the row.
CREATE TABLE IF NOT EXISTS public.partner_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  percent smallint NOT NULL,
  months smallint NOT NULL,
  applies_to text NOT NULL,
  effective_from timestamptz NOT NULL DEFAULT clock_timestamp(),
  admin_id uuid NOT NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT partner_terms_partner_id_fkey FOREIGN KEY (partner_id) REFERENCES public.partners(id) ON DELETE CASCADE,
  CONSTRAINT partner_terms_percent_check CHECK (percent BETWEEN 1 AND 100),
  CONSTRAINT partner_terms_months_check CHECK (months BETWEEN 1 AND 120),
  CONSTRAINT partner_terms_applies_to_check CHECK (applies_to IN ('new', 'all')),
  CONSTRAINT partner_terms_note_check CHECK (char_length(note) BETWEEN 3 AND 500)
);

-- Unique, so the newest row is always one row.
CREATE UNIQUE INDEX IF NOT EXISTS partner_terms_partner_from_idx ON public.partner_terms (partner_id, effective_from DESC);

-- Rows go only with the partner, whose row is already gone when the cascade gets here.
CREATE OR REPLACE FUNCTION public.partner_terms_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.partners p WHERE p.id = old.partner_id) THEN
    RETURN old;
  END IF;
  RAISE EXCEPTION 'partner_terms is append-only (%)', TG_OP USING ERRCODE = 'check_violation';
END;
$fn$;

REVOKE ALL ON FUNCTION public.partner_terms_guard() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER partner_terms_append_only
  BEFORE UPDATE OR DELETE ON public.partner_terms
  FOR EACH ROW EXECUTE FUNCTION public.partner_terms_guard();

-- Server-only.
ALTER TABLE public.partner_terms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.partner_terms FROM PUBLIC, anon, authenticated;

-- Only when it is missing, so a second run never takes away a type added after this one.
DO $$
DECLARE
  def text := (SELECT pg_get_constraintdef(oid) FROM pg_constraint
                WHERE conrelid = 'public.partner_notifications'::regclass AND conname = 'partner_notifications_type_check');
BEGIN
  IF def IS NULL OR position('''terms_changed''' IN def) = 0 THEN
    ALTER TABLE public.partner_notifications DROP CONSTRAINT IF EXISTS partner_notifications_type_check;
    ALTER TABLE public.partner_notifications ADD CONSTRAINT partner_notifications_type_check CHECK (type IN (
      'merchant_signed_up', 'first_payment', 'commission_earned', 'identity_verified', 'identity_rejected',
      'payout_paid', 'payout_rejected', 'trial_ending', 'terms_changed'
    ));
  END IF;
END $$;

RESET lock_timeout;
