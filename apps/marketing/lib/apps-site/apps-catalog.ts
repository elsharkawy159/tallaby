import { APPS, getApp, localize, type AppCategory, type AppId, type AppManifest } from "@workspace/apps";
import { themeSearchText } from "@/lib/themes/theme-filters.lib";

/**
 * What apps.tallaby.com shows (ROADMAP.md F-124): the App Center registry
 * (@workspace/apps), so a new manifest appears here with the next deploy.
 * No prices on the site (owner, 2026-11-05): the dashboard shows an app's cost
 * before the seller turns it on.
 */

/**
 * - `open`: a seller can add it now.
 * - `request`: not open yet, the seller can ask for it (F-62).
 * - `soon`: not open yet.
 */
export type AppAvailability = "open" | "request" | "soon";

/**
 * Built, but waiting for something outside the code, so not on the site at all:
 * WhatsApp order confirmation waits for Meta to approve its message (F-109), and
 * its text promises automatic messages. Remove it here, and write its docs page,
 * when the Admin switch goes on.
 */
const HIDDEN: ReadonlySet<AppId> = new Set<AppId>(["whatsapp"]);

/** Every app with a page here. */
export const SITE_APPS: readonly AppManifest[] = APPS.filter(({ id }) => !HIDDEN.has(id));

export const findSiteApp = (slug: string): AppManifest | null => SITE_APPS.find((app) => app.slug === slug) ?? null;

/** Set in Admin, not in the manifest. */
export type AppSwitches = { tallabyPayLive: boolean };

export function appAvailability(app: AppManifest, { tallabyPayLive }: AppSwitches): AppAvailability {
  if (app.installMode === "request") return "request";
  if (app.status === "coming_soon") return "soon";
  return app.id === "tallaby_pay" && !tallabyPayLive ? "soon" : "open";
}

/** One app in a list, in one language. `search`: what the search box reads, in both. */
export type AppListItem = {
  id: AppId;
  slug: string;
  category: AppCategory;
  name: string;
  summary: string;
  availability: AppAvailability;
  search: string;
};

export function appListItem(app: AppManifest, locale: string, switches: AppSwitches): AppListItem {
  return {
    id: app.id,
    slug: app.slug,
    category: app.category,
    name: localize(app.name, locale),
    summary: localize(app.summary, locale),
    availability: appAvailability(app, switches),
    search: themeSearchText([...[app.name, app.vendor, app.summary, app.description].flatMap(({ ar, en }) => [ar, en]), ...app.keywords]),
  };
}

export const isOpen = ({ availability }: Pick<AppListItem, "availability">): boolean => availability === "open";

/** Every app, in the App Center's order, the ones that aren't open yet last. */
export function appList(locale: string, switches: AppSwitches): AppListItem[] {
  const items = SITE_APPS.map((app) => appListItem(app, locale, switches));
  return [...items.filter(isOpen), ...items.filter((item) => !isOpen(item))];
}

/**
 * The home page's rows, by what the seller wants to do; `apps.goals.<id>` holds
 * the words. An app that isn't open is left out of its row.
 */
export const APP_GOALS = [
  { id: "sell", category: "marketing", apps: ["bundles", "quantity_offers", "cross_sell", "coupons"] },
  { id: "pay", category: "payments", apps: ["tallaby_pay", "paymob", "kashier", "easykash"] },
  { id: "protect", category: "orders", apps: ["order_protection", "missed_orders", "min_order", "downsell"] },
  { id: "measure", category: "tracking", apps: ["meta_pixel", "tiktok_pixel", "snapchat_pixel", "google_analytics"] },
  { id: "storefront", category: "storefront", apps: ["whatsapp_button", "size_chart", "store_app", "languages"] },
  { id: "time", category: "ai", apps: ["ai_assistants", "bosta", "google_sheets", "developer_api"] },
] as const satisfies readonly { id: string; category: AppCategory; apps: readonly AppId[] }[];

/** Other open apps to show under one, its own category first. */
export function relatedApps(items: readonly AppListItem[], app: Pick<AppListItem, "id" | "category">, limit: number): AppListItem[] {
  const open = items.filter((item) => item.id !== app.id && isOpen(item));
  return [...open.filter((item) => item.category === app.category), ...open.filter((item) => item.category !== app.category)].slice(0, limit);
}

/** The manifest of a listed app (its colours, logo and long text). */
export const manifestOf = (id: AppId): AppManifest => getApp(id)!;

/** The app's logo file on this site: the manifest's path, kept in public/app-logos as in the dashboard. Null: draw its glyph. */
export const appLogoSrc = (app: AppManifest): string | null => (app.id === "tallaby_pay" ? "/logo-mark.png" : (app.icon.image ?? null));
