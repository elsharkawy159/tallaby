import { appsUrl } from "@/lib/apps-site/apps-urls.lib";
import { docsUrl } from "@/lib/docs/docs-urls.lib";
import { isCompareHubPublic } from "@/lib/marketing/compare.lib";
import { localizedUrl } from "@/lib/marketing/seo.lib";
import { themesUrl } from "@/lib/themes/themes-urls.lib";

/** The four public Tallaby sites. Each footer links to the home page of the other three. */
export const SISTER_SITES = ["www", "themes", "apps", "docs"] as const;
export type SisterSite = (typeof SISTER_SITES)[number];

/**
 * The absolute home page of a site in the visitor's language. It uses each site's
 * own URL helper, so the language rules stay there (docs: English unprefixed;
 * the others: Arabic unprefixed).
 */
export function sisterSiteHome(site: SisterSite, locale: string): string {
  switch (site) {
    case "www":
      return localizedUrl(locale, "/");
    case "themes":
      return themesUrl(locale, "/");
    case "apps":
      return appsUrl(locale, "/");
    case "docs":
      return docsUrl(locale, "/");
  }
}

/** The home pages of the other three sites, for a footer on `from`. */
export function sisterSiteLinks(from: SisterSite, locale: string): { site: SisterSite; href: string }[] {
  return SISTER_SITES.filter((site) => site !== from).map((site) => ({ site, href: sisterSiteHome(site, locale) }));
}

export type FooterHubKey = "industries" | "solutions" | "compare";

/**
 * The www hubs the site footer links on every page, so Google can reach them
 * (and their child pages) in one click. /compare joins only while the hub is
 * public: a gated or noindex compare hub is never linked from public pages.
 */
export function footerHubLinks(compareHubPublic: boolean = isCompareHubPublic()): { href: string; key: FooterHubKey }[] {
  return [
    { href: "/industries", key: "industries" },
    { href: "/solutions", key: "solutions" },
    ...(compareHubPublic ? [{ href: "/compare", key: "compare" as const }] : []),
  ];
}
