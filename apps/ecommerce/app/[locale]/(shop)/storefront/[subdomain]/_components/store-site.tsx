import { chromeFromFile, drawsThemeFiles, isTemplatePage, layoutSection, templatePageOf, type LayoutSlot, withoutTopBars, type TemplatePageKind, type ThemeFiles } from "@workspace/store-sections/config";
import { formatStoreAddress } from "@workspace/lib/stores/address-text";
import { CrossSellOffers } from "@/components/storefront/cross-sell-offers.client";
import type { CSSProperties, ReactNode } from "react";
import { currencyLabelText, formatPriceMarked, formatPricePlain, SAUDI_RIYAL_LABEL, saudiRiyalSvg } from "@workspace/lib";
import { chromeFileDraws, codePageCss, codeSectionsAllowed, readThemePage, renderCodeNode, renderVisibleCodeNode } from "@workspace/store-sections/code-render";
import { readRenderSwitch as isSwitchOn } from "@/lib/platform-switches.server";
import { getStorefrontSite } from "@/lib/store-site/preview.server";
import { PriceText } from "@/components/storefront/price-text";
import { storeUrl } from "@workspace/lib/storefront";
import type { SectionInstance, SiteConfig } from "@workspace/store-sections";
import {
  CATALOG_LIST_ID,
  catalogRows,
  PageStyles,
  usesKitGutter,
  SectionRenderer,
  SiteBottomNav,
  collectCatalogQueries,
  collectFormIds,
  codeNodesSection,
  collectContentQueries,
  drawChrome,
  flushHeaderOnMobile,
  headerTopBars,
  productCatalogSection,
  isCodePart,
  readHeaderDesign,
  storeSectionRegistry,
  type CodeSectionsContext,
  type ProductDetail,
  type RenderContext,
  type TemplatePageInfo,
} from "@workspace/store-sections/render";
import { CROSS_SELL_ELSEWHERE_PROP, pageHasCrossSell } from "@workspace/store-sections/cross-sell";
import { STOCK_ALERT_ELSEWHERE_PROP, pageHasStockBadge } from "@workspace/store-sections/low-stock";
import { applyStoreBanner } from "@workspace/store-sections/store-banner";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { formatContentDate, toContentSummary } from "@/lib/store-cms/cms.lib";
import { getCachedSectionContent, storeBlogIsEmpty } from "@/lib/store-cms/cms.server";
import { getCachedPublicStoreForms } from "@/lib/store-forms/public-forms.server";
import { localizeStarterForm } from "@workspace/lib/store-forms/starter";
import { resolveStoreCatalog, toProductSummaries, type ResolvedCatalog } from "@/lib/store-site/catalog.server";
import { optimizeStoreImage } from "@/lib/store-site/optimize-image.lib";
import { siteNavPages } from "@/lib/store-site/site-nav.lib";
import { isExtraStoreLanguage, storeRenderLanguage } from "@/lib/store-site/render-language.lib";
import { appLocaleFor } from "@workspace/lib/i18n/store-languages";
import { loadStorefrontUiWords } from "@workspace/lib/i18n/storefront-ui/server";
import type { Storefront } from "@/lib/storefront.server";
import { CartSheet } from "./cart-sheet.client";
import { StoreCardAddToCart } from "./store-card-add-to-cart.client";
import { StoreCartBadge } from "./store-cart-badge.client";
import { StoreSearchBox, StoreSearchButton } from "./store-search.client";
import { StoreForm } from "./store-form.client";
import { StorefrontLanguageSwitcher } from "./storefront-language.client";
import { storeSwitcherLanguages } from "@/lib/storefront-languages.server";
import { StorefrontThemeToggle } from "./storefront-theme-toggle.client";
import { StoreAccountButton } from "./store-account-button.client";
import { StoreAppInstallButton } from "./store-app-install.client";
import { StoreMobileMenu } from "./store-mobile-menu.client";
import { StickyStoreHeader } from "./sticky-store-header.client";
import { StorefrontHeader } from "./storefront-header";
import { StorefrontFooter } from "./storefront-footer";
import { StoreWishlistButton } from "./store-wishlist-button.client";
import { storefrontFont } from "./storefront-font";
import { PoweredByTallaby } from "./powered-by-tallaby";
import { storeHidesTallabyCredit } from "@/lib/store-site/remove-branding.server";
import { isPrivatePageKind, neededPageParts } from "@workspace/store-sections/code-elements";
import { SizeFinder } from "@/components/storefront/size-finder.client";
import type { ProductSizeChart } from "@workspace/lib/size-charts/server";
import { OfferCountdown } from "@/components/storefront/store-offer.client";
import {
  StoreProductBuyBox,
  StoreProductGallery,
  StoreProductLiveViews,
  StoreProductPrice,
  StoreProductReviews,
  StoreProductStock,
  StoreProductStockBadge,
  StoreProductVariants,
} from "./product-hooks.client";
import { TrustBadges } from "./trust-badges";
import type { TrustBadge } from "@workspace/lib/stores/trust-badges";

