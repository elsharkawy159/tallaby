import { cn } from "@workspace/ui/lib/utils";
import { CLASSIC_TOKENS, SITE_ROOT_CLASS, SiteTheme, bottomNavOn, chromeHasThemeToggle, designSystemToCss, siteMotionAttrs } from "@workspace/store-sections/render";
import { themeFilesDrawSwitch, type LayoutSlot } from "@workspace/store-sections/config";
import { CarouselRuntime, MotionRuntime, PhotoToolsRuntime, PopupRuntime } from "@workspace/store-sections/client";
import { AuthDialogProvider } from "@/components/auth/auth-dialog-provider";
import { CurrencyLabelProvider } from "@/lib/currency-label.client";
import { StoreDefaultLocaleProvider } from "@/i18n/navigation";
import type { Storefront } from "@/lib/storefront.server";
import { getStorefrontSite } from "@/lib/store-site/preview.server";
import { isStoreOfflineForRequest } from "@/lib/store-site/offline.server";
import { StorefrontHeader } from "./storefront-header";
import { StorefrontFooter } from "./storefront-footer";
import { MobileCartBar } from "./mobile-cart-bar.client";
import { StoreCartSheet } from "./cart-sheet.client";
import { storeFontVariables, storefrontFont } from "./storefront-font";
import { StorefrontTracking } from "./seller-tracking";
import { StoreViewsTag } from "@/components/storefront/store-views-tag.client";
import { StoreLoadingScreen } from "@/components/storefront/store-loading-screen";
import { readStoreViewsGtmId } from "@/lib/store-views.server";
import { StoreLayoutSlot, StoreSiteBottomNav, StoreSiteChrome } from "./store-site";
import { StorePreviewBanner } from "./store-preview-banner";
import { pickStoreCouponOffer } from "@workspace/lib/orders/coupon-popup";
import { TOP_LOADER_DEFAULTS, topLoaderCss } from "@workspace/lib/stores/top-loader";
import { StoreOfferProvider } from "@/components/storefront/store-offer.client";
import { getCachedSellerPopupCoupons } from "@/lib/store-site/store-data.server";
import { CouponOfferPopup } from "./coupon-offer-popup.client";
import { loadStoreSalesFeed } from "@/lib/store-site/sales-popup.server";
import { SalesPopup } from "./sales-popup.client";
import { WHATSAPP_BUTTON_DEFAULTS, whatsAppButtonDigits, whatsAppButtonHref } from "@workspace/lib/stores/whatsapp-button";
import { storeHasWhatsAppButton } from "@/lib/store-site/whatsapp-button.server";
import { countdownBarText } from "@workspace/lib/stores/countdown-bar";
import { storeCountdownBarRuns } from "@/lib/store-site/store-apps.server";
import { CountdownBar } from "./countdown-bar.client";
import { CodeSearchLinks } from "./store-search.client";
import { WhatsAppButton } from "./whatsapp-button.client";
import { StoreChat } from "./store-chat/store-chat";
import { readChatLauncher } from "@/lib/store-chat/launcher.server";
import { StoreOffline } from "./store-offline";
import { AffiliateCapture } from "./affiliate-capture.client";
import { CampaignCapture } from "./campaign-capture.client";
import { CodeActions } from "./code-actions.client";
import s from "../storefront.module.css";

/**
 * The store's own look around a page: its published header, footer and
 * design system, or the default storefront chrome. Used by the storefront
 * layout and by the pages a store host shares with the marketplace (orders,
 * profile, checkout, sign-in), so a shopper never sees Tallaby's chrome on
 * a store's website.
 *
 * `shared`: a shared page (see StoreHostShell). It keeps working while the
 * store is offline (a shopper can still see or cancel an order), without
 * the store's chrome, and brings no tracking or cart bar (those pages load
 * HostStoreTracking themselves where they need it).
 */
