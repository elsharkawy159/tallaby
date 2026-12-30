'use client'

import { useSyncExternalStore } from 'react'
import { isMarketplaceHost } from '@workspace/lib/storefront'
import { isAffiliateHost, isSouqAliasHost, isSouqHost } from '@workspace/lib/storefront/platform-hosts'

const noop = () => () => {}

/**
 * True in the browser on the Tallaby marketplace host, false on seller
 * storefronts and during server rendering (PLAN.md P5-05).
 *
 * Seller storefronts share the root layout, so Tallaby's own tracking checks
 * the host in the browser. Nothing is rendered on the server, which keeps it
 * out of storefront HTML while the layout stays static. Template preview
 * frames on tallaby.com (/template-preview) are not page views either, and
 * affiliate.<root> (F-199) is one person's earnings: no tracking, so no cookie banner.
 */
export function useIsMarketplaceHost (): boolean {
  return useSyncExternalStore(
    noop,
    () => isMarketplaceHost(window.location.host) && !isAffiliateHost(window.location.host) && window.self === window.top,
    () => false,
  )
}

/**
 * True in the browser on Tallaby Souq (`souq.<root>`, or its `souk.` alias
 * before the redirect), false elsewhere and during server rendering. Souq is a
 * marketplace host for isMarketplaceHost; it gets its own GA4 stream behind the
 * same consent as tallaby.com (owner, 2026-12-02; was off in F-118 R1).
 */
export function useIsSouqHost (): boolean {
  return useSyncExternalStore(
    noop,
    () => isSouqHost(window.location.host) || isSouqAliasHost(window.location.host),
    () => false,
  )
}
