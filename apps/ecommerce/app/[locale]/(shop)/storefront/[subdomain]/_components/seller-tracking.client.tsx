"use client";

import { useEffect } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { StorefrontTrackingConfig } from "@workspace/lib/integrations";
import { isValidIntegrationId } from "@workspace/lib/integrations/validate";
import { markStoreTrackingReady, setStoreMetaBlockedEvents, setStoreMetaPurchaseOnlyTo } from "@/lib/storefront-events.client";
import { metaPixelSnippet, snapPixelSnippet, tiktokPixelSnippet } from "@/lib/store-pixel-snippets.lib";
import { STORE_TRACKING_CONSENT_COOKIE } from "@/lib/storefront-consent";
import { mirrorTrackingConsentCookie, useTrackingConsent, writeTrackingConsent } from "@/lib/tracking-consent.client";

/**
 * The store's own tracking apps (PLAN.md §9, P7-03), loaded only after the
 * visitor accepts (D19). The choice is kept per store host in localStorage
 * (tracking-consent.client.ts, shared with tallaby.com's banner).
 * Scripts are fixed templates; each id is checked again here before it is
 * written into one.
 */

export function SellerTracking({ config }: { config: StorefrontTrackingConfig }) {
  const t = useTranslations("storefront.consent");
  const consent = useTrackingConsent();

  const metaSnippet = metaPixelSnippet(config.metaPixelIds);
  const ga4Id = isValidIntegrationId("google_analytics", config.ga4MeasurementId) ? config.ga4MeasurementId : null;
  const gtmId = isValidIntegrationId("google_tag_manager", config.gtmContainerId) ? config.gtmContainerId : null;
  const tiktokSnippet = tiktokPixelSnippet(config.tiktokPixelIds);
  const snapSnippet = snapPixelSnippet(config.snapPixelIds);
  const any = Boolean(metaSnippet || ga4Id || gtmId || tiktokSnippet || snapSnippet);
  // F-30: Meta events this store does not send from the browser (server-computed).
  const metaBlockedKey = (config.metaBlockedEvents ?? []).join(",");

  // F-120: Purchase on delivery reaches the main pixel only; the others still get it here.
  const metaPurchaseOnlyToKey = config.metaPurchaseOnDelivery ? config.metaPixelIds.slice(1).join(",") : "";

  // Choices made before the cookie existed (localStorage only) are mirrored once.
  useEffect(() => {
    if ((consent === "granted" || consent === "denied") && !document.cookie.includes(`${STORE_TRACKING_CONSENT_COOKIE}=${consent}`)) {
      mirrorTrackingConsentCookie(consent);
    }
  }, [consent]);

  // Once the snippets have defined their queues (fbq / gtag / dataLayer / ttq / snaptr),
  // release the commerce events that fired before (P7-04).
  useEffect(() => {
    if (!any || consent !== "granted") return;
    let tries = 0;
    const timer = setInterval(() => {
      const loaded =
        (!metaSnippet || typeof window.fbq === "function") &&
        (!ga4Id || typeof window.gtag === "function") &&
        (!gtmId || Array.isArray(window.dataLayer)) &&
        (!tiktokSnippet || typeof window.ttq?.track === "function") &&
        (!snapSnippet || typeof window.snaptr === "function");
      if (loaded || ++tries > 100) {
        clearInterval(timer);
        if (loaded) {
          setStoreMetaBlockedEvents(metaBlockedKey ? metaBlockedKey.split(",") : []);
          setStoreMetaPurchaseOnlyTo(metaPurchaseOnlyToKey ? metaPurchaseOnlyToKey.split(",") : []);
          markStoreTrackingReady();
        }
      }
    }, 100);
    return () => clearInterval(timer);
  }, [any, consent, metaSnippet, ga4Id, gtmId, tiktokSnippet, snapSnippet, metaBlockedKey, metaPurchaseOnlyToKey]);

  if (!any) return null;

  if (consent === "pending" || consent === "denied") return null;

  if (consent === "unset") {
    return (
      <div
        role="region"
        aria-label={t("label")}
        className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-2xl border bg-background p-4 text-sm shadow-lg"
      >
        <p className="min-w-0 flex-1 text-pretty">{t("text")}</p>
        <div className="flex gap-2">
          <button
            type="button"
            className="rounded-xl border px-4 py-2 font-medium"
            onClick={() => writeTrackingConsent("denied")}
          >
            {t("decline")}
          </button>
          <button
            type="button"
            className="rounded-xl bg-foreground px-4 py-2 font-medium text-background"
            onClick={() => writeTrackingConsent("granted")}
          >
            {t("accept")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {metaSnippet && (
        <Script
          id="store-meta-pixel"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: metaSnippet,
          }}
        />
      )}
      {ga4Id && (
        <>
          <Script
            id="store-ga4-loader"
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`}
          />
          <Script
            id="store-ga4-init"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4Id}');`,
            }}
          />
        </>
      )}
      {gtmId && (
        <Script
          id="store-gtm"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`,
          }}
        />
      )}
      {tiktokSnippet && (
        <Script
          id="store-tiktok-pixel"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: tiktokSnippet,
          }}
        />
      )}
      {snapSnippet && (
        <>
          <Script
            id="store-snap-pixel"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: snapSnippet,
            }}
          />
          <SnapPageViews />
        </>
      )}
    </>
  );
}

/**
 * The page the Snap snippet already counted. Module scope, not a ref, so a
 * remount (storefront ↔ checkout layouts, where next/script does not run the
 * snippet again) still counts the page it lands on.
 */
let snapLastPath: string | null = null;

/** Snap does not follow client navigation: one PAGE_VIEW per new path (F-103). */
function SnapPageViews() {
  const pathname = usePathname();
  useEffect(() => {
    if (snapLastPath === null) {
      snapLastPath = pathname;
      return;
    }
    if (pathname === snapLastPath) return;
    snapLastPath = pathname;
    try {
      if (typeof window.snaptr === "function") window.snaptr("track", "PAGE_VIEW");
    } catch {
      // A blocked tracker must never break the store.
    }
  }, [pathname]);
  return null;
}