/**
 * Published builder sites on a store host (PLAN.md P5-01). Every section is
 * a tree section from @workspace/store-sections (CLAUDE.md rule 17).
 */

const textProp = (value: unknown) => (typeof value === "string" && value.trim() ? value.slice(0, 60) : undefined);

/**
 * The product page's interactive parts (template product page spec §5.3).
 * They read the product and its selected variant from the
 * `ProductPageProvider` around the page; the node's props pick their look.
 */
const PRODUCT_HOOKS: Pick<
  RenderContext,
  | "renderProductGallery"
  | "renderProductPrice"
  | "renderProductStock"
  | "renderProductStockBadge"
  | "renderProductVariants"
  | "renderProductBuyBox"
  | "renderProductReviews"
  | "renderProductCrossSell"
  | "renderLiveViews"
  | "renderOfferCountdown"
> = {
  renderLiveViews: (product) => <StoreProductLiveViews productId={product.id} />,
  renderOfferCountdown: (product) => <OfferCountdown productId={product.id} className="text-(--sf-ink)" />,
  renderProductGallery: (_product, props) => (
    <StoreProductGallery thumbs={props.thumbs === "bottom" || props.thumbs === "none" ? props.thumbs : "side"} zoom={props.zoom !== false} />
  ),
  renderProductPrice: (_product, props) => <StoreProductPrice showDiscount={props.showDiscount !== false} showCountdown={props.showCountdown !== false} />,
  renderProductStock: (_product, props) => <StoreProductStock alertElsewhere={props[STOCK_ALERT_ELSEWHERE_PROP] === true} />,
  renderProductStockBadge: () => <StoreProductStockBadge />,
  renderProductVariants: () => <StoreProductVariants />,
  renderProductBuyBox: (product, props) => (
    <>
      <StoreProductBuyBox
        buyNow={props.buyNow !== false}
        stickyMobile={props.stickyMobile !== false}
        variant={props.variant === "outline" ? "outline" : "solid"}
        addLabel={textProp(props.addLabel)}
        buyLabel={textProp(props.buyLabel)}
      />
      {/* Offers under the buy box, unless the page places them itself (F-32d); nothing when there are none. */}
      {props[CROSS_SELL_ELSEWHERE_PROP] !== true && <CrossSellOffers mainProductIds={[product.id]} />}
    </>
  ),
  renderProductReviews: () => <StoreProductReviews />,
  renderProductCrossSell: (product) => <CrossSellOffers mainProductIds={[product.id]} placed />,
};

/** Store settings › Checkout › "Buy now" off (F-194): the product page keeps only "Add to cart". */
const NO_BUY_NOW: Pick<RenderContext, "renderProductBuyBox"> = {
  renderProductBuyBox: (product, props) => PRODUCT_HOOKS.renderProductBuyBox!(product, { ...props, buyNow: false }),
};

const snippetMaps = new WeakMap<ThemeFiles, ReadonlyMap<string, string>>();
/** A theme's snippets as the renderer reads them; one map per loaded site, so its cache key is made once. */
function themeSnippets(theme: ThemeFiles): ReadonlyMap<string, string> {
  let map = snippetMaps.get(theme);
  if (!map) snippetMaps.set(theme, (map = new Map(Object.entries(theme.snippets))));
  return map;
}

