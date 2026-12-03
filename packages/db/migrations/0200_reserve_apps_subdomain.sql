-- Reserve the app store's subdomain, apps.tallaby.com (ROADMAP.md F-124).
-- Keep the full 0197 list and mirror packages/lib/src/storefront/index.ts.
-- Apply after 0197: each of them replaces the whole list.
-- Changing a CHECK's function does not revalidate existing rows. Abort if
-- the name is already in use. Hold writes until the function is replaced
-- so no seller, store or redirect can claim one after the guard checks it.
-- Idempotent. Apply on staging, then production with owner approval.

DO $migration$
DECLARE
  hits text;
BEGIN
  LOCK TABLE public.sellers, public.stores, public.seller_subdomain_redirects
    IN SHARE ROW EXCLUSIVE MODE;

  SELECT string_agg(src || ': ' || subdomain, ', ' ORDER BY src, subdomain)
    INTO hits
  FROM (
    SELECT 'sellers ' || id::text AS src, subdomain
      FROM public.sellers WHERE lower(subdomain) = 'apps'
    UNION ALL
    SELECT 'stores ' || id::text, subdomain
      FROM public.stores WHERE lower(subdomain) = 'apps'
    UNION ALL
    SELECT 'seller_subdomain_redirects (seller ' || seller_id::text || ')', subdomain
      FROM public.seller_subdomain_redirects WHERE lower(subdomain) = 'apps'
  ) claims;

  IF hits IS NOT NULL THEN
    RAISE EXCEPTION '0200: reserved subdomain already in use (%); move it first', hits;
  END IF;

  CREATE OR REPLACE FUNCTION public.is_reserved_subdomain(sub text)
  RETURNS boolean
  LANGUAGE sql
  IMMUTABLE
  AS $reserved$
    SELECT sub = ANY (ARRAY[
      'www', 'api', 'app', 'admin', 'dashboard', 'seller', 'sellers', 'shipping',
      'driver', 'drivers', 'store', 'stores', 'shop', 'shops', 'mail', 'email',
      'smtp', 'imap', 'pop', 'ftp', 'cdn', 'static', 'assets', 'media', 'img',
      'images', 'files', 'blog', 'help', 'support', 'docs', 'status', 'auth',
      'login', 'account', 'accounts', 'checkout', 'cart', 'pay', 'payment',
      'payments', 'billing', 'affiliate', 'affiliates', 'dev', 'staging', 'test',
      'preview', 'beta', 'demo', 'ns1', 'ns2', 'tallaby',
      'glow', 'souq', 'souk', 'theme', 'themes', 'apps'
    ]);
  $reserved$;
END $migration$;