export async function StorefrontShell({
  store,
  locale,
  shared = false,
  children,
}: {
  store: Storefront;
  locale: string;
  shared?: boolean;
  children: React.ReactNode;
}) {
  // A published builder site replaces the default header/footer (P5-01).
  // In "Preview on my store" (P4-08) this is the verified draft instead.
  const { site, preview } = await getStorefrontSite(store.id, store.storeId, store.subdomain);

  // Website switched off by the seller: storefront routes show the offline
  // page, without the store's header, footer, cart or tracking. A verified
  // draft preview still renders the store below.
  if (await isStoreOfflineForRequest(store)) {
    return (
      <StoreDefaultLocaleProvider locale={store.defaultLocale}>
      <CurrencyLabelProvider label={store.currencyLabel} currency={store.currency}>
        <div className={cn(storefrontFont.variable, s.root)}>
          {preview && <StorePreviewBanner state={preview} />}
          <main className="flex-1">{shared ? children : <StoreOffline store={store} locale={locale} />}</main>
        </div>
      </CurrencyLabelProvider>
      </StoreDefaultLocaleProvider>
    );
  }

  const storeViewsGtmId = readStoreViewsGtmId();
  // The colour is regex-checked by the parser; `<` is escaped anyway, like the design system CSS above.
  const topLoaderStyle = topLoaderCss(store.topLoader ?? TOP_LOADER_DEFAULTS)?.replace(/</g, "\\3c ") ?? null;
  // The seller's coupon pop-up (0114); a failed read only loses the pop-up.
  // Sales pop-up (F-22): real recent orders of this store. Not on shared pages
  // (checkout, orders, account) and never in a builder draft preview.
  // Apps › WhatsApp button: only with a usable number, never in a builder draft preview (like the sales pop-up).
  // Shared pages render it too; the button itself keeps to cart/checkout (when asked) and never shows on account pages.
  const whatsappButton = store.whatsappButton ?? WHATSAPP_BUTTON_DEFAULTS;
  const whatsappDigits = preview ? null : whatsAppButtonDigits(whatsappButton, { whatsapp: store.supportWhatsapp, phone: store.supportPhone });
  // Apps › Countdown bar (F-124k): store pages only (never checkout, orders or account), and never in a draft preview.
  const countdownText = shared || preview ? "" : countdownBarText(store.countdownBar, locale);
  const countdownEndsAt = countdownText ? store.countdownBar.endsAt : null;
  // The reads are independent, so they run together.
  const [popupCoupons, salesFeed, whatsappInstalled, countdownRuns, chatLauncher] = await Promise.all([
    shared
      ? null
      : getCachedSellerPopupCoupons(store.id, store.storeId).catch((error) => {
          console.error("Store coupon pop-up failed to load:", error);
          return [];
        }),
    shared || preview ? [] : loadStoreSalesFeed(store, locale),
    whatsappDigits ? storeHasWhatsAppButton(store.id, store.storeId) : false,
    countdownEndsAt ? storeCountdownBarRuns(store.id, store.storeId, countdownEndsAt) : false,
    // Apps › Tallaby Chat (F-206b): store pages only, and never in a draft preview.
    shared || preview ? null : readChatLauncher(store.id, store.storeId),
  ]);
  const offer = popupCoupons ? pickStoreCouponOffer(popupCoupons) : null;
  // The theme's layout file (F-148) draws nothing on a shared page.
  const layoutSlot = (slot: LayoutSlot) => site?.theme?.layout && !shared && <StoreLayoutSlot store={store} site={site} locale={locale} slot={slot} />;

  return (
    // Links follow the store's default language: on an English store "/x" is English, "/ar/x" Arabic.
    <StoreDefaultLocaleProvider locale={store.defaultLocale}>
    <CurrencyLabelProvider label={store.currencyLabel} currency={store.currency}>
    <StoreOfferProvider offer={offer}>
      {/* The theme toggle's init script may set `data-sf-theme` before hydration. */}
      <div className={cn(storefrontFont.variable, s.root, site && [SITE_ROOT_CLASS, storeFontVariables])}
        {...(site && siteMotionAttrs(site.designSystem.motion))}
        suppressHydrationWarning
      >
        {/* Loading screen (F-96): first in the HTML so it covers the page at once. Store pages only: not shared pages (checkout, orders, account), not draft previews; the cart is skipped by its script. */}
        {!shared && !preview && <StoreLoadingScreen view={store.loadingScreen} />}
        {site && <SiteTheme designSystem={site.designSystem} dark={chromeHasThemeToggle(site.header, site.footer) || themeFilesDrawSwitch(site.theme)} locale={locale} />}
        {/* Dialogs, popovers and toasts render in <body>, outside the site root: give them the store's colors too. */}
        {site && <style dangerouslySetInnerHTML={{ __html: designSystemToCss(site.designSystem, "body", { locale }).replace(/</g, "\\3c ") }} />}
        {/* No design system: the Classic brand, so the top loader (in <body>) still uses the store's colour. */}
        {!site && <style dangerouslySetInnerHTML={{ __html: `body { --sf-brand: ${CLASSIC_TOKENS["--sf-brand"]}; }` }} />}
        {/* Apps › Top loader: a custom colour (--sf-loader) or the bar hidden; nothing for the default brand colour. */}
        {topLoaderStyle && <style dangerouslySetInnerHTML={{ __html: topLoaderStyle }} />}
        {preview && <StorePreviewBanner state={preview} />}
        {countdownEndsAt && countdownRuns && (
          <CountdownBar text={countdownText} endsAt={countdownEndsAt} link={store.countdownBar.link} color={store.countdownBar.color} />
        )}
        {layoutSlot(0)}
        {site ? <StoreSiteChrome store={store} site={site} locale={locale} part="header" passThrough={shared} /> : <StorefrontHeader store={store} />}
        {layoutSlot(1)}
        <main className="flex-1">{children}</main>
        {layoutSlot(2)}
        {site ? <StoreSiteChrome store={store} site={site} locale={locale} part="footer" passThrough={shared} /> : <StorefrontFooter store={store} />}
        {layoutSlot(3)}
        {/* Phones: the bottom navigation (on by default; its cart badge replaces the floating cart bar). */}
        {site && bottomNavOn(site.header) ? <StoreSiteBottomNav site={site} locale={locale} /> : !shared && <MobileCartBar />}
        {/* The cart opens as a sheet from every cart link and after add-to-cart (not on shared pages: orders, checkout). */}
        {!shared && <StoreCartSheet autoOpenCart={store.autoOpenCart} storeName={store.displayName} minOrder={store.minOrder} fontClassName={cn(storefrontFont.variable, site && [SITE_ROOT_CLASS, storeFontVariables])} />}
        <AuthDialogProvider />
        {site && <CarouselRuntime />}
        {site && <PhotoToolsRuntime />}
        {site && <MotionRuntime />}
        {/* Buttons, menus and the cart count of code sections (F-119b); shared pages (checkout, orders, account) draw no code. */}
        {site && !shared && <CodeActions />}
        {site && !shared && <CodeSearchLinks fontClassName={storefrontFont.variable} />}
        {/* Popups of code sections (F-146f): store pages only, never checkout, orders or account; once per visit or visitor, per store. */}
        {site && !shared && <PopupRuntime storeKey={store.storeId} />}
        {!shared && <StorefrontTracking store={store} />}
        {/* First-touch UTM cookie for the Campaigns report (ROADMAP.md F-26a); client-only, pages stay cached. */}
        {!shared && !preview && <CampaignCapture />}
        {!shared && !preview && <AffiliateCapture />}
        {/* Tallaby's store-views tag (SA-01): published pages only, never a draft preview. */}
        {!shared && !preview && storeViewsGtmId && <StoreViewsTag containerId={storeViewsGtmId} storeId={store.storeId} />}
        {salesFeed.length > 0 && (
          <SalesPopup items={salesFeed} delaySeconds={store.salesPopup.delaySeconds} pages={store.salesPopup.pages} />
        )}
        {whatsappDigits && whatsappInstalled && (
          <WhatsAppButton href={whatsAppButtonHref(whatsappDigits, whatsappButton.message)} settings={whatsappButton} />
        )}
        {/* After the WhatsApp button: its styles lift the sales pop-up above both. */}
        {chatLauncher && <StoreChat launcher={chatLauncher} whatsapp={whatsappDigits && whatsappInstalled ? whatsappButton : null} />}
        {offer && <CouponOfferPopup fontClassName={cn(storefrontFont.variable, site && [SITE_ROOT_CLASS, storeFontVariables])} />}
      </div>
    </StoreOfferProvider>
    </CurrencyLabelProvider>
    </StoreDefaultLocaleProvider>
  );
}