async function buildContext(
  store: Storefront,
  site: SiteConfig,
  locale: string,
  sections: SiteConfig["pages"][number]["content"]["sections"],
  paging?: ProductPaging,
  /** The product of a product page: seeds its elements and the "related" lists. */
  product?: ProductDetail,
  /** Where the sections are drawn, for code sections (F-101): `page`/`product`/`catalog` draw code; a pass-through route (checkout, orders, account) draws no code and no custom CSS. */
  code: { pageType: string; passThrough: boolean } = { pageType: product ? "product" : "page", passThrough: false },
): Promise<RenderContext> {
  // Code sections (F-101): the platform switch (once per request) and whether this is a verified draft preview (never cached).
  const [codeOn, { preview }, languages, uiWords] = await Promise.all([
    isSwitchOn("code_sections"),
    getStorefrontSite(store.id, store.storeId, store.subdomain),
    storeSwitcherLanguages(store),
    // A store language other than Arabic and English (F-144a): its shared built-in words.
    isExtraStoreLanguage(locale) ? loadStorefrontUiWords(locale) : null,
  ]);
  const codeSections: CodeSectionsContext = {
    enabled: codeOn,
    storeId: store.storeId,
    preview: preview === "active",
    pageType: code.pageType,
    passThrough: code.passThrough,
    currency: store.currency,
    currencyLabel: currencyLabelText(store.currencyLabel, locale),
    ...(store.currencyLabel === SAUDI_RIYAL_LABEL && { currencyIcon: saudiRiyalSvg(locale) }),
    designSystem: site.designSystem,
    // Liquid's URLs follow the page language as the storefront's links do (`@/i18n/navigation` Link).
    defaultLocale: store.defaultLocale,
    // Not behind the `theme_files` switch: with it off, only the shop pages go back to the fixed ones.
    ...(site.theme && { snippets: themeSnippets(site.theme), theme: site.theme }),
  };
  const queries = collectCatalogQueries(sections, storeSectionRegistry, {
    ...(product && { product }),
    codeSections: codeSectionsAllowed(codeSections),
  });
  // Paginated product lists show the requested page (`?page=N`).
  for (const query of Object.values(queries)) if (query.kind === "products" && query.paginate) query.page = paging?.page ?? 1;
  const formIds = collectFormIds(sections, storeSectionRegistry);
  const contentQueries = collectContentQueries(sections, storeSectionRegistry, { codeSections: codeSectionsAllowed(codeSections) });
  const [catalog, forms, content] = await Promise.all([
    Object.keys(queries).length
      ? resolveStoreCatalog(store.id, store.storeId, queries, locale, store.defaultLocale)
      : ({ products: {}, categories: [], withVariants: new Set<string>() } as ResolvedCatalog),
    // Forms of THIS host's store only (P4-10); another store's form id resolves to nothing.
    formIds.length ? getCachedPublicStoreForms(store.id, store.storeId, store.subdomain, [...new Set(formIds)].sort()) : {},
    // Blog/CMS sections (P4-16, P4-11): only this store's published items.
    Object.keys(contentQueries).length ? getCachedSectionContent(store.id, store.storeId, contentQueries) : null,
  ]);
  const contentItems = Object.fromEntries(
    Object.entries(content?.items ?? {}).map(([instanceId, items]) => [
      instanceId,
      items.map((item) => toContentSummary(item, content?.fields[item.collectionSlug])),
    ]),
  );

  return {
    mode: "public",
    // Theme › Animations default: what sections set to Inherit play (docs/section-rules.md §6.6).
    revealDefault: site.designSystem.motion?.default,
    // Arabic and English: `{ locale, dir }` as before. Another store language (F-144a): its `language`, `dir`, the store default and its words.
    ...storeRenderLanguage(locale, store.defaultLocale, uiWords),
    store: {
      name: store.displayName,
      description: store.description,
      logoUrl: store.logoUrl,
      bannerUrl: store.bannerUrl,
      url: storeUrl(store.subdomain, store.customDomain),
      contact: { phone: store.supportPhone, email: store.supportEmail, whatsapp: store.supportWhatsapp ?? null, address: formatStoreAddress(store.address, locale) },
      social: store.social ?? [],
      paymentMethods: store.paymentMethods.map((key) => ({ key })),
      policies: [],
    },
    pages: siteNavPages(site, locale),
    catalog: {
      products: catalog.products,
      categories: catalog.categories,
      brands: catalog.brands,
      reviews: catalog.reviews,
      reviewStats: catalog.reviewStats ?? null,
      coupons: catalog.coupons,
      productPages: catalog.productPages,
    },
    ...(paging && { productPageHref: paging.href }),
    content: { items: contentItems },
    formatDate: (iso) => formatContentDate(iso, locale),
    Link: ({ href, className, children, ...rest }) => (
      <Link href={href} className={className} aria-label={rest["aria-label"]} data-part={rest["data-part"]}>
        {children}
      </Link>
    ),
    // Builder images live in the seller's media; product images are already URLs.
    imageUrl: (src) => (src ? getPublicUrl(src, "sellers") || null : null),
    optimizeImage: optimizeStoreImage,
    formatPrice: (amount) => formatPricePlain(amount, locale, store.currencyLabel),
    ...(store.currencyLabel === SAUDI_RIYAL_LABEL && {
      renderPrice: (amount: number) => <PriceText locale={locale}>{formatPriceMarked(amount, locale, store.currencyLabel)}</PriceText>,
    }),
    renderCartButton: () => <CartSheet />,
    renderCartBadge: () => <StoreCartBadge />,
    renderSearch: ({ placeholder, icon, iconFirst }) =>
      placeholder ? (
        <StoreSearchBox placeholder={placeholder} icon={icon} iconFirst={iconFirst} />
      ) : (
        <StoreSearchButton icon={icon} fontClassName={storefrontFont.variable} />
      ),
    // Only a store with two languages has a switch: a switcher saved in a header draws nothing on a one-language store (owner, 2026-12-02).
    ...(languages.length > 1 && { renderLanguageSwitcher: () => <StorefrontLanguageSwitcher variant="site" languages={languages} /> }),
    renderThemeToggle: () => <StorefrontThemeToggle />,
    renderAccountButton: () => <StoreAccountButton />,
    // Also asked for by a converted footer's code: nothing once the seller turns the button off (Store settings › App).
    ...(store.app.showDownloadButton && { renderAppInstall: () => <StoreAppInstallButton storeName={store.displayName} /> }),
    renderMobileMenu: ({ links, title }) => <StoreMobileMenu title={title} links={links} fontClassName={storefrontFont.variable} />,
    renderAddToCart: (product, options) => (
      <StoreCardAddToCart productId={product.id} href={product.href} inStock={!!product.inStock} hasVariants={catalog.withVariants.has(product.id)} look={options?.look} />
    ),
    renderWishlistButton: (product) => <StoreWishlistButton productId={product.id} />,
    // A starter form made in the store's first language reads in the page's language.
    forms: Object.fromEntries(Object.entries(forms as Awaited<ReturnType<typeof getCachedPublicStoreForms>>).map(([id, form]) => [id, localizeStarterForm(form, appLocaleFor(locale))])),
    renderForm: (form, instanceId, options) => <StoreForm form={form} instanceId={instanceId} layout={options?.layout} />,
    // A seller-placed low-stock badge (F-34d) takes the alert over from the stock line.
    ...(product && { product, ...PRODUCT_HOOKS, ...(store.buyNow === false && NO_BUY_NOW), stockBadgeOnPage: pageHasStockBadge(sections), crossSellOnPage: pageHasCrossSell(sections) }),
    // Code sections (F-101): drawn here, on the server only; the renderer refuses them when the switch is off or the route doesn't allow code.
    codeSections,
    ...(codeSectionsAllowed(codeSections) && { renderCodeNode }),
  };
}

