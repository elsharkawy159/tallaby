-- 0211 — the low-stock bell names its store (ROADMAP.md F-145h; docs/dashboard-ux-map.md B6).
--
-- 0125's notify_seller_low_stock wrote no store, so a low-stock row opened
-- through the store-less /products/inventory redirect (the selected store, not
-- necessarily the product's). This re-creates the function with one more key,
-- 'storeId' = the product's products.store_id. sellerNotificationHref
-- (@workspace/lib/notifications) already uses data.storeId when present, so
-- new rows open /stores/<id>/products/inventory?product=<id>.
--
-- Function body only: same signature, same dedupe key, no row changes, no
-- schema change (nothing for packages/db/src/drizzle/schema.ts). A product
-- with no store_id (pre-split rows) keeps writing no storeId (jsonb_strip_nulls),
-- and the old path still works for it. The callers (products_stock_movement,
-- product_variants_stock_movement; 0125/0138) wrap it in an EXCEPTION block, so
-- it never blocks a stock write. Idempotent: safe to run again.
--
-- Not applied anywhere. Apply on staging, then production with owner approval;
-- no deploy dependency either way.

CREATE OR REPLACE FUNCTION public.notify_seller_low_stock(
  p_seller_id uuid, p_product_id uuid, p_variant_id uuid, p_stock integer, p_threshold integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_name text;
  v_variant_title text;
BEGIN
  SELECT t.title INTO v_name
  FROM public.product_translations t
  WHERE t.product_id = p_product_id
  ORDER BY (t.locale = 'ar') DESC, t.created_at
  LIMIT 1;
  IF p_variant_id IS NOT NULL THEN
    SELECT v.title INTO v_variant_title FROM public.product_variants v WHERE v.id = p_variant_id;
  END IF;

  INSERT INTO public.seller_notifications (seller_id, type, data, dedupe_key)
  VALUES (
    p_seller_id,
    'low_stock',
    jsonb_strip_nulls(jsonb_build_object(
      'productId', p_product_id,
      'variantId', p_variant_id,
      'storeId', (SELECT p.store_id FROM public.products p WHERE p.id = p_product_id),
      'name', left(coalesce(v_name, ''), 120),
      'variantTitle', left(v_variant_title, 80),
      'stock', p_stock,
      'threshold', p_threshold
    )),
    'low_stock:' || coalesce(p_variant_id, p_product_id)::text || ':'
      || to_char(now() AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD')
  )
  ON CONFLICT (seller_id, dedupe_key) DO NOTHING;
END;
$fn$;

REVOKE ALL ON FUNCTION public.notify_seller_low_stock(uuid, uuid, uuid, integer, integer) FROM PUBLIC, anon, authenticated;
