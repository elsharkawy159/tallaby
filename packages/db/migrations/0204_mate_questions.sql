-- 0204_mate_questions.sql: the question log of Tallaby Mate, the dashboard
-- help chat (ROADMAP.md F-135c, docs/plans/tallaby-mate.md §5.4).
--
-- One row per question a seller asks Mate: the intent the code sorted it into,
-- the answer, the docs pages it used, whether it cost an AI point, whether the
-- answer came from the result cache, and the seller's 👍/👎. Admin reads it to
-- see which docs pages to write or fix (F-135e); a daily cron deletes rows
-- older than 90 days (F-135e).
--
-- Server-only (RLS on, no policies). Additive and idempotent, no row changes.
-- The code works without it: a missing table means "don't log", and Mate still
-- answers. The `mate_enabled` platform switch needs no row (a missing row is off).

BEGIN;

CREATE TABLE IF NOT EXISTS public.mate_questions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id   uuid NOT NULL,
  store_id    uuid,
  user_id     uuid,
  locale      text NOT NULL,
  page_path   text,
  intent      text NOT NULL,
  question    text NOT NULL,
  answer      text,
  doc_paths   text[] NOT NULL DEFAULT '{}',
  charged     boolean NOT NULL DEFAULT false,
  cached      boolean NOT NULL DEFAULT false,
  feedback    smallint NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mate_questions_seller_id_fkey FOREIGN KEY (seller_id)
    REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT mate_questions_store_id_fkey FOREIGN KEY (store_id)
    REFERENCES public.stores(id) ON DELETE SET NULL,
  CONSTRAINT mate_questions_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT mate_questions_locale_check CHECK (locale IN ('ar', 'en')),
  CONSTRAINT mate_questions_intent_check CHECK (intent IN ('help', 'health', 'canned', 'off_topic')),
  CONSTRAINT mate_questions_feedback_check CHECK (feedback IN (-1, 0, 1)),
  CONSTRAINT mate_questions_text_length CHECK (
    char_length(question) <= 500
    AND (answer IS NULL OR char_length(answer) <= 2000)
    AND (page_path IS NULL OR char_length(page_path) <= 300)
  )
);

CREATE INDEX IF NOT EXISTS mate_questions_created_idx
  ON public.mate_questions (created_at);

CREATE INDEX IF NOT EXISTS mate_questions_seller_created_idx
  ON public.mate_questions (seller_id, created_at);

ALTER TABLE public.mate_questions ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Rollback:
--   DROP TABLE IF EXISTS public.mate_questions;
