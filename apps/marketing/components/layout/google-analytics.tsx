'use client'

import { useEffect } from 'react'
import Script from 'next/script'
import { isDocsHost, isThemesHost } from '@workspace/lib/storefront/platform-hosts'
import { useIsMarketplaceHost } from '@/lib/marketplace/marketplace-host.client'
import { clearTagCookies, useTrackingConsent } from '@/lib/tracking-consent.client'

const MEASUREMENT_ID = 'G-ET1FTMXB9X'

/** docs. and themes.tallaby.com: a Tag Manager container each, and the GA4 id inside it (owner, 2026-12-03). */
export const DOCS_GTM = { container: 'GTM-W3KC8LRM', measurementId: 'G-RRV5ZGH13F' }
export const THEMES_GTM = { container: 'GTM-TF6V4BFT', measurementId: 'G-3PCYPGMJ4B' }

/** The container of this host, or null on tallaby.com, which loads its GA4 id directly. */
export function gtmFor (host: string) {
  if (isDocsHost(host)) return DOCS_GTM
  return isThemesHost(host) ? THEMES_GTM : null
}

/**
 * Google's Tag Manager snippet. The `gtm.start` event is what fires the
 * container's page view tag; the container holds the GA4 id.
 */
export function gtmSnippet (containerId: string): string {
  return `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${containerId}');`
}

/**
 * Tallaby's GA4 tag. tallaby.com, docs. and themes., each with its own property, never on seller storefronts (PLAN.md
 * P5-05), and only after the visitor accepts (F-70a). A loaded script can't be
 * unloaded, so a decline sets Google's own off switch: no more hits from this
 * page, and the tag doesn't load at all on the next one. Accepting again turns
 * it back on; next/script doesn't run the same id twice, so no second page view.
 * `lazyOnload` waits for the page's `load` event and then an idle moment, so
 * gtag.js stays off first paint and hydration (owner, 2026-11-15).
 */
export function GoogleAnalytics () {
  const isMarketplace = useIsMarketplaceHost()
  // Only true in the browser, so `window` is there.
  const gtm = isMarketplace ? gtmFor(window.location.host) : null
  const measurementId = gtm?.measurementId ?? MEASUREMENT_ID
  const consent = useTrackingConsent()

  useEffect(() => {
    if (!isMarketplace || consent === 'pending') return
    const flags = window as unknown as Record<string, unknown>
    flags[`ga-disable-${measurementId}`] = consent !== 'granted'
    if (consent === 'denied') clearTagCookies()
  }, [isMarketplace, measurementId, consent])

  if (!isMarketplace || consent !== 'granted') return null

  if (gtm) {
    return <Script id="gtm" strategy="lazyOnload" dangerouslySetInnerHTML={{ __html: gtmSnippet(gtm.container) }} />
  }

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
    </>
  )
}
