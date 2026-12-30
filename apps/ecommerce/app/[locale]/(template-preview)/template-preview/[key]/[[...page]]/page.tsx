import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ShoppingCart } from "lucide-react";
import { DEFAULT_CURRENCY, formatPricePlain } from "@workspace/lib";
import { taxonomyName } from "@workspace/lib/i18n/taxonomy-name";
import { shopFiltersLayout } from "@workspace/lib/stores/shop-filters";
import { isProductPage, type SectionInstance, type SiteConfig, isTemplatePage } from "@workspace/store-sections";
import { catalogSection } from "@workspace/store-sections/catalog-section";
import {
  AddToCartLookStill,
  PageStyles,
  usesKitGutter,
  SITE_ROOT_CLASS,
  SectionRenderer,
  SiteBottomNav,
  SiteTheme,
  catalogRows,
  codeNodesSection,
  collectCatalogQueries,
  drawChrome,
  flushHeaderOnMobile,
  storeSectionRegistry,
  type ProductDetail,
  type RenderContext,
} from "@workspace/store-sections/render";
import { codeNodeRenderer, codePageCss } from "@workspace/store-sections/code-render";
import { CarouselRuntime, MotionRuntime, PhotoToolsRuntime } from "@workspace/store-sections/client";
import { demoProductSummaries, getCodeTemplate, landingHome, prepareTemplateForStore, resolveDemoCatalog, templateDemoProduct, templateFormNeeds, type TemplateDemo, type TemplateMeta } from "@workspace/store-sections/templates";
import { themeDemoGuarded } from "@workspace/lib/store-sites/theme-demo/server";
import { starterPreviewForm } from "@workspace/lib/store-forms/starter";
import { cn, getPublicUrl } from "@workspace/ui/lib/utils";
import { STORE_PAGE_SIZE, type StoreQuery } from "@/components/store-page/store-products";
import { routing } from "@/i18n/routing";
import { templateFrameSrc } from "@/lib/marketing/templates.lib";
import { PREVIEW_CATALOG_SLUG, previewLinkTarget, withPreviewParams } from "@/lib/marketing/template-preview-links.lib";
import { optimizeStoreImage } from "@/lib/store-site/optimize-image.lib";
import { getTemplatePreview } from "@/lib/marketing/templates.server";
import { demoShopCatalog, demoShopCategories } from "@/lib/store-site/demo-shop-index.lib";
import { parseShopFilters, shopFilterCount } from "@/lib/store-site/shop-filters.lib";
import type { StorefrontCategory } from "@/lib/storefront.server";
import { ShopCatalogView, type CatalogColumnCount } from "../../../../(shop)/storefront/[subdomain]/_components/shop-catalog";
import { storeFontVariables, storefrontFont } from "../../../../(shop)/storefront/[subdomain]/_components/storefront-font";
import s from "../../../../(shop)/storefront/[subdomain]/storefront.module.css";
import { FrameGuard } from "./frame-guard.client";

// Drawn from the URL's query, with a real 404 for an unknown template or
// page: allowed to block (a never-indexed gallery frame, no shell to gain).
export const instant = false;

type Props = {
  params: Promise<{ locale: string; key: string; page?: string[] }>;
  /** `thumb`, `edition`, `home`, `product`, and on the catalog a store's /products address (`category`, `search`, the filters, `page`). */
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100) || undefined;

/**
 * One page of an active template, drawn with its demo store, for the
 * tallaby.com gallery: card thumbnails (`?thumb=1`: the top of the home
 * page) and the template page's stage. Read-only; the config and meta (demo
 * store, page names) are global admin-authored data from the database,
 * never a seller's.
 *
 * `?edition=<nicheId>` draws the template with that niche's edition (niche
 * editions, ROADMAP F-90): its catalog, photos, copy, product stage and
 * product page. An unknown niche, a pack not approved on this template and a
 * template that takes no editions all draw the template as it is, silently
 * (`getTemplatePreview`). Never indexed (the layout's robots).
 *
 * `?home=landing` draws the home the AI Store Builder gives a one-product
 * store on this template (`landingHome`, ROADMAP F-158h).
 *
 * It opens only in a frame on one of our own pages (F-122j; proxy.ts asks
 * `themeDemoGate`), where it can be browsed like a store (owner, 2026-11-12):
 * product links open the product page with that product (`?product=`), and
 * "all products", category and search links open a catalog page
 * (`/products?category=&search=`) with the filters and the template's own
 * product card, as a live store's /products (`PreviewCatalog`).
 */
