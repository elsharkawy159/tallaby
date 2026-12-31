-- 0247_sales_team.sql: the sales team, its pay plans and who may see pay
-- (ROADMAP.md F-202d, docs/superpowers/specs/2026-12-30-sales-platform-design.md
-- sections 4 to 6).
--
--   1. admin_grants: which admins run the sales team and which of them see pay.
--   2. sales_templates, with a part-time and a full-time one to start from.
--   3. sales_members (one row per person, for good), sales_member_periods (the
--      earlier times of someone who left and came back) and sales_plan_versions
--      (the bonus rules, by the month they start).
--   4. sales_template_private and sales_plan_private: salaries and admin notes.
--      Only packages/lib/src/sales/private reads them.
--   5. Trigger `sales_plan_versions_keep_pay`: a new version of a plan starts
--      with the salary and notes of the one before, so an admin who may not see
--      pay can change the rules without losing it, or learning anything of it.
--   6. sales_plan_history: every plan as it was before somebody replaced it, pay
--      included, so as private as the pay. Append-only. `sales_plan_keep_history`
--      writes it: a trigger calls it for replaced rules, because the code that
--      saves rules may not touch pay, and sales/private for replaced pay.
--
-- Only adds tables, all server-only: RLS on, no policies, nothing granted to
-- anon or authenticated. Nothing live reads them. Idempotent: a template the
-- team changed or put away is left alone. Must be on production BEFORE the
-- deploy of its code.
--
-- Run it as ONE transaction (it refuses anything else, changing nothing):
--   psql -1 -v ON_ERROR_STOP=1 -f 0247_sales_team.sql
-- or as one query in a SQL editor. If `users` stays busy for 30 s it stops,
-- changing nothing: run it again.
--
-- Rollback:
--   DROP TABLE public.sales_plan_history, public.sales_plan_private, public.sales_template_private,
--     public.sales_plan_versions, public.sales_member_periods,
--     public.sales_members, public.sales_templates, public.admin_grants;
--   DROP FUNCTION public.sales_plan_keep_pay(), public.sales_plan_replaced(),
--     public.sales_plan_keep_history(uuid, uuid), public.sales_plan_history_guard();

-- Only a backstop: after the lock block below no statement waits for a table.
SET LOCAL lock_timeout = '5s';

-- All or nothing, as in 0242: run statement by statement, a stop below would
-- leave the later statements running, so this ends the connection instead.
SET LOCAL tallaby.one_transaction = '0247';
DO $$
BEGIN
  IF current_setting('tallaby.one_transaction', true) IS DISTINCT FROM '0247' THEN
    RAISE WARNING '0247: not one transaction, nothing was changed; run it with psql -1 -v ON_ERROR_STOP=1 -f <file>';
    PERFORM pg_terminate_backend(pg_backend_pid());
    PERFORM pg_sleep(5);
  END IF;
END $$;

-- The foreign keys below lock `users` against writes for a moment. NOWAIT, so no
-- sign-up ever queues behind a migration that is itself waiting.
DO $$
DECLARE
  give_up timestamptz := clock_timestamp() + interval '30 seconds';
BEGIN
  LOOP
    BEGIN
      LOCK TABLE public.users IN SHARE ROW EXCLUSIVE MODE NOWAIT;
      EXIT;
    EXCEPTION WHEN lock_not_available THEN
      IF clock_timestamp() > give_up THEN
        RAISE EXCEPTION '0247: users stayed busy for 30 seconds; nothing was changed, run it again';
      END IF;
    END;
    PERFORM pg_sleep(0.1);
  END LOOP;
END $$;

-- ── 1. Who may do what ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.admin_grants (
  user_id uuid NOT NULL,
  permission text NOT NULL,
  granted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT admin_grants_pkey PRIMARY KEY (user_id, permission),
  CONSTRAINT admin_grants_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE,
  CONSTRAINT admin_grants_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT admin_grants_permission_check CHECK (permission IN ('sales.manage', 'sales.compensation'))
);

