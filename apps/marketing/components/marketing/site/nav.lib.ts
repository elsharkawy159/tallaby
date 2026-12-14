import { appsUrl } from "@/lib/apps-site/apps-urls.lib";
import { themesUrl } from "@/lib/themes/themes-urls.lib";

type NavSite = "themes" | "apps";
type NavItem = { key: string; href: string; site?: NavSite };

/**
 * Header navigation. "key" is the "nav.*" message and the page id for aria-current.
 * An item with "site" links to the home page of that store (themes.tallaby.com,
 * apps.tallaby.com) in the visitor's language, and is never the current page.
 */
export const NAV_ITEMS = [
  { key: "features", href: "/#features" },
  { key: "themeStore", href: "/", site: "themes" },
  { key: "appStore", href: "/", site: "apps" },
  { key: "pricing", href: "/pricing" },
  { key: "faq", href: "/faq" },
] as const satisfies readonly NavItem[];

export type NavKey = (typeof NAV_ITEMS)[number]["key"];

/** The address a nav item opens: a tallaby.com path, or the absolute home page of its store. */
export function navHref(item: NavItem, locale: string): string {
  if (item.site === "themes") return themesUrl(locale, "/");
  if (item.site === "apps") return appsUrl(locale, "/");
  return item.href;
}

/** Which nav item a pathname (without locale prefix) belongs to. Home page sections and the stores are never current. */
export function activeNavKey(pathname: string): NavKey | null {
  const match = NAV_ITEMS.find((item: NavItem) => !item.site && !item.href.includes("#") && (pathname === item.href || pathname.startsWith(item.href + "/")));
  return match?.key ?? null;
}