/** Header or footer of a published site, as the storefront layout renders it. */
export async function StoreSiteChrome({
  store,
  site,
  locale,
  part,
  passThrough = false,
}: {
  store: Storefront;
  site: SiteConfig;
  locale: string;
  part: "header" | "footer";
  /** A shared page (checkout, orders, account, sign-in: the storefront routing's PASS_THROUGH): no code nodes and no custom CSS (F-101, design §4.8). */
  passThrough?: boolean;
}): Promise<ReactNode> {
  // The seller's own code in place of the header or footer (F-119), where code isn't drawn: the store's plain one, never nothing.
  if (isCodePart(site[part]) && (passThrough || !(await isSwitchOn("code_sections")))) return <PlainChrome store={store} site={site} locale={locale} part={part} passThrough={passThrough} />;
  // Remove Tallaby badge app (F-110): read on the server for the store the request host resolved.
  const hideTallabyCredit = part === "footer" && (await storeHidesTallabyCredit(store.id, store.storeId));
  // The logo and tools the seller turned on (Content › Header/Footer options), drawn and never saved.
  const opts = {
    translated: new Set(store.supportedLocales).size > 1,
    hasLogo: Boolean(store.logoUrl),
    locale,
    // A menu or bar text missing in this language falls back to the store's default (F-144a).
    defaultLocale: store.defaultLocale,
    // Store settings › App (ROADMAP.md F-36): the footer's Download application button.
    appInstall: store.app.showDownloadButton,
    hideTallabyCredit,
    // No published post yet: no Blog link in the menus.
    hideBlog: await storeBlogIsEmpty(store.id, store.storeId),
  };
  const drawn = part === "header" ? drawChrome(flushHeaderOnMobile(site.header), "header", opts) : drawChrome(site.footer, "footer", opts);
  const themed = passThrough ? null : await themeChrome(store, site, locale, part, opts);
  const instance = themed?.instance ?? drawn;
  // drawChrome credits the platform in every footer tree; a footer without one (or no footer) gets the line here.
  const credit = part === "footer" && !instance?.componentTree?.length && (store.app.showDownloadButton || !hideTallabyCredit) && (
    <footer className="flex flex-col items-center gap-3 py-5 text-center text-xs">
      {store.app.showDownloadButton && <StoreAppInstallButton storeName={store.displayName} />}
      {!hideTallabyCredit && <PoweredByTallaby />}
    </footer>
  );
  if (!instance) return credit || null;
  // The header and footer show on every storefront page: they draw code like a builder page, except on pass-through routes.
  const ctx = themed?.ctx ?? (await buildContext(store, site, locale, [instance], undefined, undefined, { pageType: "page", passThrough }));
  const above = themed?.above;
  const chrome = (
    <>
      {above && (
        <>
          <PageStyles sections={[above]} extraCss={codePageCss([above], ctx.codeSections)} />
          <SectionRenderer instance={above} registry={storeSectionRegistry} ctx={ctx} defaultLocale={site.settings.defaultLocale} />
        </>
      )}
      <PageStyles sections={[instance]} extraCss={codePageCss([instance], ctx.codeSections)} />
      <SectionRenderer instance={instance} registry={storeSectionRegistry} ctx={ctx} defaultLocale={site.settings.defaultLocale} />
      {credit}
    </>
  );
  // Sticky; hides on scroll down and shows on scroll up (docs/section-rules.md §5.6), unless the seller chose otherwise.
  return part === "header" ? <StickyStoreHeader mode={readHeaderDesign(site.header).sticky}>{chrome}</StickyStoreHeader> : chrome;
}

