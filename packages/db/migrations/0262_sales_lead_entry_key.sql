-- 0262_sales_lead_entry_key.sql: a contact with a lead that is sent twice is saved once
-- (ROADMAP.md F-202d).
--
-- sales_lead_activities.entry_key: made by the page, once for each contact or note somebody
-- records. Sent again after a lost answer it saves nothing new, as note_key of the WhatsApp
-- notes (0253). A random id: it says nothing of a person, and is shown to nobody.
--
-- Only touches 0258's table, which nothing uses before its code. Idempotent. Must be on
-- production after 0258 and 0260 and BEFORE the deploy of its code: every read of a lead's
-- history selects the new column.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0262_sales_lead_entry_key.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code):
--   ALTER TABLE public.sales_lead_activities DROP COLUMN entry_key;

SET lock_timeout = '5s';

ALTER TABLE public.sales_lead_activities ADD COLUMN IF NOT EXISTS entry_key uuid;

ALTER TABLE public.sales_lead_activities
  DROP CONSTRAINT IF EXISTS sales_lead_activities_entry_key_check,
  ADD CONSTRAINT sales_lead_activities_entry_key_check CHECK (entry_key IS NULL OR kind IN ('call', 'whatsapp', 'email', 'meeting', 'note'));

CREATE UNIQUE INDEX IF NOT EXISTS sales_lead_activities_entry_key_idx ON public.sales_lead_activities (lead_id, entry_key) WHERE entry_key IS NOT NULL;

RESET lock_timeout;
