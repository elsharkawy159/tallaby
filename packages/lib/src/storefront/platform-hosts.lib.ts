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
 * - `affiliate.<root>`: where a store's affiliates see their clicks, orders and
 *   earnings (ROADMAP.md F-199; sign-in with an emailed code).
 *
 * Three more are served by apps/marketing, not the storefront app:
 *
 * - `docs.<root>`: the public docs (ROADMAP.md F-123,
 *   docs/superpowers/specs/2026-12-03-docs-site-design.md).
 * - `themes.<root>`: the theme store (ROADMAP.md F-122,
 *   docs/superpowers/specs/2026-12-03-theme-store-design.md).
 * - `apps.<root>`: the app store (ROADMAP.md F-124,
 *   docs/superpowers/specs/2026-12-03-app-store-design.md).
 *
 * And four are apps of their own, apps/talent, apps/partners, apps/careers and apps/chat:
 *
 * - `talent.<root>`: Tallaby Talent, where freelancers manage their profile and
 *   services (ROADMAP.md F-189, docs/superpowers/specs/2026-12-29-tallaby-talent-design.md).
 * - `partners.<root>`: Tallaby Partners, where people who refer merchants follow
 *   what they earn (ROADMAP.md F-202, docs/superpowers/specs/2026-12-30-partners-design.md).
 * - `careers.<root>`: Tallaby Careers, where people apply to work at Tallaby and
 *   the team reviews them (ROADMAP.md F-203, docs/superpowers/specs/2026-12-30-careers-design.md).
 * - `chat.<root>`: Tallaby Chat for stores that aren't on Tallaby (ROADMAP.md
 *   F-206f, docs/plans/tallaby-chat.md).
 *
 * All these names are in RESERVED_SUBDOMAINS, so they are never a store.
 * `<root>` is NEXT_PUBLIC_ROOT_DOMAIN (`tallaby.com`; `localhost:3000` in
 * development, where the origin is `http://account.localhost:3000`, like
 * `storeUrl`). Edge-safe: the ecommerce proxy and client code import it.
 */

export const ACCOUNT_SUBDOMAIN = "account";
export const TEMPLATE_PREVIEW_SUBDOMAIN = "preview";
export const SOUQ_SUBDOMAIN = "souq";
export const SOUQ_ALIAS_SUBDOMAIN = "souk";
export const AFFILIATE_SUBDOMAIN = "affiliate";
export const DOCS_SUBDOMAIN = "docs";
export const THEMES_SUBDOMAIN = "themes";
export const APPS_SUBDOMAIN = "apps";
export const TALENT_SUBDOMAIN = "talent";
export const PARTNERS_SUBDOMAIN = "partners";
export const CAREERS_SUBDOMAIN = "careers";
export const CHAT_SUBDOMAIN = "chat";

/** apps/marketing's `next dev` port: the local root (`localhost:3000`) is the storefront app. */
const LOCAL_MARKETING_PORT = 3004;
const LOCAL_TALENT_PORT = 3005;
const LOCAL_PARTNERS_PORT = 3006;
const LOCAL_CAREERS_PORT = 3007;
const LOCAL_CHAT_PORT = 3008;

function platformOrigin(subdomain: string): string {
  return `${isLocalStorefrontRoot() ? "http" : "https"}://${subdomain}.${storefrontRootDomain()}`;
}

/** Origin of a subdomain apps/marketing serves. */
function marketingOrigin(subdomain: string): string {
  return isLocalStorefrontRoot() ? `http://${subdomain}.localhost:${LOCAL_MARKETING_PORT}` : platformOrigin(subdomain);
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

/** `https://affiliate.tallaby.com` (no trailing slash). */
export function affiliateOrigin(): string {
  return platformOrigin(AFFILIATE_SUBDOMAIN);
}

/** True for a request to `affiliate.<root>` (any port). */
export function isAffiliateHost(host: string | null | undefined): boolean {
  return isPlatformSubdomainHost(host, AFFILIATE_SUBDOMAIN);
}

/**
 * `https://docs.tallaby.com` (no trailing slash). In development it is
 * `http://docs.localhost:3004`: the docs run in apps/marketing, whose port is
 * not the one in NEXT_PUBLIC_ROOT_DOMAIN.
 */
export function docsOrigin(): string {
  return marketingOrigin(DOCS_SUBDOMAIN);
}

/** True for a request to `docs.<root>` (any port). */
export function isDocsHost(host: string | null | undefined): boolean {
  return isPlatformSubdomainHost(host, DOCS_SUBDOMAIN);
}

/** `https://themes.tallaby.com` (no trailing slash); `http://themes.localhost:3004` in development, as the docs. */
export function themesOrigin(): string {
  return marketingOrigin(THEMES_SUBDOMAIN);
}

/** True for a request to `themes.<root>` (any port). */
export function isThemesHost(host: string | null | undefined): boolean {
  return isPlatformSubdomainHost(host, THEMES_SUBDOMAIN);
}

/** `https://apps.tallaby.com` (no trailing slash); `http://apps.localhost:3004` in development, as the docs. */
export function appsOrigin(): string {
  return marketingOrigin(APPS_SUBDOMAIN);
}

/** True for a request to `apps.<root>` (any port). */
export function isAppsHost(host: string | null | undefined): boolean {
  return isPlatformSubdomainHost(host, APPS_SUBDOMAIN);
}

/** `https://talent.tallaby.com` (no trailing slash). In development, plain localhost, so the session cookie is shared with the dashboard. */
export function talentOrigin(): string {
  return isLocalStorefrontRoot() ? `http://localhost:${LOCAL_TALENT_PORT}` : platformOrigin(TALENT_SUBDOMAIN);
}

/** tallaby.com itself, where the links of partners and employees lead. */
export function mainSiteOrigin(): string {
  return isLocalStorefrontRoot() ? `http://localhost:${LOCAL_MARKETING_PORT}` : `https://${storefrontRootDomain()}`;
}

/** `https://partners.tallaby.com` (no trailing slash). In development, plain localhost, as Talent. */
export function partnersOrigin(): string {
  return isLocalStorefrontRoot() ? `http://localhost:${LOCAL_PARTNERS_PORT}` : platformOrigin(PARTNERS_SUBDOMAIN);
}

/** `https://careers.tallaby.com` (no trailing slash). In development, plain localhost, as Talent. */
export function careersOrigin(): string {
  return isLocalStorefrontRoot() ? `http://localhost:${LOCAL_CAREERS_PORT}` : platformOrigin(CAREERS_SUBDOMAIN);
}

/** `https://chat.tallaby.com` (no trailing slash). In development, plain localhost, as Talent. */
export function chatOrigin(): string {
  return isLocalStorefrontRoot() ? `http://localhost:${LOCAL_CHAT_PORT}` : platformOrigin(CHAT_SUBDOMAIN);
}
