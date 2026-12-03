import { routing } from "@/i18n/routing";
import { DASHBOARD_URL } from "./site.lib";

/**
 * Addresses on themes.tallaby.com and apps.tallaby.com. A path has no language:
 * "/", "/themes/vella" or "/bosta". Arabic is unprefixed and English lives under /en.
 */

/** Same-host link: "/bosta", "/en/bosta", "/en". */
export function subsitePath(locale: string, path: string): string {
  if (locale === routing.defaultLocale) return path;
  return `/${locale}${path.replace(/^\/(?=#|$)/, "")}`;
}

/** A dashboard page in the visitor's language: "login", "signup", "themes/use?theme=vella". */
export function dashboardUrl(locale: string, path: string): string {
  return `${DASHBOARD_URL}${locale === routing.defaultLocale ? "" : `${locale}/`}${path}`;
}
