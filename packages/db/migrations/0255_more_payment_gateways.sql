-- 0255_more_payment_gateways.sql: the seller's own XPay, PayTabs, Fawaterak, MyFatoorah or OPay
-- account as the store's payment gateway (ROADMAP.md F-209).
--
-- store_integrations.provider accepts 'xpay', 'paytabs', 'fawaterak', 'myfatoorah' and 'opay'.
-- As with paymob, kashier and easykash (0130, 0174): the keys live in credentials_encrypted,
-- config holds only public details, and the money goes straight to the seller's account.
--
-- The check is widened from its live definition, guarded. Additive and idempotent: no row
-- changes, and the code live today works with it. Apply BEFORE deploying the code that connects
-- these gateways (it writes these providers). Works before or after 0254.
--
-- Rollback (only while no row uses the new providers): drop store_integrations_provider_check
-- and add it again without the five names.

SET lock_timeout = '5s';

DO $$
DECLARE
  item text;
  def text;
BEGIN
  FOREACH item IN ARRAY ARRAY['xpay', 'paytabs', 'fawaterak', 'myfatoorah', 'opay'] LOOP
    SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint
      WHERE conname = 'store_integrations_provider_check' AND conrelid = 'public.store_integrations'::regclass;
    IF def IS NULL THEN
      RAISE EXCEPTION '0255: store_integrations_provider_check is missing; nothing changed';
    END IF;
    IF def NOT LIKE '%''' || item || '''%' THEN
      ALTER TABLE public.store_integrations DROP CONSTRAINT store_integrations_provider_check;
      EXECUTE 'ALTER TABLE public.store_integrations ADD CONSTRAINT store_integrations_provider_check ' ||
        regexp_replace(def, '\]', ', ''' || item || '''::text]');
    END IF;
  END LOOP;
END $$;
