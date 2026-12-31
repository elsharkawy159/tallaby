'use client'

import { useSyncExternalStore } from 'react'
import { isMarketplaceHost } from '@workspace/lib/storefront'
import { isAppsHost } from '@workspace/lib/storefront/platform-hosts'

const noop = () => () => {}

/** The pages of an invite email: their address holds a token (F-202d). */
export const isInvitePath = (pathname: string) => /^\/(?:(?:ar|en)\/)?invite\//.test(pathname)

/**
 * True in the browser on the Tallaby marketplace host, false on seller
 * storefronts and during server rendering (PLAN.md P5-05).
 *
 * Seller storefronts share the root layout, so Tallaby's own tracking checks
 * the host in the browser. Nothing is rendered on the server, which keeps it
 * out of storefront HTML while the layout stays static. Template preview
 * frames on tallaby.com (/template-preview) are not page views either.
 * apps.tallaby.com (F-124) has no Google container of its own yet, so it loads
 * no tag and needs no cookie banner. Nor do the pages of an invite email: their
 * address holds a token that no analytics may see.
 */
export function useIsMarketplaceHost (): boolean {
  return useSyncExternalStore(
    noop,
    () => isMarketplaceHost(window.location.host) && !isAppsHost(window.location.host) && !isInvitePath(window.location.pathname) && window.self === window.top,
    () => false,
  )
}
