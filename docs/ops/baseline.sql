-- Read-only numbers to compare before and after a step of jobs-runbook.md
-- (docs/plans/redis-bullmq.md §14). Run each on production, one week before and
-- one week after, on the same weekdays.

-- 1. Seconds from placing an order to its confirmation email.
--    2026-12-25: 165 emails, p50 1.15, p95 1.59, max 3.48.
SELECT count(*) AS emails,
       round((percentile_cont(0.5) WITHIN GROUP (ORDER BY s))::numeric, 2) AS p50,
       round((percentile_cont(0.95) WITHIN GROUP (ORDER BY s))::numeric, 2) AS p95,
       round(max(s)::numeric, 2) AS slowest
  FROM (SELECT extract(epoch FROM e.sent_at - o.created_at) AS s
          FROM email_deliveries e JOIN orders o ON o.id = e.reference_id
         WHERE e.email_type = 'order_confirmation' AND e.sent_at IS NOT NULL AND e.created_at > now() - interval '7 days') x;

-- 2. Orders whose customer typed an email but got no confirmation row.
--    2026-12-25: 1 of 99 in 30 days (it may be a mute or a setting).
SELECT count(*) AS orders,
       count(*) FILTER (WHERE NOT EXISTS (
         SELECT 1 FROM email_deliveries e WHERE e.email_type = 'order_confirmation' AND e.reference_id = o.id)) AS without_email
  FROM orders o
 WHERE o.created_at BETWEEN now() - interval '30 days' AND now() - interval '1 hour'
   AND NOT o.is_test AND o.metadata->>'notificationEmail' IS NOT NULL;

-- 3. After-order work by kind (after 0219).
SELECT kind, status, count(*) AS jobs, round(avg(attempts), 2) AS tries,
       round((percentile_cont(0.95) WITHIN GROUP (ORDER BY extract(epoch FROM finished_at - created_at)))::numeric, 1) AS p95_seconds
  FROM job_outbox WHERE created_at > now() - interval '7 days'
 GROUP BY 1, 2 ORDER BY 1, 2;

-- 4. Database time. Counters only grow: save the result and compare two of them.
SELECT left(regexp_replace(query, '\s+', ' ', 'g'), 100) AS query, calls,
       round((total_exec_time / 1000)::numeric) AS seconds, round(mean_exec_time::numeric, 2) AS mean_ms
  FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 25;

-- 5. Connections now. 2026-12-25: 31 of 90.
SELECT usename, state, count(*) FROM pg_stat_activity GROUP BY 1, 2 ORDER BY 3 DESC;
