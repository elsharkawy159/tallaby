-- 0213: a custom domain can't be mytallaby.com or under it.
--
-- Storefronts move from <sub>.tallaby.com to <sub>.mytallaby.com, the store
-- root (owner request 2026-12-16; NEXT_PUBLIC_STORE_ROOT_DOMAIN). 0048's
-- seller_custom_domains_domain_format already bans tallaby.com and
-- %.tallaby.com; this re-creates it with the same rules plus mytallaby.com and
-- %.mytallaby.com, matching validateCustomDomain in
-- packages/lib/src/storefront/index.ts.
--
-- Constraint only, no row changes, idempotent. Guarded: aborts before any
-- change if an existing row would break the new rule. No deploy dependency:
-- the app already refuses these domains.

BEGIN;

DO $$
DECLARE
  bad_count integer;
BEGIN
  SELECT count(*) INTO bad_count
  FROM public.seller_custom_domains
  WHERE domain = 'mytallaby.com' OR domain LIKE '%.mytallaby.com';
  IF bad_count > 0 THEN
    RAISE EXCEPTION '0213: % seller_custom_domains row(s) use mytallaby.com or a subdomain of it; remove them first', bad_count;
  END IF;
END $$;

ALTER TABLE public.seller_custom_domains DROP CONSTRAINT IF EXISTS seller_custom_domains_domain_format;
ALTER TABLE public.seller_custom_domains ADD CONSTRAINT seller_custom_domains_domain_format CHECK (
  length(domain) <= 253
  AND domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{1,59})$'
  AND domain NOT LIKE 'www.%'
  AND domain <> 'tallaby.com'
  AND domain NOT LIKE '%.tallaby.com'
  AND domain <> 'mytallaby.com'
  AND domain NOT LIKE '%.mytallaby.com'
) NOT VALID;
ALTER TABLE public.seller_custom_domains VALIDATE CONSTRAINT seller_custom_domains_domain_format;

COMMIT;