-- ── 2. Templates ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sales_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  role text NOT NULL,
  employment_type text NOT NULL,
  hours_per_day numeric(3,1) NOT NULL,
  -- PayRules of @workspace/lib/sales, amounts in piastres.
  rules jsonb NOT NULL,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_templates_name_check CHECK (char_length(name) BETWEEN 1 AND 80),
  CONSTRAINT sales_templates_role_check CHECK (role IN ('specialist', 'manager')),
  CONSTRAINT sales_templates_employment_type_check CHECK (employment_type IN ('full_time', 'part_time', 'custom')),
  CONSTRAINT sales_templates_hours_check CHECK (hours_per_day > 0 AND hours_per_day <= 24),
  CONSTRAINT sales_templates_rules_check CHECK (jsonb_typeof(rules) = 'object')
);

CREATE TABLE IF NOT EXISTS public.sales_template_private (
  template_id uuid PRIMARY KEY,
  monthly_salary numeric(10,2),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_template_private_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.sales_templates(id) ON DELETE CASCADE,
  CONSTRAINT sales_template_private_salary_check CHECK (monthly_salary >= 0)
);

-- ── 3. People and their plans ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sales_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Empty until the person first signs in with the confirmed email below.
  user_id uuid,
  -- When that happened. It outlives the login: the email may be somebody else's by
  -- then, so only an admin's new invitation empties it and opens the record again.
  linked_at timestamptz,
  email text NOT NULL,
  name text NOT NULL,
  phone text,
  avatar_url text,
  employee_number text,
  role text NOT NULL,
  status text NOT NULL DEFAULT 'invited',
  manager_id uuid,
  employment_type text NOT NULL,
  hours_per_day numeric(3,1) NOT NULL,
  -- Cairo days, both worked. Someone who left before starting has the day before
  -- joined_on as the last one: every month counts zero days for them.
  joined_on date NOT NULL,
  ended_on date,
  currency text NOT NULL DEFAULT 'EGP',
  referral_code text NOT NULL,
  locale text NOT NULL DEFAULT 'ar',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_members_user_id_key UNIQUE (user_id),
  CONSTRAINT sales_members_employee_number_key UNIQUE (employee_number),
  CONSTRAINT sales_members_referral_code_key UNIQUE (referral_code),
  -- The history outlives the login.
  CONSTRAINT sales_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT sales_members_manager_id_fkey FOREIGN KEY (manager_id) REFERENCES public.sales_members(id) ON DELETE SET NULL,
  CONSTRAINT sales_members_email_check CHECK (char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT sales_members_name_check CHECK (char_length(name) BETWEEN 1 AND 100),
  CONSTRAINT sales_members_phone_check CHECK (phone IS NULL OR char_length(phone) <= 32),
  CONSTRAINT sales_members_avatar_url_check CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 500),
  CONSTRAINT sales_members_employee_number_check CHECK (employee_number IS NULL OR char_length(employee_number) BETWEEN 1 AND 32),
  CONSTRAINT sales_members_role_check CHECK (role IN ('specialist', 'manager')),
  CONSTRAINT sales_members_status_check CHECK (status IN ('invited', 'active', 'paused', 'ended')),
  CONSTRAINT sales_members_manager_check CHECK (manager_id <> id),
  CONSTRAINT sales_members_employment_type_check CHECK (employment_type IN ('full_time', 'part_time', 'custom')),
  CONSTRAINT sales_members_hours_check CHECK (hours_per_day > 0 AND hours_per_day <= 24),
  CONSTRAINT sales_members_linked_check CHECK (user_id IS NULL OR linked_at IS NOT NULL),
  CONSTRAINT sales_members_dates_check CHECK (ended_on >= joined_on - 1),
  CONSTRAINT sales_members_ended_check CHECK ((status = 'ended') = (ended_on IS NOT NULL)),
  CONSTRAINT sales_members_currency_check CHECK (currency = 'EGP'),
  -- The 0 or 1 keeps it apart from a partner's code, which never holds one.
  CONSTRAINT sales_members_referral_code_format CHECK (referral_code ~ '^E[0-9]{6}$' AND referral_code ~ '[01]'),
  CONSTRAINT sales_members_locale_check CHECK (locale IN ('ar', 'en'))
);