export default async function TemplatePreviewFrame({ params, searchParams }: Props) {
  const [{ locale: routeLocale, key, page: pageParam }, query] = await Promise.all([params, searchParams]);
  const { thumb } = query;
  const editionParam = query.edition;
  if ((pageParam?.length ?? 0) > 1) notFound();
  const preview = await getTemplatePreview(key, typeof editionParam === "string" ? editionParam : null);
  if (!preview) notFound();
  // `edition` is what was drawn (null after a fallback), so the page's own links never carry a bad value.
  const { config: stored, meta, edition } = preview;
  // Its ready-made forms (newsletter, contact) bound as "Use template" binds them, so
  // sections holding one show here too (a section with an unbound form is hidden).
  const formIds = Object.fromEntries(templateFormNeeds(stored).map((kind) => [kind, `preview-${kind}`]));
  const site = Object.keys(formIds).length ? prepareTemplateForStore(stored, { defaultLocale: stored.settings.defaultLocale, formIds }) : stored;
  const slug = pageParam?.[0] ? decodeURIComponent(pageParam[0]) : undefined;
  const home = site.pages.find((p) => p.isHome) ?? site.pages[0];
  // The catalog is a virtual page: a template with its own "products" page keeps that page.
  const isCatalog = slug === PREVIEW_CATALOG_SLUG && !site.pages.some((p) => p.slug === slug);
  const page = isCatalog ? home : slug ? site.pages.find((p) => p.slug === slug) : home;
  if (!page) notFound();
  const pageSections = page === home && query.home === "landing" ? landingHome(getCodeTemplate(key)?.style[0]) : page.content.sections;

  const locale = routeLocale === "en" ? "en" : "ar";
  const isThumb = thumb === "1";
  const sections = isCatalog ? [] : isThumb ? pageSections.slice(0, 3) : pageSections;
  // Drawn like a live store (burger sheet on phones, Powered by in the footer), so the gallery shows what a store gets.
  // No Blog link, as in a new store with no posts.
  const chrome = { translated: false, hasLogo: false, locale, hideBlog: true };
  const header = drawChrome(flushHeaderOnMobile(site.header), "header", chrome) ?? null;
  const footer = isThumb ? null : (drawChrome(site.footer, "footer", chrome) ?? null);
  const all = [...(header ? [header] : []), ...sections, ...(footer ? [footer] : [])];
  // The product page is drawn with the demo product, as a store's product page shows a real one.
  const product = !isCatalog && isProductPage(page) ? templateDemoProduct(meta.demo, { locale, productSlug: one(query.product) }) : undefined;
  const contextFor = (drawn: SectionInstance[]) => buildContext(site, meta, key, routeLocale, locale, drawn, formIds, edition, product);
  const ctx = contextFor(all);
  // Page sections reveal on scroll like a live store; the header and footer don't.
  const chromeCtx = { ...ctx, reveal: false };
  const pageCtx = { ...ctx, kitGutter: usesKitGutter(sections) };

  return (
    <div className={cn(storefrontFont.variable, s.root, SITE_ROOT_CLASS, storeFontVariables)} dir={ctx.dir} lang={locale}>
      <FrameGuard allowPrefix={templateFrameSrc(routeLocale, key)} locked={themeDemoGuarded()} />
      <CarouselRuntime />
      <PhotoToolsRuntime />
      <MotionRuntime />
      <SiteTheme designSystem={site.designSystem} locale={locale} />
      <PageStyles sections={all} extraCss={codePageCss(all, ctx.codeSections)} />
      {header && <SectionRenderer instance={header} registry={storeSectionRegistry} ctx={chromeCtx} defaultLocale={site.settings.defaultLocale} />}
      <main className="flex-1">
        {isCatalog && <PreviewCatalog demo={meta.demo} templateKey={key} edition={edition} locale={locale} params={query} context={contextFor} site={site} />}
        {sections.map((instance, index) => (
          <SectionRenderer key={instance.id} instance={instance} registry={storeSectionRegistry} ctx={pageCtx} defaultLocale={site.settings.defaultLocale} aboveFold={index === 0} />
        ))}
      </main>
      {footer && <SectionRenderer instance={footer} registry={storeSectionRegistry} ctx={chromeCtx} defaultLocale={site.settings.defaultLocale} />}
      {/* The phone bottom navigation, as a store shows it by default. */}
      {!isThumb && <SiteBottomNav header={site.header} ctx={chromeCtx} />}
    </div>
  );
}

