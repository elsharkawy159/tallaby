import { appsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";
import { dashboardUrl, subsitePath } from "@/lib/marketing/subsite-urls.lib";

export { dashboardUrl };

/**
 * Addresses on the apps host. A path has no language: "/", "/all", "/bosta" or
 * "/categories/shipping". Arabic is unprefixed and English lives under /en.
 */

/** Same-host link: "/bosta", "/en/bosta", "/en". */
export const appsPath = subsitePath;

/** Absolute address, without a trailing slash for the home page. */
export function appsUrl(locale: string, path: string): string {
  return `${appsOrigin()}${appsPath(locale, path)}`.replace(/\/$/, "");
}

/** hreflang map; x-default is Arabic, as on tallaby.com. */
export function appsHreflang(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(routing.locales.map((locale) => [locale, appsUrl(locale, path)])),
    "x-default": appsUrl(routing.defaultLocale, path),
  };
}

export const appPath = (slug: string): string => `/${slug}`;
export const categoryPath = (category: string): string => `/categories/${category}`;

/** The dashboard page that asks for the store and adds the app to it (`installLinkPath` there checks the same shape). */
export const installHref = (locale: string, slug: string): string => dashboardUrl(locale, `apps/install?app=${slug}`);
