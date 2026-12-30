-- 0240_theme_reviews.sql — Sellers' reviews of themes (ROADMAP.md F-122f,
-- docs/superpowers/specs/2026-12-30-theme-reviews-and-creators-design.md).
--
-- Adds `theme_reviews`: one review per seller and theme, from a store that
-- published the theme (`store_site_revisions` proves it, checked in code).
-- It shows on themes.tallaby.com only while `status = 'published'`, which only
-- an admin sets. Server-only (RLS on, no policies).
--
-- Hand-written, additive and idempotent: safe to re-run. No row changes. Apply
-- BEFORE deploying its code: Admin › To do counts the waiting reviews.

SET lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.theme_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL,
  -- The store whose name the review shows.
  store_id uuid NOT NULL,
  -- A theme of the code catalog (templates have no table since 0109).
  theme_key text NOT NULL,
  rating smallint NOT NULL,
  body text NOT NULL,
  -- Tallaby's answer, shown under the review.
  reply text,
  status text NOT NULL DEFAULT 'pending',
  -- When the seller last wrote it. An admin decides about exactly this text.
  written_at timestamptz NOT NULL DEFAULT now(),
  handled_by uuid,
  handled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT theme_reviews_seller_theme_key UNIQUE (seller_id, theme_key),
  CONSTRAINT theme_reviews_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.sellers(id) ON DELETE CASCADE,
  CONSTRAINT theme_reviews_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE,
  CONSTRAINT theme_reviews_handled_by_fkey FOREIGN KEY (handled_by) REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT theme_reviews_theme_key_check CHECK (theme_key ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  CONSTRAINT theme_reviews_rating_check CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT theme_reviews_body_check CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  CONSTRAINT theme_reviews_reply_check CHECK (reply IS NULL OR char_length(btrim(reply)) BETWEEN 1 AND 1000),
  CONSTRAINT theme_reviews_status_check CHECK (status IN ('pending', 'published', 'hidden'))
);

ALTER TABLE public.theme_reviews ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS theme_reviews_status_idx ON public.theme_reviews (status, written_at DESC);
CREATE INDEX IF NOT EXISTS theme_reviews_store_idx ON public.theme_reviews (store_id);