/**
 * Links point at the preview's own pages, product page and catalog, so
 * the preview can be browsed; anything else is left as it is.
 */
function previewHrefFor(site: SiteConfig, routeLocale: string, key: string, edition: string | null): (href: string) => string {
  const pageSlugs = new Set(site.pages.filter((p) => !p.isHome).map((p) => p.slug));
  const productPageSlug = site.pages.find((p) => isProductPage(p))?.slug ?? null;
  return (href) => {
    const target = previewLinkTarget(href, { pageSlugs, productPageSlug });
    return target ? withPreviewParams(templateFrameSrc(routeLocale, key, target.slug, false, edition), target.params) : href;
  };
}

/** The preview's `/products` address as a store page reads it; the demo store has no brands, and lists its products in its own order. */
function catalogQuery(params: Record<string, string | string[] | undefined>, categories: readonly StorefrontCategory[]): StoreQuery {
  const filters = { ...parseShopFilters(params), brands: [] };
  const category = one(params.category);
  return {
    category: categories.some((c) => c.key === category) ? category : undefined,
    search: one(params.search),
    filters: shopFilterCount(filters) ? filters : undefined,
    page: Math.max(1, Math.floor(Number(one(params.page)) || 1)),
  };
}

/**
 * The preview's catalog, drawn with the store page's own parts (F-154g): the
 * filters, chips, count and phone sheet, in the theme's default layout, and
 * the products in the theme's own card.
 */
async function PreviewCatalog({ demo, templateKey, edition, locale, params, context, site }: {
  demo: TemplateDemo;
  templateKey: string;
  edition: string | null;
  locale: "ar" | "en";
  params: Record<string, string | string[] | undefined>;
  context: (sections: SectionInstance[]) => RenderContext;
  site: SiteConfig;
}) {
  const t = await getTranslations("storefront");
  const categories = demoShopCategories(demo).map((c) => ({ ...c, coverImage: c.coverImage && getPublicUrl(c.coverImage, "sellers") }));
  const query = catalogQuery(params, categories);
  const { page, listing } = demoShopCatalog(demo, locale, query, STORE_PAGE_SIZE);
  const active = categories.find((c) => c.key === query.category);
  const card = (columns: CatalogColumnCount) => catalogSection(site.pages, { columns, code: true });

  return (
    <div className={cn(s.wrap, "space-y-10 py-10 md:space-y-12 md:py-14")}>
      <ShopCatalogView
        locale={locale}
        categories={categories}
        query={query}
        // The links add the language themselves, and keep the edition.
        basePath={templateFrameSrc(routing.defaultLocale, templateKey, PREVIEW_CATALOG_SLUG, false, edition)}
        layout={shopFiltersLayout("auto", templateKey)}
        currencyLabel={DEFAULT_CURRENCY}
        fontClassName={cn(storefrontFont.variable, SITE_ROOT_CLASS, storeFontVariables)}
        resizableCards={card(4)?.componentTree?.[0]?.children[0]?.breakpointStyles?.mobile?.columns !== 1}
        header={<h1 className={cn(s.sectionTitle, "mb-6")}>{active ? taxonomyName(active, locale) : t("productsHeading")}</h1>}
        page={Promise.resolve(page)}
        listing={Promise.resolve(listing)}
        brands={Promise.resolve([])}
        renderProducts={(rows, columns) => {
          const instance = card(columns);
          if (!instance) return null;
          const base = context(codeNodesSection(instance));
          const products = demoProductSummaries(rows as TemplateDemo["products"], locale);
          const ctx = { ...base, catalog: { ...base.catalog, products: { ...base.catalog.products, ...catalogRows(products) } } };
          return (
            <>
              <PageStyles sections={[instance]} extraCss={codePageCss([instance], ctx.codeSections)} />
              <SectionRenderer instance={instance} registry={storeSectionRegistry} ctx={ctx} defaultLocale={site.settings.defaultLocale} />
            </>
          );
        }}
      />
    </div>
  );
}

