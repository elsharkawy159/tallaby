import { hostnameOf, isLocalStorefrontRoot, storefrontRootDomain } from "./index";

/**
 * Reserved subdomains the storefront app (apps/ecommerce) serves. The first
 * two hold pages that used to live on tallaby.com, now served by apps/marketing
 * (docs/plans/hetzner-migration.md, "Marketing split"; owner, 2026-11-19):
 *
 * - `account.<root>`: the shared customer pages (/auth, /cart, /orders,
 *   /profile …) and their API routes (OAuth start and callback for custom
 *   domains, digital downloads, payment returns).
 * - `preview.<root>`: the full-page template preview (/template-preview,
 *   /dev-library) and its card screenshots (/template-previews/*.webp).
 *
 * - `souq.<root>`: Tallaby Souq, the marketplace of every store
 *   (docs/plans/souq-marketplace.md, F-118c).
 * - `souk.<root>`: an alias that only redirects (308) to `souq.<root>`.
 *
 * All four names are in RESERVED_SUBDOMAINS, so they are never a store.
 * `<root>` is NEXT_PUBLIC_ROOT_DOMAIN (`tallaby.com`; `localhost:3000` in
 * development, where the origin is `http://account.localhost:3000`, like
 * `storeUrl`). Edge-safe: the ecommerce proxy and client code import it.
 */

export const ACCOUNT_SUBDOMAIN = "account";
export const TEMPLATE_PREVIEW_SUBDOMAIN = "preview";
export const SOUQ_SUBDOMAIN = "souq";
export const SOUQ_ALIAS_SUBDOMAIN = "souk";

function platformOrigin(subdomain: string): string {
  return `${isLocalStorefrontRoot() ? "http" : "https"}://${subdomain}.${storefrontRootDomain()}`;
}

function isPlatformSubdomainHost(host: string | null | undefined, subdomain: string): boolean {
  const hostname = hostnameOf(host);
  return hostname !== "" && hostname === hostnameOf(`${subdomain}.${storefrontRootDomain()}`);
}

/** `https://account.tallaby.com` (no trailing slash). */
export function accountOrigin(): string {
  return platformOrigin(ACCOUNT_SUBDOMAIN);
}

/** `https://preview.tallaby.com` (no trailing slash). */
export function templatePreviewOrigin(): string {
  return platformOrigin(TEMPLATE_PREVIEW_SUBDOMAIN);
}

/** True for a request to `account.<root>` (any port). */
export function isAccountHost(host: string | null | undefined): boolean {
  return isPlatformSubdomainHost(host, ACCOUNT_SUBDOMAIN);
}

/** True for a request to `preview.<root>` (any port). */
export function isTemplatePreviewHost(host: string | null | undefined): boolean {
  return isPlatformSubdomainHost(host, TEMPLATE_PREVIEW_SUBDOMAIN);
}

/** `https://souq.tallaby.com` (no trailing slash). */
export function souqOrigin(): string {
  return platformOrigin(SOUQ_SUBDOMAIN);
}

/** True for a request to `souq.<root>` (any port). */
export function isSouqHost(host: string | null | undefined): boolean {
  return isPlatformSubdomainHost(host, SOUQ_SUBDOMAIN);
}

/** True for a request to `souk.<root>` (any port), the alias that redirects to Souq. */
export function isSouqAliasHost(host: string | null | undefined): boolean {
  return isPlatformSubdomainHost(host, SOUQ_ALIAS_SUBDOMAIN);
}
