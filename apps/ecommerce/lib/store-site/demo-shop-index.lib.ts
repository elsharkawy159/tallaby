/**
 * A theme's demo store as the /products page reads a real one (F-154g), for
 * the theme gallery's preview: the filter index, the categories and a page of
 * products. Only what the demo store holds: it has no brands and no colours,
 * and its options are sizes (`TemplateDemo.variants`). Pure, no database.
 */
import type { TemplateDemo } from "@workspace/store-sections/templates";
import type { StoreQuery } from "@/components/store-page/store-products";
import type { StorefrontCategory } from "@/lib/storefront.server";
import type { CatalogPage } from "./catalog-page.server";
import { NO_SHOP_FILTERS, inStoreCategory, shopFilterCount, shopListing, sizeKey, type ShopIndex, type ShopListing } from "./shop-filters.lib";

export function demoShopIndex(demo: TemplateDemo, locale: "ar" | "en"): ShopIndex {
  const sizes = new Map<string, { label: string }>();
  const rows = demo.products.map((p) => ({
    id: p.id,
    price: p.price,
    onSale: p.price !== null && p.compareAtPrice !== null && p.compareAtPrice > p.price,
    // Made up for the cards and always high: a rating filter would list everything.
    rating: null,
    inStock: p.inStock,
    brandId: null,
    sellerCategoryId: p.categoryId,
    categoryId: null,
    variants: (p.variants ?? []).map((size) => {
      const key = sizeKey(size.en || size.ar);
      if (!sizes.has(key)) sizes.set(key, { label: size[locale] || size.ar });
      return { colors: [], sizes: [key], inStock: p.inStock };
    }),
  }));
  return { rows, colors: {}, sizes: Object.fromEntries(sizes) };
}

/** The demo store's categories that have products, with their real counts. */
export function demoShopCategories(demo: TemplateDemo): StorefrontCategory[] {
  return demo.categories.flatMap((c) => {
    const productCount = demo.products.filter((p) => p.categoryId === c.id).length;
    if (!productCount) return [];
    return [{ key: c.id, sellerCategoryId: c.id, sourceCategoryId: null, name: c.name.en, nameAr: c.name.ar, productCount, categoryIds: [], parentKey: null, childKeys: [], coverImage: c.image }];
  });
}

/** One page of the demo store's products (`TemplateDemo` products) and the filters to offer with it. */
export function demoShopCatalog(demo: TemplateDemo, locale: "ar" | "en", query: StoreQuery, pageSize: number): { page: CatalogPage; listing: ShopListing } {
  const index = demoShopIndex(demo, locale);
  const needle = query.search?.toLowerCase();
  const found = new Set(demo.products.filter((p) => !needle || [p.title.ar, p.title.en].some((title) => title?.toLowerCase().includes(needle))).map((p) => p.id));
  const category = query.category ? { sellerCategoryId: query.category, sourceCategoryId: null, categoryIds: [], children: [] } : null;
  const rows = index.rows.filter((row) => found.has(row.id) && (!category || inStoreCategory(row, category)));
  const listing = shopListing(index, rows, { ...(query.filters ?? NO_SHOP_FILTERS), brands: [] });
  const listed = new Set(listing.ids ?? rows.map((row) => row.id));
  const products = demo.products.filter((p) => listed.has(p.id));
  return {
    listing,
    page: {
      products: products.slice((query.page - 1) * pageSize, query.page * pageSize),
      total: products.length,
      query: { ...query, brand: undefined, filters: shopFilterCount(listing.applied) ? listing.applied : undefined },
    },
  };
}
