import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isTemplatePage, templatePageOf } from "@workspace/store-sections/config";
import { storeLocalePrefix } from "@workspace/lib/storefront";
import { getTranslations } from "next-intl/server";
import { getStorefrontSite } from "@/lib/store-site/preview.server";
import { storePageFallback } from "@/lib/store-site/store-policy.lib";
import { loadStorePolicyText } from "@/lib/store-site/store-policy.server";
import { isSubdomainOfflineForRequest, STORE_OFFLINE_METADATA } from "@/lib/store-site/offline.server";
import { resolveStorefront } from "@/lib/storefront.server";
import { storePageMetadata } from "@/lib/store-seo/store-seo.lib";
import { withSeoLanguages } from "@/lib/storefront-languages.server";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import { StorePolicyPage } from "../../_components/store-policy-page";
import { StoreBrandsPage } from "../../_components/store-brands-page";
import { getStorefrontBrands } from "@/lib/store-site/store-data.server";
import { readRenderSwitch } from "@/lib/platform-switches.server";
import { resolveStoreCategories } from "@/lib/store-site/catalog.server";
import { STORE_BRANDS_SLUG } from "@/lib/store-site/store-brands.lib";
import { StoreSitePage, StoreTemplatePage } from "../../_components/store-site";

/** The theme's page listing every category (F-148). A seller's own page with this slug wins. */
const STORE_CATEGORIES_SLUG = "categories";

type StorePageProps = {
  params: Promise<{ locale: string; subdomain: string; pageSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

/**
 * A builder page of this store, e.g. /about (PLAN.md P5-01b). Only published
 * pages exist here. Without one, footer links stay on the store (F-46): a
 * policy or contact page shows the store's details, and /about and /faq go to
 * its home, and /brands lists the store's brands (owner, 2026-12-02). Anything else is this store's 404: no store page leaves for
 * tallaby.com (owner, 2026-11-03).
 */
async function resolvePage(locale: string, subdomain: string, pageSlug: string) {
  const store = await resolveStorefront(subdomain);
  // In preview (P4-08) this is the verified draft, so unpublished pages open too.
  const { site, preview } = await getStorefrontSite(store.id, store.storeId, store.subdomain);
  const page = site?.pages.find((p) => p.slug === pageSlug && !p.isHome);
  // The product page is a template for /products/{slug}, never a page of its own.
  if (page && isTemplatePage(page)) notFound();
  if (!site || !page) {
    const prefix = storeLocalePrefix(locale, store.defaultLocale);
    // The brands page (owner, 2026-12-02): a seller's own "brands" page wins; a store
    // without a builder site has no /products either, so it goes home, its catalog.
    if (pageSlug === STORE_BRANDS_SLUG) {
      if (!site) redirect(prefix || "/");
      return { store, brands: true, preview, policy: null } as const;
    }
    // Known before anything streams, so a store without it answers a real 404.
    if (pageSlug === STORE_CATEGORIES_SLUG && site?.theme && templatePageOf(site, "list-collections") && (await readRenderSwitch("theme_files"))) {
      return { store, site, categories: true, preview, policy: null } as const;
    }
    const fallback = storePageFallback(pageSlug);
    if (fallback === "home") redirect(prefix || "/");
    if (fallback) return { store, policy: fallback.policy, preview } as const;
    notFound();
  }
  return { store, site, page, preview, policy: null } as const;
}

export async function generateMetadata({ params }: StorePageProps): Promise<Metadata> {
  const { locale, subdomain, pageSlug } = await params;
  if (await isSubdomainOfflineForRequest(subdomain)) return STORE_OFFLINE_METADATA;
  const resolved = await resolvePage(locale, subdomain, pageSlug);
  const { store, preview } = resolved;
  const paths = `/${pageSlug}`;
  if (resolved.policy) {
    const t = await getTranslations("storefront.policy");
    const text = await loadStorePolicyText(store.id, resolved.policy);
    return storePageMetadata(await withSeoLanguages(store), locale, {
      paths,
      // The store layout's title template adds the store's name.
      title: t(`${resolved.policy}.title`),
      // Nothing of the seller's own to rank, so only their written text is indexed.
      noindex: Boolean(preview) || (!text && resolved.policy !== "contact"),
    });
  }
  if ("brands" in resolved) {
    const [t, brands] = await Promise.all([
      getTranslations({ locale, namespace: "storefront" }),
      getStorefrontBrands(store.id, store.storeId),
    ]);
    return storePageMetadata(await withSeoLanguages(store), locale, {
      paths,
      title: t("brandsHeading"),
      description: t("brandsMetaDescription", { store: store.displayName }),
      // An empty list has nothing to rank.
      noindex: Boolean(preview) || brands.length === 0,
    });
  }
  if ("categories" in resolved) {
    const t = await getTranslations({ locale, namespace: "storefront" });
    return storePageMetadata(await withSeoLanguages(store), locale, {
      paths,
      title: t("categoriesHeading"),
      description: t("categoriesMetaDescription", { store: store.displayName }),
      noindex: Boolean(preview),
    });
  }
  const { page } = resolved;
  return storePageMetadata(await withSeoLanguages(store), locale, {
    paths,
    title: page.seo.title || page.name,
    description: page.seo.description,
    image: page.seo.ogImage ? getPublicUrl(page.seo.ogImage, "sellers") : null,
    // Only ever adds a noindex, so the layout's store-wide one (P5-04) stays. Previews are never indexed (P4-08).
    noindex: Boolean(preview) || page.seo.noindex,
    // Its own keywords; without them the store keywords of the layout stay.
    keywords: page.seo.keywords,
  });
}

export default async function StoreBuilderPage({ params, searchParams }: StorePageProps) {
  const { locale, subdomain, pageSlug } = await params;
  const { page: pageParam } = await searchParams;
  // Website offline: the layout shows the offline page; no marketplace redirect.
  if (await isSubdomainOfflineForRequest(subdomain)) return null;
  const resolved = await resolvePage(locale, subdomain, pageSlug);
  if (resolved.policy) {
    const text = await loadStorePolicyText(resolved.store.id, resolved.policy);
    return <StorePolicyPage store={resolved.store} kind={resolved.policy} text={text} />;
  }
  if ("brands" in resolved) {
    const brands = await getStorefrontBrands(resolved.store.id, resolved.store.storeId);
    return <StoreBrandsPage brands={brands} locale={locale} storeDefault={resolved.store.defaultLocale} />;
  }
  if ("categories" in resolved) {
    const { store, site } = resolved;
    const [t, categories] = await Promise.all([getTranslations({ locale, namespace: "storefront" }), resolveStoreCategories(store.id, store.storeId, locale, store.defaultLocale)]);
    const themed = await StoreTemplatePage({ store, site, locale, kind: "list-collections", path: `/${STORE_CATEGORIES_SLUG}`, info: { title: t("categoriesHeading"), categories } });
    return themed ?? notFound();
  }
  const { store, site, page } = resolved;
  if (!page) notFound();
  // Paginated product lists show page `?page=N`.
  const productPage = Math.max(1, Math.floor(Number(Array.isArray(pageParam) ? pageParam[0] : pageParam) || 1));
  return <StoreSitePage store={store} site={site} page={page} locale={locale} productPage={productPage} />;
}
