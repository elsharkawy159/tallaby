-- 0253_merchant_invite_details.sql: what a sales employee can also note about a merchant they
-- invite (ROADMAP.md F-202d, docs/superpowers/specs/2026-12-30-sales-platform-design.md section 9).
--
-- Three columns on merchant_invites, for the team only, as phone and notes are: a partner's
-- invite can't hold them. The industry is one of the ids a store picks from
-- (packages/store-sections, NICHE_INDUSTRY_NAMES). Web addresses are http or https.
--
-- Adds columns and checks, server-only like the table. Idempotent. Must be on production BEFORE
-- the deploy of its code, right after 0252: every read of an invite selects the columns.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0253_merchant_invite_details.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code; what employees noted in them is lost). The checks
-- go with the columns, so the last two statements bring back those of 0251:
--   ALTER TABLE public.merchant_invites DROP COLUMN industry, DROP COLUMN website, DROP COLUMN social_links;
--   Then the ADD CONSTRAINT of merchant_invites_sender_check and merchant_invites_text_check from 0251.

SET lock_timeout = '5s';

ALTER TABLE public.merchant_invites
  ADD COLUMN IF NOT EXISTS industry text,
  ADD COLUMN IF NOT EXISTS website text,
  -- One address a line, five at most.
  ADD COLUMN IF NOT EXISTS social_links text;

ALTER TABLE public.merchant_invites
  DROP CONSTRAINT IF EXISTS merchant_invites_sender_check,
  DROP CONSTRAINT IF EXISTS merchant_invites_text_check,
  DROP CONSTRAINT IF EXISTS merchant_invites_web_check;
ALTER TABLE public.merchant_invites
  ADD CONSTRAINT merchant_invites_sender_check CHECK (
    sender_kind = 'partner' AND business_name IS NULL AND phone IS NULL AND notes IS NULL AND industry IS NULL AND website IS NULL AND social_links IS NULL
    OR sender_kind = 'employee' AND channel = 'email' AND source IS NULL),
  ADD CONSTRAINT merchant_invites_text_check CHECK (
    char_length(merchant_name) <= 60 AND char_length(business_name) <= 100 AND char_length(phone) <= 32
    AND char_length(notes) <= 1000 AND char_length(source) <= 30 AND char_length(email) <= 254
    AND char_length(industry) <= 40 AND char_length(website) <= 300 AND char_length(social_links) <= 1504),
  ADD CONSTRAINT merchant_invites_web_check CHECK (
    website ~ '^https?://[^[:space:]]+$' AND social_links ~ '^https?://[^[:space:]]+([[:space:]]https?://[^[:space:]]+){0,4}$');

RESET lock_timeout;
