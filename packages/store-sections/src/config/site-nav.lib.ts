import type { NavPage } from "../core/types";
import { navPages } from "./product-page.lib";
import type { SitePage } from "./schema";
import { isStoreLanguage } from "./store-languages";

/** What a menu needs of a site page. */
export type SiteNavPage = Pick<SitePage, "slug" | "isHome" | "name" | "names" | "showInNav" | "kind">;

/**
 * The pages a published site's menus link to (`ctx.pages`): the home page and
 * every page shown in the nav, never a template page (the layout of a shop
 * route, like /products/{slug}, not a page of its own). Each is named in the visitor's
 * language (`names`), else the default language's `name` (revisions
 * published before `names`).
 */
export function siteNavPages(site: { pages: readonly SiteNavPage[] }, locale: string): NavPage[] {
  return navPages({ pages: [...site.pages] })
    .filter((page) => page.isHome || page.showInNav !== false)
    .map((page) => ({ name: page.names?.[isStoreLanguage(locale) ? locale : "ar"] ?? page.name, href: page.isHome ? "/" : `/${page.slug}`, isHome: page.isHome }))
    .map((page) => ({ ...page, name: page.isHome && locale === "en" && page.name === "الرئيسية" ? "Home" : page.name }));
}