function buildContext(
  site: SiteConfig,
  meta: TemplateMeta,
  key: string,
  routeLocale: string,
  locale: "ar" | "en",
  sections: SiteConfig["pages"][number]["content"]["sections"],
  /** Form id per ready-made form kind the template binds. */
  formIds: Record<string, string>,
  /** The niche edition drawn, kept on the preview's own links. */
  edition: string | null,
  product?: ProductDetail,
): RenderContext {
  const demo = meta.demo;
  const previewHref = previewHrefFor(site, routeLocale, key, edition);
  return {
    mode: "public",
    // Only our own templates' code is drawn here (F-130), never a seller's. `defaultLocale`: Liquid's links stay unprefixed, as `previewHref` reads them.
    codeSections: { enabled: true, storeId: `template-preview:${key}`, pageType: "page", passThrough: false, currency: "EGP", designSystem: site.designSystem, defaultLocale: locale },
    // With its store elements (the search box, a newsletter form, a countdown, a video), as a storefront draws
    // them; site links stay inside the preview (store elements link through `Link` below).
    renderCodeNode: codeNodeRenderer({ href: previewHref }),
    reveal: true,
    revealDefault: site.designSystem.motion?.default,
    locale,
    dir: locale === "en" ? "ltr" : "rtl",
    store: {
      name: demo.store.name[locale] || demo.store.name.ar || key,
      description: demo.store.description[locale] || null,
      url: "https://example.tallaby.com",
      // What a new store offers: cash on delivery only (defaultStorePayments).
      paymentMethods: [{ key: "cash_on_delivery" }],
    },
    pages: site.pages
      .filter((p) => !isTemplatePage(p) && (p.isHome || p.showInNav !== false))
      .map((p) => ({ name: meta.pageNames[p.slug]?.[locale] ?? p.name, href: p.isHome ? "/" : `/${p.slug}`, isHome: p.isHome })),
    catalog: resolveDemoCatalog(collectCatalogQueries(sections, storeSectionRegistry, { product, codeSections: true }), demo, locale),
    ...(product ? { product } : {}),
    // Still previews of the template's forms (no renderForm: fields drawn, never submitted).
    forms: Object.fromEntries(
      Object.entries(formIds).flatMap(([kind, id]) => {
        const form = starterPreviewForm(kind, locale, id);
        return form ? [[id, form]] : [];
      }),
    ),
    Link: ({ href, className, children, ...rest }) => (
      <a href={previewHref(href)} className={className} aria-label={rest["aria-label"]} data-part={rest["data-part"]}>
        {children}
      </a>
    ),
    // Template images are URLs or paths in the shared media bucket, as on the storefront.
    imageUrl: (src) => (src ? getPublicUrl(src, "sellers") || null : null),
    optimizeImage: optimizeStoreImage,
    formatPrice: (amount) => formatPricePlain(amount, locale),
    renderCartButton: () => (
      <span aria-hidden className="inline-flex h-9 items-center rounded-full border border-(--sf-line) px-3 text-sm">
        🛒
      </span>
    ),
    // A still copy of the storefront's card button (store-card-add-to-cart.client.tsx), so a preview shows the card as a store draws it.
    renderAddToCart: (_product, options) =>
      options?.look && options.look !== "button" ? (
        <span aria-hidden className="contents">
          <AddToCartLookStill look={options.look} label={locale === "ar" ? "أضف للسلة" : "Add to cart"} />
        </span>
      ) : (
        <span aria-hidden className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-(--sf-brand) px-3 text-sm font-medium whitespace-nowrap text-(--sf-brand-ink)">
          <ShoppingCart className="size-3.5 shrink-0 md:size-4" />
          <span>{locale === "ar" ? "أضف للسلة" : "Add to cart"}</span>
        </span>
      ),
    renderWishlistButton: () => (
      <span aria-hidden className="inline-flex size-8 items-center justify-center rounded-full border border-(--sf-line) bg-(--sf-paper) text-sm">
        ♡
      </span>
    ),
  };
}