/**
 * One part of the theme's `layout/theme.liquid` (F-148): what it puts above or
 * below the header, the page or the footer. Nothing without such a file, with
 * the switch off, or when it draws nothing. Never on a shared page (checkout,
 * orders, account, sign-in): the shell asks only on the store's own pages.
 */
export async function StoreLayoutSlot({ store, site, locale, slot }: { store: Storefront; site: SiteConfig; locale: string; slot: LayoutSlot }): Promise<ReactNode> {
  const instance = layoutSection(site.theme, slot);
  if (!instance || !(await isSwitchOn("theme_files"))) return null;
  const ctx = await buildContext(store, site, locale, [instance], undefined, undefined, { pageType: "page", passThrough: false });
  if (!codeSectionsAllowed(ctx.codeSections)) return null;
  return (
    <>
      <PageStyles sections={[instance]} extraCss={codePageCss([instance], ctx.codeSections)} />
      <SectionRenderer instance={instance} registry={storeSectionRegistry} ctx={ctx} defaultLocale={site.settings.defaultLocale} />
    </>
  );
}

/**
 * The theme's own header or footer file (`sections/header.liquid`,
 * `sections/footer.liquid`, F-148), with what the seller set on the Header &
 * footer page in Liquid's `header` and `footer`. Null draws the stored part as
 * ever: no such file, the switch off, or a file that fails, draws nothing or
 * has no link to the cart. `above`: page sections the seller moved above the
 * header, which stay above it.
 */
