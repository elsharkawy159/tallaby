-- 0263_sales_request_end.sql: how a request for a merchant ends (ROADMAP.md F-202d).
--
--   1. sales_merchant_requests.answer stays when a merchant who deleted their account is
--      forgotten: an answer that vanished told the employee that the merchant was on Tallaby.
--      What the employee typed is emptied as before, and the answer with it 90 days after the
--      decision.
--   2. sales_merchant_requests.state 'expired': nobody decided in 180 days. `decided_at` is when
--      the daily run closed it, `decided_by` stays NULL, and its texts are empty.
--   3. sales_case_decisions.reason can be NULL: emptied with the data of a merchant who deleted
--      their account.
--
-- Only touches the two tables of 0261, which nothing uses before its code, and only loosens
-- their checks. Idempotent. Must be on production after 0261 and BEFORE the deploy of its code:
-- the daily run and every deletion of a merchant's account write what 0261 refuses. If 0261 is
-- ever run again, nothing has to be repeated: it only makes an index again that isn't needed.
--
-- Run it as ONE transaction:
--   psql -1 -v ON_ERROR_STOP=1 -f 0263_sales_request_end.sql
-- or as one query in a SQL editor.
--
-- Rollback (only while no app runs its code): the checks of 0261, after
--   UPDATE public.sales_merchant_requests SET answer = NULL WHERE forgotten_at IS NOT NULL;
--   DELETE FROM public.sales_merchant_requests WHERE state = 'expired';
--   UPDATE public.sales_case_decisions SET reason = '---' WHERE reason IS NULL;

SET lock_timeout = '5s';

ALTER TABLE public.sales_merchant_requests
  DROP CONSTRAINT IF EXISTS sales_merchant_requests_state_check,
  ADD CONSTRAINT sales_merchant_requests_state_check CHECK (state IN ('open', 'given', 'refused', 'expired')),
  DROP CONSTRAINT IF EXISTS sales_merchant_requests_decided_check,
  ADD CONSTRAINT sales_merchant_requests_decided_check CHECK (
    (state = 'open') = (decided_at IS NULL) AND (state IN ('given', 'refused')) = (decided_by IS NOT NULL)
    AND (state <> 'given' OR merchant_account_id IS NOT NULL)),
  DROP CONSTRAINT IF EXISTS sales_merchant_requests_texts_check,
  ADD CONSTRAINT sales_merchant_requests_texts_check CHECK (
    CASE WHEN forgotten_at IS NULL
      THEN merchant IS NOT NULL AND reason IS NOT NULL AND state <> 'expired' AND (answer IS NOT NULL) = (state <> 'open')
      ELSE num_nonnulls(merchant, reason, merchant_key) = 0 AND (answer IS NULL OR state IN ('given', 'refused')) END);

-- What still has to be emptied by its age: also the answer that outlived the other texts.
DROP INDEX IF EXISTS public.sales_merchant_requests_decided_idx;
CREATE INDEX IF NOT EXISTS sales_merchant_requests_texts_idx ON public.sales_merchant_requests (decided_at)
  WHERE decided_at IS NOT NULL AND (forgotten_at IS NULL OR answer IS NOT NULL);

ALTER TABLE public.sales_case_decisions ALTER COLUMN reason DROP NOT NULL;

RESET lock_timeout;
