-- 0228_talent_clients_saved.sql (owner asked for step 3 on 2026-12-29; ROADMAP.md F-189c)
-- docs/superpowers/specs/2026-12-29-tallaby-talent-design.md §7
--
-- The hiring side of talent.tallaby.com.
--
--   * talent_clients: people who hire. One per account, beside the freelancer
--     profile if they have one. It creates no seller, store or wallet.
--   * talent_saved: the freelancers and services an account saved. Each row is
--     one of the two. It goes with the account, the freelancer or the service.
--
-- Server-only tables: RLS on, no policies. Additive and idempotent. Apply after
-- 0227, BEFORE deploying the code that reads them (only the Talent site does).
-- Production only with owner approval. Undo: drop the two tables.

BEGIN;

CREATE TABLE IF NOT EXISTS public.talent_clients (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL
    CONSTRAINT talent_clients_display_name_check CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.talent_clients ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.talent_saved (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  freelancer_id uuid
    CONSTRAINT talent_saved_freelancer_id_fkey REFERENCES public.freelancers(user_id) ON DELETE CASCADE,
  service_id uuid
    CONSTRAINT talent_saved_service_id_fkey REFERENCES public.freelancer_services(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT talent_saved_one_target_check CHECK (num_nonnulls(freelancer_id, service_id) = 1)
);
-- Saving twice is one row. They also serve "what did this person save".
CREATE UNIQUE INDEX IF NOT EXISTS talent_saved_user_freelancer_idx ON public.talent_saved (user_id, freelancer_id) WHERE freelancer_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS talent_saved_user_service_idx ON public.talent_saved (user_id, service_id) WHERE service_id IS NOT NULL;
-- For the cascades.
CREATE INDEX IF NOT EXISTS talent_saved_freelancer_idx ON public.talent_saved (freelancer_id) WHERE freelancer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS talent_saved_service_idx ON public.talent_saved (service_id) WHERE service_id IS NOT NULL;
ALTER TABLE public.talent_saved ENABLE ROW LEVEL SECURITY;

COMMIT;
