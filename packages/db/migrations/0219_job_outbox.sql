-- 0219_job_outbox.sql: the outbox of follow-up work (docs/plans/redis-bullmq.md
-- §8.1; ROADMAP.md F-155).
--
-- One row per piece of work that must follow a committed change: an order's
-- confirmation email, its WhatsApp message, a paid order's download links. The
-- row is written in the same transaction as the change, so neither can exist
-- without the other, and the backend's runner does the work and retries it.
--
-- `dedupe_key` names the work ("order-whatsapp:<order>:order_placed"), so the
-- same event twice is one row. `claims` goes up on every claim and is the
-- claim's token: a result is only saved while the row is still that claim's.
-- Payloads hold ids and small options, never a name, phone or address.
--
-- Nothing is written while the `job_outbox` platform switch is off (no row =
-- off, the default), and the code sends as before without this table. Apply it
-- before turning the switch on. No foreign keys: an order never waits on this
-- table's parents, and rows are deleted 30 days after they finish.
--
-- Additive and idempotent. Server-only (RLS on, no policies). No row changes
-- in existing tables. Applied on production 2026-12-25 11:27Z (owner-approved,
-- after a rolled-back dry run).

BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.job_outbox (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind          text NOT NULL,
  -- What the work is about, e.g. the order.
  ref_id        uuid NOT NULL,
  seller_id     uuid,
  store_id      uuid,
  payload       jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key    text NOT NULL,
  status        text NOT NULL DEFAULT 'pending',
  -- Times the work was started.
  attempts      smallint NOT NULL DEFAULT 0,
  -- Times the row was claimed; the token of the current claim.
  claims        integer NOT NULL DEFAULT 0,
  run_at        timestamptz NOT NULL DEFAULT now(),
  -- A claim that outlives this is taken back.
  locked_until  timestamptz,
  -- Why finished work did nothing (e.g. 'no_email'), or NULL.
  result        text,
  last_error    text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz,
  CONSTRAINT job_outbox_status_check CHECK (status IN ('pending', 'queued', 'running', 'done', 'failed')),
  CONSTRAINT job_outbox_counts_check CHECK (attempts >= 0 AND claims >= 0),
  CONSTRAINT job_outbox_payload_check CHECK (jsonb_typeof(payload) = 'object' AND pg_column_size(payload) <= 4096),
  CONSTRAINT job_outbox_text_length CHECK (
    char_length(kind) BETWEEN 1 AND 60
    AND char_length(dedupe_key) BETWEEN 1 AND 200
    AND (result IS NULL OR char_length(result) <= 200)
    AND (last_error IS NULL OR char_length(last_error) <= 300)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS job_outbox_dedupe_key ON public.job_outbox (dedupe_key);
-- The runner's claim, and the age of the oldest waiting row.
CREATE INDEX IF NOT EXISTS job_outbox_due_idx ON public.job_outbox (run_at) WHERE status = 'pending';
-- Claims whose process died.
CREATE INDEX IF NOT EXISTS job_outbox_locked_idx ON public.job_outbox (locked_until) WHERE status IN ('queued', 'running');
-- Admin's list of failed work.
CREATE INDEX IF NOT EXISTS job_outbox_failed_idx ON public.job_outbox (finished_at DESC) WHERE status = 'failed';
-- The 30-day clean-up.
CREATE INDEX IF NOT EXISTS job_outbox_finished_idx ON public.job_outbox (finished_at) WHERE finished_at IS NOT NULL;

ALTER TABLE public.job_outbox ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Rollback: turn the `job_outbox` switch off, wait until no row is pending,
-- queued or running, then:
--   DROP TABLE IF EXISTS public.job_outbox;