async function themeChrome(
  store: Storefront,
  site: SiteConfig,
  locale: string,
  part: "header" | "footer",
  opts: Parameters<typeof drawChrome>[2],
): Promise<{ instance: SectionInstance; ctx: RenderContext; above: SectionInstance | null } | null> {
  const stored = part === "header" ? site.header && withoutTopBars(flushHeaderOnMobile(site.header)!) : site.footer;
  const file = chromeFromFile(part, stored, site.theme);
  if (!stored || !file || !(await isSwitchOn("theme_files"))) return null;
  const drawn = drawChrome(stored, part, opts);
  const instance = drawChrome(file, part, opts);
  if (!drawn || !instance) return null;
  const above = part === "header" ? headerTopBars(flushHeaderOnMobile(site.header)!) : null;
  // The stored part is asked for too: its menu may list categories and brands.
  const base = await buildContext(store, site, locale, [drawn, instance, ...(above ? [above] : [])], undefined, undefined, { pageType: "page", passThrough: false });
  const ctx: RenderContext = { ...base, chrome: { part, stored, drawn, defaultLocale: store.defaultLocale } };
  return codeSectionsAllowed(ctx.codeSections) && chromeFileDraws(instance, ctx) ? { instance, ctx, above } : null;
}

/**
 * The header or footer of a store without a site, in this site's colours, for
 * a store whose own is all code on a page that draws no code. The footer brings
 * the platform credit (F-110) and the app button by the same rules as ever;
 * page sections the seller moved above the header stay above it.
 */
async function PlainChrome({ store, site, locale, part, passThrough }: { store: Storefront; site: SiteConfig; locale: string; part: "header" | "footer"; passThrough: boolean }) {
  // The footer's text is white on the ink colour, which is a light one in a dark theme.
  if (part === "footer") return <div style={{ display: "contents", "--sf-footer-fg": "var(--sf-paper)" } as CSSProperties}><StorefrontFooter store={store} /></div>;
  const above = headerTopBars(flushHeaderOnMobile(site.header)!);
  if (!above) return <StorefrontHeader store={store} />;
  const ctx = await buildContext(store, site, locale, [above], undefined, undefined, { pageType: "page", passThrough });
  return (
    <StickyStoreHeader>
      <PageStyles sections={[above]} extraCss={codePageCss([above], ctx.codeSections)} />
      <SectionRenderer instance={above} registry={storeSectionRegistry} ctx={ctx} defaultLocale={site.settings.defaultLocale} />
      <StorefrontHeader store={store} />
    </StickyStoreHeader>
  );
}

/** The phone bottom navigation of a published site (Home, Shop, Cart, Profile), unless the seller turned it off. */
export async function StoreSiteBottomNav({ site, locale }: { site: SiteConfig; locale: string }) {
  // Another store language (F-144a): its language and built-in words; Arabic and English as before.
  const { locale: appLocale, language, uiText } = storeRenderLanguage(locale, site.settings.defaultLocale, isExtraStoreLanguage(locale) ? await loadStorefrontUiWords(locale) : null);
  return (
    <SiteBottomNav
      header={site.header}
      ctx={{
        locale: appLocale,
        ...(language && { language }),
        ...(uiText && { uiText }),
        Link: ({ href, className, children, ...rest }) => (
          <Link href={href} className={className} data-part={rest["data-part"]}>
            {children}
          </Link>
        ),
        renderCartBadge: () => <StoreCartBadge />,
      }}
      // The seller's page items (F-74) follow a renamed slug and drop a deleted page.
      pages={site.pages.filter((page) => !page.isHome && !isTemplatePage(page)).map((page) => ({ id: page.id, slug: page.slug, name: page.name }))}
    />
  );
}

