import type { Metadata } from "next";
import { parseProductPageOptions } from "@workspace/lib/products/page-options";
import { cacheProfiles, createCachedQuery, productTags, storeTags } from "@workspace/cache";
import { notFound } from "next/navigation";
import { storeUrl } from "@workspace/lib/storefront";
import { getTranslations } from "next-intl/server";
import { ChevronLeft } from "lucide-react";
import { productPageOf } from "@workspace/store-sections/config";
import { cn } from "@workspace/ui/lib/utils";
import { socialShareImage } from "@/lib/metadata";
import { getProductBySlug } from "@/actions/products";
import { Link } from "@/i18n/navigation";
import { getProductIdBySlug, getProductIdBySlugInChain, getProductSlugForLocaleStrict, type ProductLocale } from "@/lib/product-translations";
import { isStoreLanguage, type StoreLanguage } from "@workspace/lib/i18n/store-languages";
import { resolveStorefront } from "@/lib/storefront.server";
import { readRenderSwitch as isSwitchOn } from "@/lib/platform-switches.server";
import { isSubdomainOfflineForRequest, STORE_OFFLINE_METADATA } from "@/lib/store-site/offline.server";
import { storeIndexLocales, storePageMetadata } from "@/lib/store-seo/store-seo.lib";
import { withSeoLanguages } from "@/lib/storefront-languages.server";
import { getStorefrontSite } from "@/lib/store-site/preview.server";
import { getDefaultProductVariant } from "@/lib/product-variants";
import { MetaViewContent } from "@/components/meta/meta-view-content.client";
import { ProductDisplay } from "@/components/product-page/product-display.client";
import { ProductContent } from "@/components/product-page/product-content";
import { ProductTabsWrapper } from "@/components/product-page/product-tabs-wrapper.client";
import { ProductPageDeepLink, ProductPageProvider } from "@/components/product-page/product-page-provider.client";
import { productPricing } from "@/components/product-page/product-page.lib";
import { ProductStructuredData } from "@/components/product-page/product-structured-data";
import type { Product } from "@/components/product-page/product-page.types";
import { StoreProductPage } from "../../_components/store-product-page";
import s from "../../storefront.module.css";

type StorefrontProductPageProps = {
  params: Promise<{ locale: string; subdomain: string; slug: string }>;
};

/**
 * The product's path in each language with a real translation, under the rule
 * the sitemap lists it: slugs differ per language, and a slug another product of
 * this seller holds would open that product. A page opened through the other
 * language's slug names the real one as canonical, so a product has one URL per language.
 */
/**
 * Cached per seller and store (every product write bumps `productTags.seller`
 * and the product's `productTags.store`), with the catalog-split switch in the
 * key (F-87c): it runs in the metadata of every product page view and is up to
 * six slug queries.
 */
const storeProductPaths = createCachedQuery({
  name: "storefront:product-paths:v3",
  ttl: cacheProfiles.detail,
  tags: (sellerId: string, storeId: string, _productId: string, _slug: string, _locale: string, _catalogSplit: boolean, _extraLanguages: readonly string[]) => [
    productTags.seller(sellerId),
    productTags.store(sellerId, storeId),
    storeTags.catalog(sellerId, storeId),
  ],
  query: loadStoreProductPaths,
});

/**
 * `extraLanguages`: the store's routed languages besides Arabic and English
 * (F-144a). One gets a path only with its own translation row whose slug
 * opens this very product (an exact lookup, no fallback), so an untranslated
 * product never claims that language in hreflang.
 */
async function loadStoreProductPaths(
  sellerId: string,
  storeId: string,
  productId: string,
  slug: string,
  locale: string,
  catalogSplit: boolean,
  extraLanguages: readonly string[],
) {
  const paths: Partial<Record<StoreLanguage, string>> = {};
  const scope = { sellerId, storeId, catalogSplit };
  await Promise.all([
    ...(["ar", "en"] as const).map(async (l) => {
      const own = await getProductSlugForLocaleStrict(productId, l);
      if (own && (await getProductIdBySlug(own, l, scope)) === productId) paths[l] = `/products/${encodeURIComponent(own)}`;
    }),
    ...extraLanguages.filter(isStoreLanguage).map(async (l) => {
      const own = await getProductSlugForLocaleStrict(productId, l);
      if (own && (await getProductIdBySlugInChain(own, [l], scope)) === productId) paths[l] = `/products/${encodeURIComponent(own)}`;
    }),
  ]);
  return Object.keys(paths).length ? paths : { [locale === "en" ? "en" : "ar"]: `/products/${slug}` };
}

/**
 * Only this store's products open inside its storefront: the slug is looked up
 * in the store behind this host (the subdomain proxy.ts took from the request
 * host), as slugs repeat across sellers, and `getProductBySlug` returns only a
 * product the store shows (`productInStore`, scope `shown`: its picks in
 * selected catalog mode (D24), its own products after the catalog split). A slug
 * the store doesn't show (an old link, another seller's or store's product) is
 * the store's own 404 (owner, 2026-12-29; F-185e), with a real 404 status for
 * everyone (proxy.ts). A failed read is an error, never a 404: Google drops a
 * product that answers 404.
 */