CREATE UNIQUE INDEX IF NOT EXISTS sales_members_email_key ON public.sales_members (lower(email));
CREATE INDEX IF NOT EXISTS sales_members_manager_idx ON public.sales_members (manager_id) WHERE manager_id IS NOT NULL;

-- Written when someone who left comes back; the current time is on the member.
CREATE TABLE IF NOT EXISTS public.sales_member_periods (
  member_id uuid NOT NULL,
  joined_on date NOT NULL,
  ended_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_member_periods_pkey PRIMARY KEY (member_id, joined_on),
  CONSTRAINT sales_member_periods_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.sales_members(id) ON DELETE CASCADE,
  CONSTRAINT sales_member_periods_dates_check CHECK (ended_on >= joined_on)
);

CREATE TABLE IF NOT EXISTS public.sales_plan_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL,
  -- YYYY-MM, Cairo. In force until the next version starts.
  effective_month text NOT NULL,
  rules jsonb NOT NULL,
  template_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_plan_versions_member_month_key UNIQUE (member_id, effective_month),
  CONSTRAINT sales_plan_versions_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.sales_members(id) ON DELETE CASCADE,
  CONSTRAINT sales_plan_versions_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.sales_templates(id) ON DELETE SET NULL,
  CONSTRAINT sales_plan_versions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT sales_plan_versions_month_check CHECK (effective_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  CONSTRAINT sales_plan_versions_rules_check CHECK (jsonb_typeof(rules) = 'object')
);

-- ── 4. Private pay ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sales_plan_private (
  version_id uuid PRIMARY KEY,
  -- NULL: not set yet, which isn't 0.
  monthly_salary numeric(10,2),
  notes text,
  change_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_plan_private_version_id_fkey FOREIGN KEY (version_id) REFERENCES public.sales_plan_versions(id) ON DELETE CASCADE,
  CONSTRAINT sales_plan_private_salary_check CHECK (monthly_salary >= 0),
  CONSTRAINT sales_plan_private_notes_check CHECK (char_length(notes) <= 2000),
  CONSTRAINT sales_plan_private_reason_check CHECK (char_length(change_reason) <= 500)
);

-- ── 5. A new version keeps the pay ───────────────────────────────────────
CREATE OR REPLACE FUNCTION public.sales_plan_keep_pay()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.sales_plan_private (version_id, monthly_salary, notes)
  SELECT new.id, prev.monthly_salary, prev.notes
    FROM (SELECT 1) one
    LEFT JOIN LATERAL (
      SELECT p.monthly_salary, p.notes
        FROM public.sales_plan_versions v
        JOIN public.sales_plan_private p ON p.version_id = v.id
       WHERE v.member_id = new.member_id AND v.effective_month < new.effective_month
       ORDER BY v.effective_month DESC
       LIMIT 1
    ) prev ON true;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.sales_plan_keep_pay() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER sales_plan_versions_keep_pay
  AFTER INSERT ON public.sales_plan_versions
  FOR EACH ROW EXECUTE FUNCTION public.sales_plan_keep_pay();

-- ── 6. What a plan was before it changed ─────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sales_plan_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Ids are plain: a record is never changed, whatever happens to what it names.
  version_id uuid NOT NULL,
  member_id uuid NOT NULL,
  effective_month text NOT NULL,
  -- As they were, with who had saved the rules, and when.
  rules jsonb NOT NULL,
  template_id uuid,
  monthly_salary numeric(10,2),
  notes text,
  change_reason text,
  saved_by uuid,
  saved_at timestamptz NOT NULL,
  replaced_by uuid,
  replaced_at timestamptz NOT NULL DEFAULT now(),
  -- One change can write a plan's rules and its pay: only what was there before it is kept.
  CONSTRAINT sales_plan_history_change_key UNIQUE (version_id, replaced_at)
);

