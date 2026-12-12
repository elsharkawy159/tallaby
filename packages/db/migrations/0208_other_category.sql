-- 0208: a neutral top-level "Other" Tallaby category (owner, 2026-12-13).
--
-- `products.category_id` is required, and when a store category has no close
-- Tallaby match the code files the product under a catch-all without asking.
-- With no neutral one, the old name-based pick found "Other Pet Supplies"
-- (مستلزمات حيوانات أخرى) first, so hundreds of products (power tools,
-- jewellery, food…) were filed as pet supplies. The code now prefers the slug
-- `other` (CATCH_ALL_CATEGORY_SLUGS in the dashboard's add-product.lib.ts),
-- and `digital-other` (0191) for digital products.
--
-- Additive and idempotent: inserts one physical leaf at the top level only
-- when no category has the slug `other`. No other row changes.

INSERT INTO public.categories (name, name_ar, slug, level, parent_id, product_kind)
SELECT 'Other', 'أخرى', 'other', 0, NULL, 'physical'
WHERE NOT EXISTS (SELECT 1 FROM public.categories WHERE slug = 'other');