async function resolveStoreProduct(locale: string, subdomain: string, slug: string) {
  const store = await resolveStorefront(subdomain);
  // Another store language (F-144a) falls back to the store's default language, then English and Arabic.
  const result = await getProductBySlug(store.id, store.storeId, slug, locale, store.defaultLocale);
  const product = result.success ? (result.data as Product | undefined) : undefined;

  if (!result.success && result.error !== "Product not found") throw new Error(`Store product read failed: ${result.error}`);
  if (!product || product.sellerId !== store.id) notFound();
  return { store, product };
}

export async function generateMetadata({
  params,
}: StorefrontProductPageProps): Promise<Metadata> {
  const { locale, subdomain, slug } = await params;
  if (await isSubdomainOfflineForRequest(subdomain)) return STORE_OFFLINE_METADATA;
  const { store, product } = await resolveStoreProduct(locale, subdomain, slug);
  const firstImage = (product.images as string[] | undefined)?.find((i) => i?.trim());
  // Seller-entered SEO (dashboard product form) wins over the name and short description.
  const seo = (product as { seo?: { metaTitle?: string; metaDescription?: string; metaKeywords?: string[] } }).seo;
  const keywords = seo?.metaKeywords?.filter((k) => typeof k === "string" && k.trim());

  const seoStore = await withSeoLanguages(store);
  return {
    // The store's own page is the real copy: there are no marketplace product pages.
    ...storePageMetadata(seoStore, locale, {
      paths: await storeProductPaths(
        store.id,
        store.storeId,
        product.id,
        slug,
        locale,
        await isSwitchOn("stores_catalog_split"),
        storeIndexLocales(store.supportedLocales, seoStore.readyLanguages).filter((l) => l !== "ar" && l !== "en"),
      ),
      title: seo?.metaTitle?.trim() || product.title,
      description: seo?.metaDescription?.trim() || product.description,
      // The first product photo, cropped to the 1200×630 share card on this store's own host; else the store's share image.
      image: firstImage ? socialShareImage(firstImage, storeUrl(store.subdomain, store.customDomain)) : null,
      imageAlt: firstImage ? product.title : undefined,
      // The price shown on load (default variant, else the product), in the store's currency.
      price: { amount: productPricing(product, getDefaultProductVariant(product.productVariants)).price, currency: store.currency },
    }),
    ...(keywords?.length ? { keywords } : {}),
  };
}

export default async function StorefrontProductPage({ params }: StorefrontProductPageProps) {
  const { locale, subdomain, slug } = await params;
  // Website offline: the layout shows the offline page instead.
  if (await isSubdomainOfflineForRequest(subdomain)) return null;
  const [{ store, product }, t, tBreadcrumb] = await Promise.all([
    resolveStoreProduct(locale, subdomain, slug),
    getTranslations("storefront"),
    getTranslations("breadcrumb"),
  ]);

  // The site's own product page (spec §5.4): the published site, or the
  // verified draft in a builder preview, as every other store page.
  const { site } = await getStorefrontSite(store.id, store.storeId, store.subdomain);
  // A theme's own page that can't sell this product gives null: the fixed layout below draws it.
  const page = site && productPageOf(site) ? await StoreProductPage({ store, site, locale, product }) : null;
  if (site && page) {
    // ViewContent carries the price shown on load: the default variant's, else the product's.
    const { price } = productPricing(product, getDefaultProductVariant(product.productVariants));
    return (
      <ProductPageProvider product={product} showSku={store.showSku}>
        <ProductStructuredData
          product={product}
          locale={locale as ProductLocale}
          homeLabel={tBreadcrumb("home")}
          store={store}
        />
        <MetaViewContent productId={product.id} value={price} />
        <ProductPageDeepLink />
        {/* "Hide the header on the product page" (F-128b): the header is the layout's, so the page hides it. */}
        {parseProductPageOptions(product.pageOptions)?.hideHeader && <style>{"[data-sf-header]{display:none}"}</style>}
        {page}
      </ProductPageProvider>
    );
  }

  return (
    <>
      <ProductStructuredData
        product={product}
        locale={locale as ProductLocale}
        homeLabel={tBreadcrumb("home")}
        store={store}
      />
      <div className={cn(s.wrap, "pt-6 pb-10")}>
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1 text-sm font-medium text-(--sf-muted) hover:text-(--sf-ink)"
        >
          <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
          {t("backToStore", { store: store.displayName })}
        </Link>
        <ProductDisplay product={product} />
      </div>
      <ProductContent html={product.content} dir={locale === "ar" ? "rtl" : "ltr"} />
      <ProductTabsWrapper product={product} />
    </>
  );
}
