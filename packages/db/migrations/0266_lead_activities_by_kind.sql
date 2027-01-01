-- 0266_lead_activities_by_kind.sql: a manager's month without reading every lead's history
-- (ROADMAP.md F-202d).
--
-- An index on the kind and the time of what happened to leads. A manager's team page asks for
-- the leads given and contacted in one month; without it, it reads the whole table twice.
--
-- Changes no row. Idempotent. Needs 0258. Nothing breaks without it, the pages are only slower,
-- so it may also come after the deploy of its code. Writes to sales_lead_activities wait while
-- it is built: about a second for 1,000,000 rows.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0266_lead_activities_by_kind.sql
-- or as one query in a SQL editor.
--
-- Rollback, at any time:
--   DROP INDEX public.sales_lead_activities_kind_idx;

SET lock_timeout = '5s';

CREATE INDEX IF NOT EXISTS sales_lead_activities_kind_idx ON public.sales_lead_activities (kind, created_at);

RESET lock_timeout;
