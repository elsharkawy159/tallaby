-- 0257_shipblu.sql: the seller's own ShipBlu account as a shipping company (ROADMAP.md F-210).
--
-- store_integrations.provider accepts 'shipblu'. As with bosta (0106): the key lives in
-- credentials_encrypted, config holds only public details. Its shipments use the carrier
-- columns and shipment_carrier_events that 0106 made.
--
-- The check is widened from its live definition, guarded. Additive and idempotent: no row
-- changes, and the code live today works with it. Apply BEFORE deploying the code that connects
-- ShipBlu (it writes this provider). Works before or after 0254 to 0256.
--
-- Rollback (only while no row uses it): drop store_integrations_provider_check and add it
-- again without 'shipblu'.

SET lock_timeout = '5s';

DO $$
DECLARE
  def text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint
    WHERE conname = 'store_integrations_provider_check' AND conrelid = 'public.store_integrations'::regclass;
  IF def IS NULL THEN
    RAISE EXCEPTION '0257: store_integrations_provider_check is missing; nothing changed';
  END IF;
  IF def NOT LIKE '%''shipblu''%' THEN
    ALTER TABLE public.store_integrations DROP CONSTRAINT store_integrations_provider_check;
    EXECUTE 'ALTER TABLE public.store_integrations ADD CONSTRAINT store_integrations_provider_check ' ||
      regexp_replace(def, '\]', ', ''shipblu''::text]');
  END IF;
END $$;
