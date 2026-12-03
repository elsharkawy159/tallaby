'use client'

import { useEffect } from 'react'
import Script from 'next/script'
import { useIsMarketplaceHost, useIsSouqHost } from '@/lib/marketplace/marketplace-host.client'
import { clearTagCookies, useTrackingConsent } from '@/lib/tracking-consent.client'

/** tallaby.com's GA4 stream. */
export const MARKETPLACE_MEASUREMENT_ID = 'G-ET1FTMXB9X'
/** Tallaby Souq's own GA4 stream (owner, 2026-12-02). */
export const SOUQ_MEASUREMENT_ID = 'G-YHQTX2QZYF'
/** Souq's Tag Manager container and the GA4 id inside it, a second property (owner, 2026-12-03). */
export const SOUQ_GTM = { container: 'GTM-TVDJ5KL2', measurementId: 'G-EJWRJFYSDR' }

/**
 * Google's Tag Manager snippet. The `gtm.start` event is what fires the
 * container's page view tag; the container holds the GA4 id.
 */
export function gtmSnippet (containerId: string): string {
  return `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${containerId}');`
}

/** The GA4 id for this host, or null where Tallaby's GA never loads (seller storefronts, preview frames). */
export function measurementIdFor (isMarketplace: boolean, isSouq: boolean): string | null {
  if (isSouq) return SOUQ_MEASUREMENT_ID
  return isMarketplace ? MARKETPLACE_MEASUREMENT_ID : null
}

/**
 * Tallaby's GA4 tag. tallaby.com and Tallaby Souq (each with its own stream),
 * never on seller storefronts (PLAN.md P5-05), and only after the visitor
 * accepts (F-70a). A loaded script can't be unloaded, so a decline sets Google's own off switch: no more hits from this
 * page, and the tag doesn't load at all on the next one. Accepting again turns
 * it back on; next/script doesn't run the same id twice, so no second page view.
 * `lazyOnload` waits for the page's `load` event and then an idle moment, so
 * gtag.js stays off first paint and hydration (owner, 2026-11-15).
 */
export function GoogleAnalytics () {
  // Souq is a marketplace host too (F-118): its own measurement id, same consent.
  const isSouq = useIsSouqHost()
  const isMarketplace = useIsMarketplaceHost()
  const consent = useTrackingConsent()
  const MEASUREMENT_ID = measurementIdFor(isMarketplace, isSouq)

  useEffect(() => {
    if (!MEASUREMENT_ID || consent === 'pending') return
    const flags = window as unknown as Record<string, unknown>
    flags[`ga-disable-${MEASUREMENT_ID}`] = consent !== 'granted'
    if (isSouq) flags[`ga-disable-${SOUQ_GTM.measurementId}`] = consent !== 'granted'
    if (consent === 'denied') clearTagCookies()
  }, [MEASUREMENT_ID, isSouq, consent])

  if (!MEASUREMENT_ID || consent !== 'granted') return null

  return (
    <>
      <Script
        id="ga4-loader"
        strategy="lazyOnload"
        src={`https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`}
      />
      <Script
        id="ga4-init"
        strategy="lazyOnload"
        dangerouslySetInnerHTML={{
          __html: `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${MEASUREMENT_ID}');
          `.trim(),
        }}
      />
      {isSouq && (
        <Script
          id="souq-gtm"
          strategy="lazyOnload"
          dangerouslySetInnerHTML={{ __html: gtmSnippet(SOUQ_GTM.container) }}
        />
      )}
    </>
  )
}
