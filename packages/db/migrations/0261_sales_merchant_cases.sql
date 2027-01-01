-- 0261_sales_merchant_cases.sql: disputes about which sales employee a merchant counts for
-- (ROADMAP.md F-202d, docs/superpowers/specs/2026-12-30-sales-platform-design.md section 8).
--
--   1. sales_merchant_requests: an employee asks for a merchant. What they typed is kept as
--      typed and only admins read it: the employee is never told whether such a merchant
--      exists. The employee reads `answer` of a request that was refused.
--   2. sales_case_decisions: what an admin decided about a merchant with the phone of an
--      employee's lead, and about an unpaid merchant of somebody who left. Both cases are
--      found by looking, so without a row here a decided one would come back.
--
-- A merchant a partner won over an employee keeps its decision in merchant_acquisitions
-- (0248). Who owns a merchant and who is credited is written nowhere here.
--
-- Ids of employees, admins, leads and merchants are plain, as in 0251 and 0258: nothing here
-- locks a table in use, and no sign-up waits for a request.
--
-- Only adds tables, server-only: RLS on, no policies, nothing granted to anon or
-- authenticated. Idempotent. Must be on production after 0258 and 0260 and BEFORE the deploy of
-- its code: Admin > To do counts the cases, and deleting a merchant's account empties requests.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0261_sales_merchant_cases.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code; every request and these decisions are lost):
--   DROP TABLE public.sales_merchant_requests, public.sales_case_decisions;

SET lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.sales_merchant_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- sales_members.id of who asks.
  member_id uuid NOT NULL,
  -- The merchant's email or store address as it was typed, and why.
  merchant text,
  reason text,
  -- The email or the store's address in the typed text, in lower case (`merchantKey`).
  merchant_key text,
  state text NOT NULL DEFAULT 'open',
  -- sellers.id of the merchant the admin decided about, if the text led to one.
  merchant_account_id uuid,
  -- users.id of the admin.
  decided_by uuid,
  decided_at timestamptz,
  -- Why, in the admin's words. The employee reads it when they weren't given the merchant.
  answer text,
  -- When the texts were emptied: the merchant deleted their account, or 90 days after the decision.
  forgotten_at timestamptz,
  -- The real time, so requests of one moment are counted in order.
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT sales_merchant_requests_state_check CHECK (state IN ('open', 'given', 'refused')),
  CONSTRAINT sales_merchant_requests_decided_check CHECK (
    (state = 'open') = (decided_at IS NULL) AND (decided_at IS NULL) = (decided_by IS NULL)
    AND (state <> 'given' OR merchant_account_id IS NOT NULL)),
  CONSTRAINT sales_merchant_requests_texts_check CHECK (
    CASE WHEN forgotten_at IS NULL
      THEN merchant IS NOT NULL AND reason IS NOT NULL AND (answer IS NOT NULL) = (state <> 'open')
      ELSE num_nonnulls(merchant, reason, merchant_key, answer) = 0 END),
  CONSTRAINT sales_merchant_requests_length_check CHECK (
    char_length(merchant) BETWEEN 3 AND 300 AND char_length(reason) BETWEEN 3 AND 1000
    AND char_length(merchant_key) BETWEEN 1 AND 300 AND char_length(answer) BETWEEN 3 AND 500)
);
CREATE INDEX IF NOT EXISTS sales_merchant_requests_open_idx ON public.sales_merchant_requests (created_at) WHERE state = 'open' AND forgotten_at IS NULL;
CREATE INDEX IF NOT EXISTS sales_merchant_requests_member_idx ON public.sales_merchant_requests (member_id, created_at);
-- What still has to be emptied: by its merchant, or by its age.
CREATE INDEX IF NOT EXISTS sales_merchant_requests_key_idx ON public.sales_merchant_requests (merchant_key) WHERE merchant_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS sales_merchant_requests_decided_idx ON public.sales_merchant_requests (decided_at) WHERE decided_at IS NOT NULL AND forgotten_at IS NULL;

CREATE TABLE IF NOT EXISTS public.sales_case_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  merchant_account_id uuid NOT NULL,
  -- phone_match: sales_leads.id. left: sales_members.id of who left.
  subject_id uuid NOT NULL,
  -- sales_members.id of who got the merchant; NULL: nobody did.
  given_to uuid,
  reason text NOT NULL,
  decided_by uuid NOT NULL,
  decided_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_case_decisions_case_key UNIQUE (merchant_account_id, kind, subject_id),
  CONSTRAINT sales_case_decisions_kind_check CHECK (kind IN ('phone_match', 'left')),
  CONSTRAINT sales_case_decisions_reason_check CHECK (char_length(reason) BETWEEN 3 AND 500)
);

ALTER TABLE public.sales_merchant_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_case_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.sales_merchant_requests, public.sales_case_decisions FROM PUBLIC, anon, authenticated;

RESET lock_timeout;
