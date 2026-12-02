-- 0196: fix whatsapp_templates_name_check (ROADMAP.md F-109f).
--
-- 0180 wrote the check as name ~ '^[a-z0-9_]{1,512}$'. Postgres regular
-- expressions allow at most 255 repetitions, so every insert into
-- whatsapp_templates failed with "invalid regular expression: invalid
-- repetition count(s)" (2201B), and Admin › WhatsApp › Submit could not save
-- a template (found on production 2026-12-02). Same rule, written so Postgres
-- can run it: lowercase letters, digits and underscores, 1–512 characters.
--
-- Idempotent; no row changes (the table could hold no rows). Applied on
-- production 2026-12-02 during the WhatsApp go-live.

BEGIN;

ALTER TABLE public.whatsapp_templates DROP CONSTRAINT IF EXISTS whatsapp_templates_name_check;
ALTER TABLE public.whatsapp_templates ADD CONSTRAINT whatsapp_templates_name_check
  CHECK (name ~ '^[a-z0-9_]+$' AND char_length(name) <= 512);

COMMIT;
