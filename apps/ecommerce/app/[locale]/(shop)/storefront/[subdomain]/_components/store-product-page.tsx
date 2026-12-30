import type { ReactNode } from "react";
import { productPageOf, type SiteConfig } from "@workspace/store-sections/config";
import type { Product } from "@/components/product-page/product-page.types";
import type { ProductLocale } from "@/lib/product-translations";
import { storeCategoryOf, toProductDetail } from "@/lib/store-site/product-detail.lib";
import { getStorefrontCategories, type Storefront } from "@/lib/storefront.server";
import { getProductSizeChart } from "@/lib/store-site/size-chart.server";
import { getStorefrontBrands } from "@/lib/store-site/store-data.server";
import { storeHasTrustBadges } from "@/lib/store-site/store-apps.server";
import { StoreSitePage } from "./store-site";

/**
 * A product of this store drawn with the site's product page (template
 * product page spec §5.4): the page's sections, every product part reading
 * this product. The route wraps it in `ProductPageProvider`, which holds the
 * selected variant the interactive parts share. Null when the site has no
 * product page, or its theme's one can't sell this product (the route then
 * keeps today's layout).
 */
export async function StoreProductPage({
  store,
  site,
  locale,
  product,
}: {
  store: Storefront;
  site: SiteConfig;
  locale: string;
  product: Product;
}): Promise<ReactNode> {
  const page = productPageOf(site);
  if (!page) return null;
  // The breadcrumb links its category to the catalog filtered by it; a failed read only loses the link.
  // The Size chart app (F-92): the chart applied to this product or its store category, else null.
  // The seller's own brand links to its products when the store lists it (never throws: no list, no link).
  const [categories, sizeChart, brands, trustBadges] = await Promise.all([
    product.category
      ? getStorefrontCategories(store.id, store.storeId).catch((error) => {
          console.error("Store categories failed to load for the product page:", error);
          return [];
        })
      : [],
    getProductSizeChart(store.id, store.storeId, product),
    product.sellerBrand ? getStorefrontBrands(store.id, store.storeId) : [],
    // Apps › Trust badges (F-124j): the seller's lines, only while the app is installed.
    store.trustBadges.items.length > 0 ? storeHasTrustBadges(store.id, store.storeId) : false,
  ]);
  const detail = toProductDetail(product, locale as ProductLocale, {
    storeCategory: storeCategoryOf(product, categories),
    storeBrandIds: new Set(brands.map((brand) => brand.id)),
    storeDefault: store.defaultLocale,
  });
  return StoreSitePage({ store, site, page, locale, product: detail, sizeChart, trustBadges: trustBadges ? store.trustBadges.items : [] });
}
