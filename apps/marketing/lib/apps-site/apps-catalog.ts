import { APPS, getApp, localize, type AppCategory, type AppId, type AppManifest } from "@workspace/apps";
import { cartReminderChannelOf } from "@workspace/lib/cart-reminders";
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

/** Every app with a page here: all but the ones their manifest hides. */
export const SITE_APPS: readonly AppManifest[] = APPS.filter(({ hidden }) => !hidden);

export const findSiteApp = (slug: string): AppManifest | null => SITE_APPS.find((app) => app.slug === slug) ?? null;

/** Set in Admin, not in the manifest. */
export type AppSwitches = {
  tallabyPayLive: boolean;
  /** The cart reminder apps that are on (F-158); none when left out. */
  cartReminders?: readonly AppId[];
};

export function appAvailability(app: AppManifest, { tallabyPayLive, cartReminders = [] }: AppSwitches): AppAvailability {
  if (app.installMode === "request") return "request";
  if (app.status === "coming_soon") return "soon";
  if (cartReminderChannelOf(app.id) && !cartReminders.includes(app.id)) return "soon";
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
 * the words. An app that isn't open is left out of its row. Two rows a line on
 * wide screens, so keep an even count. No row names one shipping company alone.
 */
export const APP_GOALS = [
  { id: "sell", category: "marketing", apps: ["bundles", "quantity_offers", "cross_sell", "coupons"] },
  { id: "reach", category: "marketing", apps: ["tallaby_souq", "email_campaigns", "product_feeds", "newsletter_subscribers"] },
  { id: "pay", category: "payments", apps: ["tallaby_pay", "paymob", "kashier", "easykash"] },
  { id: "protect", category: "orders", apps: ["order_protection", "cod_deposit", "missed_orders", "min_order"] },
  { id: "measure", category: "tracking", apps: ["meta_pixel", "tiktok_pixel", "snapchat_pixel", "google_analytics"] },
  { id: "storefront", category: "storefront", apps: ["reviews", "whatsapp_button", "size_chart", "languages"] },
  { id: "brand", category: "storefront", apps: ["custom_domain", "store_app", "remove_branding", "qr_codes"] },
  { id: "found", category: "storefront", apps: ["store_seo", "blog", "forms", "google_search_console"] },
  { id: "team", category: "orders", apps: ["staff", "phone_alerts", "own_riders", "delivery_rules"] },
  { id: "time", category: "ai", apps: ["ai_assistants", "inventory", "google_sheets", "developer_api"] },
] as const satisfies readonly { id: string; category: AppCategory; apps: readonly AppId[] }[];

/** Not-open apps of the same category shown under an app, at most: they name the other companies coming (a shipping app is never alone). */
const RELATED_SOON = 2;

/**
 * Other apps to show under one: its open neighbours in the category, then up
 * to two of the category's coming ones, then open apps that work in the same
 * place (orders, checkout…), then the rest of the open apps.
 */
export function relatedApps(items: readonly AppListItem[], app: Pick<AppListItem, "id" | "category">, limit: number): AppListItem[] {
  const at = items.findIndex((item) => item.id === app.id);
  // From the app onwards, then round to the start: every app gets linked, not only a category's first six.
  const others = [...items.slice(at + 1), ...items.slice(0, Math.max(at, 0))];
  const sameCategory = others.filter((item) => item.category === app.category);
  const surfaces = new Set<string>(getApp(app.id)?.surfaces ?? []);
  const shares = (item: AppListItem) => manifestOf(item.id).surfaces.some((surface) => surfaces.has(surface));
  const elsewhere = others.filter((item) => item.category !== app.category && isOpen(item));
  const ranked = [
    ...sameCategory.filter(isOpen),
    ...sameCategory.filter((item) => !isOpen(item)).slice(0, RELATED_SOON),
    ...elsewhere.filter(shares),
    ...elsewhere.filter((item) => !shares(item)),
  ];
  return ranked.slice(0, limit);
}

/** The manifest of a listed app (its colours, logo and long text). */
export const manifestOf = (id: AppId): AppManifest => getApp(id)!;

/** The app's logo file on this site: the manifest's path, kept in public/app-logos as in the dashboard. Null: draw its glyph. */
export const appLogoSrc = (app: AppManifest): string | null => (app.id === "tallaby_pay" ? "/logo-mark.png" : (app.icon.image ?? null));
