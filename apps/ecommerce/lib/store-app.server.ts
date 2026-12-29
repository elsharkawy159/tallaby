import { appIconVersion } from "@workspace/lib/stores/app";
import { getRequestStoreSubdomain, getStorefrontBySubdomain, isStorefrontOfflineForVisitors } from "@/lib/storefront.server";

/**
 * The name and pictures of the store the request's host serves, offline or
 * not: its tab icon and share card stand in for Tallaby's on every page of
 * the host, the store-offline page included. Null on tallaby.com.
 */
export async function getRequestStoreBranding() {
  const subdomain = await getRequestStoreSubdomain();
  if (!subdomain) return null;
  const store = await getStorefrontBySubdomain(subdomain);
  if (!store) return null;
  // The icon is the favicon (owner, 2026-10-29), else the logo, else initials.
  const image = store.faviconUrl || store.logoUrl || null;
  return { store, image, iconVersion: appIconVersion(image, store.displayName) };
}

/**
 * The store app (PWA, ROADMAP.md F-36) of the request's host: the published
 * store a subdomain or custom domain serves, or null on tallaby.com and for an
 * offline store (CLAUDE.md rule 12), which then get the Tallaby manifest.
 */
export async function getRequestStoreApp() {
  const branding = await getRequestStoreBranding();
  if (!branding || (await isStorefrontOfflineForVisitors(branding.store))) return null;
  // start_url "/" opens the store's default language (owner, 2026-11-14).
  return { ...branding, locale: branding.store.defaultLocale };
}