/**
 * A page of catalog products (`getProducts` rows) in the site's own product
 * card (`catalogSection`: a tree grid or the theme's Liquid one), for the
 * /products page. A Liquid grid that draws nothing (over the time limit, a
 * seller's broken copy) gives way to the site's tree card, else `fallback`:
 * the page never shows a count with no products.
 */
export async function StoreSiteProductGrid({
  store,
  site,
  locale,
  instance,
  rows,
  fallback,
}: {
  store: Storefront;
  site: SiteConfig;
  locale: string;
  instance: SectionInstance;
  rows: readonly unknown[];
  /** The same rows in the platform's own card. */
  fallback: ReactNode;
}): Promise<ReactNode> {
  const { products, withVariants } = toProductSummaries(rows);
  // The rows are already loaded, so the context reads no list: only what a code card picked (F-119b), if the card is code.
  const base = await buildContext(store, site, locale, codeNodesSection(instance), undefined, undefined, { pageType: "catalog", passThrough: false });
  const ctx: RenderContext = {
    ...base,
    reveal: true,
    firstCardsEager: true,
    catalog: { ...base.catalog, products: { ...base.catalog.products, ...catalogRows(products) } },
    renderAddToCart: (product, options) => (
      <StoreCardAddToCart productId={product.id} href={product.href} inStock={!!product.inStock} hasVariants={withVariants.has(product.id)} look={options?.look} />
    ),
  };
  const liquid = instance.componentTree?.[0]?.children[0];
  if (liquid?.type === "code" && liquid.id === CATALOG_LIST_ID && products.length > 0) {
    const drawn = renderVisibleCodeNode(liquid, ctx);
    if (!drawn) {
      console.warn(`[products-page] the Liquid grid drew nothing, using another card store=${store.storeId}`);
      const tree = productCatalogSection(site.pages, { columns: (liquid.props.settings as { columns?: unknown }).columns === 3 ? 3 : 4 });
      return tree ? StoreSiteProductGrid({ store, site, locale, instance: tree, rows, fallback }) : fallback;
    }
    // Already drawn: the section reuses it, so the grid is rendered once.
    ctx.renderCodeNode = () => drawn;
  }
  return (
    <>
      <PageStyles sections={[instance]} extraCss={codePageCss([instance], ctx.codeSections)} />
      <SectionRenderer instance={instance} registry={storeSectionRegistry} ctx={ctx} defaultLocale={site.settings.defaultLocale} />
    </>
  );
}

/**
 * A shop page (the cart, the catalog, a post…) drawn by the theme (F-148), or
 * null: no such page, theme files off, or a page that lacks its main part.
 * The route then draws its fixed page. `part` is that main part, ready to
 * place; it is drawn only if the page asks for it. `info`: what the page is
 * about, for its Liquid.
 */
export async function StoreTemplatePage({
  store,
  site,
  locale,
  ...template
}: {
  store: Storefront;
  site: SiteConfig | null;
  locale: string;
  kind: TemplatePageKind;
  path: string;
  part?: ReactNode;
  info?: TemplatePageInfo;
}): Promise<ReactNode> {
  const page = site?.theme ? templatePageOf(site, template.kind) : undefined;
  if (!site || !page?.content.sections.length) return null;
  return StoreSitePage({ store, site, page, locale, template });
}

/** The page of a page's paginated product lists, and the link to another page. */
type ProductPaging = { page: number; href: (page: number) => string };

