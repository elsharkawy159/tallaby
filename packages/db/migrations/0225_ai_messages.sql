-- 0225_ai_messages.sql: what sellers ask the AI and what it answers
-- (ROADMAP.md F-187), for Admin › AI › Messages.
--
-- One row per AI answer: the tool, the seller's words (or the text a tool
-- sent), the answer, the model, and the seller's Like or Dislike. 0110's
-- ai_usage_logs keeps counts and cost only, no text; this table is the text.
-- Photos and PDFs are counted, never saved. Tallaby Mate keeps its own log
-- (0204 mate_questions). A daily cron deletes rows older than 90 days.
--
-- Server-only (RLS on, no policies). Additive and idempotent, no row changes.
-- The code works without it: a missing table means "don't log", and every AI
-- tool still answers.

BEGIN;

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id    uuid NOT NULL,
  store_id     uuid,
  feature      text NOT NULL,
  ref_id       uuid,
  model        text,
  status       text NOT NULL DEFAULT 'ok',
  error_code   text,
  request      text NOT NULL,
  response     text,
  media_count  integer NOT NULL DEFAULT 0,
  cached       boolean NOT NULL DEFAULT false,
  feedback     smallint NOT NULL DEFAULT 0,
  feedback_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_messages_seller_id_fkey FOREIGN KEY (seller_id)
    REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT ai_messages_store_id_fkey FOREIGN KEY (store_id)
    REFERENCES public.stores(id) ON DELETE SET NULL,
  CONSTRAINT ai_messages_status_check CHECK (status IN ('ok', 'error')),
  CONSTRAINT ai_messages_feedback_check CHECK (feedback IN (-1, 0, 1)),
  CONSTRAINT ai_messages_media_count_check CHECK (media_count >= 0),
  CONSTRAINT ai_messages_text_length CHECK (
    char_length(request) <= 4000
    AND (response IS NULL OR char_length(response) <= 8000)
  )
);

CREATE INDEX IF NOT EXISTS ai_messages_created_idx
  ON public.ai_messages (created_at);

CREATE INDEX IF NOT EXISTS ai_messages_seller_created_idx
  ON public.ai_messages (seller_id, created_at);

CREATE INDEX IF NOT EXISTS ai_messages_store_idx
  ON public.ai_messages (store_id);

ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Rollback:
--   DROP TABLE IF EXISTS public.ai_messages;
