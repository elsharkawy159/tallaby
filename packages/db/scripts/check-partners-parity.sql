-- Read-only: one row per referrer, to run before and after migrations 0242 and
-- 0243 (Tallaby Partners, F-202a). The four results must be equal, row by row
-- and to the piastre. Paste it into the Supabase SQL editor.
SELECT
  r.referrer_id,
  (SELECT count(*)::int FROM public.sellers s WHERE s.referred_by_seller_id = r.referrer_id) AS referrals,
  c.earned,
  c.reversed,
  p.paid,
  p.requested
FROM (
  SELECT referred_by_seller_id AS referrer_id FROM public.sellers WHERE referred_by_seller_id IS NOT NULL
  UNION
  SELECT referrer_seller_id FROM public.referral_commissions
  UNION
  SELECT referrer_seller_id FROM public.referral_payouts
) r
CROSS JOIN LATERAL (
  SELECT
    coalesce(sum(amount) FILTER (WHERE status = 'earned'), 0)::numeric(12,2) AS earned,
    coalesce(sum(amount) FILTER (WHERE status = 'reversed'), 0)::numeric(12,2) AS reversed
  FROM public.referral_commissions WHERE referrer_seller_id = r.referrer_id
) c
CROSS JOIN LATERAL (
  SELECT
    coalesce(sum(amount) FILTER (WHERE status = 'paid'), 0)::numeric(12,2) AS paid,
    coalesce(sum(amount) FILTER (WHERE status = 'requested'), 0)::numeric(12,2) AS requested
  FROM public.referral_payouts WHERE referrer_seller_id = r.referrer_id
) p
ORDER BY r.referrer_id;