/** One page of a published site (its sections only; chrome is in the layout). */
export async function StoreSitePage({
  store,
  site,
  page,
  locale,
  productPage = 1,
  product,
  sizeChart,
  trustBadges = [],
  template,
}: {
  store: Storefront;
  site: SiteConfig;
  page: SiteConfig["pages"][number];
  locale: string;
  /** `?page=N` of the request, for paginated product lists (the home page's main grid). */
  productPage?: number;
  /** The product page's product (`/products/{slug}`); the page is then the site's product page. */
  product?: ProductDetail;
  /** The product's size chart (Size chart app, F-92): "Find my size" above the buy box. */
  sizeChart?: ProductSizeChart | null;
  /** Apps › Trust badges (F-124j): the lines under the buy buttons of the product page. */
  trustBadges?: readonly TrustBadge[];
  /** One of the theme's shop pages (`StoreTemplatePage`): its address, and the part of it that is ours. */
  template?: { kind: TemplatePageKind; path: string; part?: ReactNode; info?: TemplatePageInfo };
}): Promise<ReactNode> {
  const path = template ? template.path : product ? product.href : page.isHome ? "/" : `/${page.slug}`;
  // The seller's store banner replaces the home hero's photo or video (owner, 2026-11-29).
  const sections =
    page.isHome && !product && store.bannerUrl
      ? applyStoreBanner(page.content.sections, getPublicUrl(store.bannerUrl, "sellers"), store.displayName)
      : page.content.sections;
  const base = await buildContext(
    store,
    site,
    locale,
    sections,
    { page: productPage, href: (n) => (n > 1 ? `${path}?page=${n}` : path) },
    product,
  );
  // A page made of the theme's files (F-148) is drawn only when it really holds what a shopper needs there; else the
  // route draws its fixed page. A product page of elements is drawn as ever.
  const kind = template?.kind ?? (product && drawsThemeFiles(sections) ? "product" : undefined);
  const themed: Partial<RenderContext> = kind ? { templatePage: kind, renderPagePart: () => template?.part ?? null, ...(template?.info && { pageInfo: template.info }) } : {};
  /** Where our own part of a sign-in or account page goes: the section that asks for it. */
  let partAt = -1;
  if (kind) {
    const drawn = base.codeSections?.snippets && (await isSwitchOn("theme_files")) ? readThemePage(sections, { ...base, ...themed }, site.settings.defaultLocale) : null;
    if (!drawn?.visible || !neededPageParts(kind, { hasOptions: Boolean(product?.variants.length) }).every((part) => drawn.parts.has(part))) {
      console.warn(`[theme-page] fixed page drawn instead store=${store.storeId} kind=${kind}`);
      return null;
    }
    if (isPrivatePageKind(kind)) {
      partAt = sections.findIndex((section) => neededPageParts(kind).every((part) => readThemePage([section], { ...base, ...themed }, site.settings.defaultLocale).parts.has(part)));
      // Never inside the theme's code, not even for a second section that asks.
      themed.renderPagePart = () => null;
      if (partAt < 0) return null;
    }
    if (drawn.parts.has("product_stock_badge")) themed.stockBadgeOnPage = true;
    if (drawn.parts.has("product_offers")) themed.crossSellOnPage = true;
  }
  // Page sections reveal on scroll (docs/section-rules.md §6); the header and footer don't.
  const ctx: RenderContext = {
    ...base,
    ...themed,
    reveal: true,
    kitGutter: usesKitGutter(sections),
    ...(product &&
      trustBadges.length > 0 && {
        renderProductBuyBox: (shown, props) => (
          <>
            {base.renderProductBuyBox?.(shown, props)}
            <TrustBadges items={trustBadges} locale={locale} />
          </>
        ),
      }),
    ...(product && sizeChart && { renderSizeFinder: () => <SizeFinder storeId={store.storeId} chart={sizeChart} /> }),
  };
  // The storefront layout owns <main>, so the sections render directly.
  return (
    <>
      {/* Section, part and element styles from the editor (P4B-01). */}
      <PageStyles sections={sections} extraCss={codePageCss(sections, ctx.codeSections)} />
      {sections.map((instance, index) => {
        if (index === partAt) return <div key={instance.id} data-page-part={kind} className="relative z-10 isolate">{template?.part}</div>;
        const section = <SectionRenderer key={instance.id} instance={instance} registry={storeSectionRegistry} ctx={ctx} defaultLocale={site.settings.defaultLocale} aboveFold={index === 0} />;
        // Beside a password the theme keeps to its own box: `contain: paint` clips it and holds its fixed elements.
        return partAt < 0 ? section : <div key={instance.id} className="relative z-0 [contain:paint]">{section}</div>;
      })}
    </>
  );
}