CREATE INDEX IF NOT EXISTS sales_plan_history_member_idx ON public.sales_plan_history (member_id, effective_month);

-- Call it before the first write to a plan or its pay. `now()` is the time the
-- transaction started: a version made in the same one was never in force. One made
-- after it, by a save this one waited for, was.
CREATE OR REPLACE FUNCTION public.sales_plan_keep_history(version uuid, actor uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  INSERT INTO public.sales_plan_history
    (version_id, member_id, effective_month, rules, template_id, monthly_salary, notes, change_reason, saved_by, saved_at, replaced_by)
  SELECT v.id, v.member_id, v.effective_month, v.rules, v.template_id, p.monthly_salary, p.notes, p.change_reason, v.created_by, v.updated_at, actor
    FROM public.sales_plan_versions v
    LEFT JOIN public.sales_plan_private p ON p.version_id = v.id
   WHERE v.id = version AND v.created_at <> now()
  ON CONFLICT (version_id, replaced_at) DO NOTHING;
$fn$;

CREATE OR REPLACE FUNCTION public.sales_plan_replaced()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.sales_plan_keep_history(old.id, new.created_by);
  RETURN new;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.sales_plan_history_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
BEGIN
  RAISE EXCEPTION 'sales_plan_history is append-only (%)', TG_OP USING ERRCODE = 'check_violation';
END;
$fn$;

REVOKE ALL ON FUNCTION public.sales_plan_keep_history(uuid, uuid), public.sales_plan_replaced(), public.sales_plan_history_guard()
  FROM PUBLIC, anon, authenticated;

-- Only a save of the rules: a deleted login or template empties its id here too.
CREATE OR REPLACE TRIGGER sales_plan_versions_keep_history
  BEFORE UPDATE OF rules ON public.sales_plan_versions
  FOR EACH ROW WHEN (old.rules IS DISTINCT FROM new.rules OR old.template_id IS DISTINCT FROM new.template_id)
  EXECUTE FUNCTION public.sales_plan_replaced();

CREATE OR REPLACE TRIGGER sales_plan_history_append_only
  BEFORE UPDATE OR DELETE ON public.sales_plan_history
  FOR EACH ROW EXECUTE FUNCTION public.sales_plan_history_guard();

-- ── Server-only ──────────────────────────────────────────────────────────
DO $$
DECLARE
  item text;
BEGIN
  FOREACH item IN ARRAY ARRAY[
    'admin_grants', 'sales_templates', 'sales_template_private', 'sales_members',
    'sales_member_periods', 'sales_plan_versions', 'sales_plan_private',
    'sales_plan_history'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', item);
  END LOOP;
END $$;

-- ── Starting templates (owner, 2026-12-30) ───────────────────────────────
-- The rules mirror PART_TIME_RULES and FULL_TIME_RULES in rules.lib.ts.
INSERT INTO public.sales_templates (id, name, role, employment_type, hours_per_day, rules) VALUES
  ('5a1e5000-0000-4000-8000-000000000001', 'Part-time', 'specialist', 'part_time', 4,
   '{"maxBonus": 150000, "kpis": [{"key": "registered", "target": 50, "weight": 30, "unlock": {"key": "paying", "min": 10}}, {"key": "paying", "target": 20, "weight": 70}], "extra": {"key": "paying", "groupSize": 5, "amount": 30000, "cap": null}, "prorate": true}'),
  ('5a1e5000-0000-4000-8000-000000000002', 'Full-time', 'specialist', 'full_time', 8,
   '{"maxBonus": 300000, "kpis": [{"key": "registered", "target": 100, "weight": 30, "unlock": {"key": "paying", "min": 20}}, {"key": "paying", "target": 40, "weight": 70}], "extra": {"key": "paying", "groupSize": 5, "amount": 30000, "cap": null}, "prorate": true}')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.sales_template_private (template_id, monthly_salary) VALUES
  ('5a1e5000-0000-4000-8000-000000000001', 3500),
  ('5a1e5000-0000-4000-8000-000000000002', 7000)
ON CONFLICT (template_id) DO NOTHING;
