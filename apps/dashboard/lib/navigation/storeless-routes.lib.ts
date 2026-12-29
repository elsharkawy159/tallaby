/**
 * Store-less dashboard links (e.g. `dashboard.tallaby.com/settings/payments`):
 * a link the owner can send every seller, which opens that page for the
 * seller's own store, `/stores/<their store id>/settings/payments`. The store
 * is the sidebar's selected one (`getSellerStores().selected`): navigation
 * only, never a write target (CLAUDE.md rule 5). Pure, so both directions are
 * unit-tested; the redirect pages live in `app/[locale]/(main)`.
 *
 * Store-less forms (each maps to `/stores/<id>/…`):
 * - `/<section>/…` for the store sections with no account page of their own
 *   (`TOP_LEVEL_STORE_SECTIONS`);
 * - `/settings/<store settings page>/…` (`STORE_SETTINGS_PAGES`); the account
 *   pages `plan` and `fulfillment` are not store links, and `/settings` itself
 *   has its own redirect page (to the store's General settings);
 * - `/stores/<section>/…` for every store section (`STORE_SECTIONS`), the only
 *   form for sections whose top-level path is an account page (`/shipping`,
 *   `/settings`).
 * - an account address whose page moved under the store (`MOVED_STORE_PAGES`,
 *   F-145d: `/orders/customers` → `/stores/<id>/customers`, `/reports` →
 *   `/stores/<id>/reports`, and `/financial` too since Account statements
 *   was merged into Reports, 2026-12-14); its old page is a
 *   redirect page that keeps the query (`/orders?order=<id>` from emails, push
 *   and the bell keeps opening the order).
 * `/products/…` and `/welcome` have their own redirect pages (`/welcome`, like
 * `/stores/<id>/welcome`, goes to the home: the welcome page was removed, 2026-11-28).
 */

import { isUuid } from "@/lib/auth/access.lib";
import { searchParamsQuery } from "@/lib/products/product-routes.lib";

/** Every folder under `app/[locale]/(main)/stores/[storeId]` (guarded by a test). */
export const STORE_SECTIONS = [
  "analytics",
  "apps",
  "catalog",
  "coupons",
  "customers",
  "earnings",
  // Old Insights addresses, redirect pages (F-191).
  "insights",
  "marketing",
  // Old address, a redirect page (F-193).
  "offers",
  "orders",
  "products",
  "reports",
  "reviews",
  "settings",
  "shipping",
  "subscribers",
  // The page a store shared with the user opens on (F-09c).
  "team-access",
  "tracking",
  "website",
  "welcome",
] as const;

/** Store sections reachable as `/<section>/…`: no account route uses these names. */
export const TOP_LEVEL_STORE_SECTIONS = ["analytics", "apps", "catalog", "earnings", "tracking", "website"] as const;

/** The store settings sub-pages (`stores/[storeId]/settings/<page>`, guarded by a test). */
export const STORE_SETTINGS_PAGES = [
  "api-keys",
  "app",
  "checkout",
  "connect-ai",
  "contact",
  "delivery",
  "domain",
  "notifications",
  "payments",
  "policies",
  "price-rounding",
  "protection",
  "sales-popup",
  "seo",
  "social",
  "souq",
  // Owner only: the store's staff (F-09c).
  "staff",
  "top-loader",
  // Old address, a redirect page (F-193).
  "tracking",
  "trash",
] as const;

/**
 * Account addresses whose page moved under the store (F-145d, docs/dashboard-ux-map.md
 * §9.4): old path (no leading slash) → the store-relative path. Exact paths only;
 * each old address keeps a redirect page in `app/[locale]/(main)`.
 */
export const MOVED_STORE_PAGES = {
  orders: "orders",
  "orders/missed": "orders/missed",
  "orders/pending-carts": "orders/pending-carts",
  "orders/delivery": "orders/delivery",
  "orders/riders": "orders/riders",
  "orders/new": "orders/new",
  "orders/customers": "customers",
  // F-145d part 2: marketing, reviews and reports (`/stores/<id>/analytics` has its own redirect page).
  coupons: "coupons",
  "marketing/discounts": "marketing/discounts",
  "marketing/emails": "marketing/emails",
  "marketing/catalog": "marketing/catalog",
  "marketing/subscribers": "subscribers",
  reviews: "reviews",
  reports: "reports",
  // Account statements was merged into Reports (owner, 2026-12-14): the old address opens it too.
  financial: "reports",
} as const satisfies Record<string, string>;

export type MovedStorePage = keyof typeof MOVED_STORE_PAGES;

/**
 * Old addresses that only redirect: a store page reached by several old addresses copies
 * as its canonical one, never as these (`reports` copies as `/reports`).
 */
const ALIAS_ONLY_PAGES: ReadonlySet<string> = new Set<MovedStorePage>(["financial"]);

/** The store-relative segments of a moved account page, or null. */
function movedStoreSegments(pathSegments: readonly string[]): string[] | null {
  const key = pathSegments.join("/");
  return Object.prototype.hasOwnProperty.call(MOVED_STORE_PAGES, key)
    ? MOVED_STORE_PAGES[key as MovedStorePage].split("/")
    : null;
}

/** The old account address of a store-relative path that moved (`customers` → `orders/customers`), or null. */
function movedAccountPath(storeRelative: string): string | null {
  for (const [from, to] of Object.entries(MOVED_STORE_PAGES)) if (to === storeRelative && !ALIAS_ONLY_PAGES.has(from)) return from;
  return null;
}

const LOCALE_PREFIX_RE = /^\/(?:ar|en)(?=\/|$)/;

type Query = Record<string, string | string[] | undefined> | undefined;

function includes(list: readonly string[], value: string | undefined): value is string {
  return value !== undefined && list.includes(value);
}

/**
 * The store-relative segments (`["settings", "payments"]`) of a store-less
 * path (Next's decoded segments, no locale), or null when it is not one.
 * Empty and dot segments are refused, so nothing can climb out of the store.
 */
function storeRelativeSegments(pathSegments: readonly string[]): string[] | null {
  const moved = movedStoreSegments(pathSegments);
  if (moved) return moved;
  const [first, ...rest] = pathSegments;
  let segments: string[];
  if (first === "stores") {
    if (!includes(STORE_SECTIONS, rest[0])) return null;
    segments = rest;
  } else if (first === "settings") {
    if (!includes(STORE_SETTINGS_PAGES, rest[0])) return null;
    segments = pathSegments.slice();
  } else if (includes(TOP_LEVEL_STORE_SECTIONS, first)) {
    segments = pathSegments.slice();
  } else {
    return null;
  }
  if (segments.some((s) => s === "" || s === "." || s === "..")) return null;
  return segments;
}

/** Whether a store-less path (decoded segments, no locale) is a store link. No store needed. */
export function isStorelessStorePath(pathSegments: readonly string[]): boolean {
  return storeRelativeSegments(pathSegments) !== null;
}

/**
 * The store-scoped href of a store-less path under `storeId`, keeping the
 * query string (repeated keys too), or null when the path is not a
 * store-less store link (the caller 404s). Always starts with `/stores/`.
 */
export function storelessTarget(pathSegments: readonly string[], storeId: string, query?: Query): string | null {
  if (!storeId) return null;
  const segments = storeRelativeSegments(pathSegments);
  if (!segments) return null;
  const path = segments.map((s) => `/${encodeURIComponent(s)}`).join("");
  return `/stores/${encodeURIComponent(storeId)}${path}${searchParamsQuery(query)}`;
}

/**
 * The store-less form of a dashboard path, for a "copy link" anyone can open
 * for their own store, in their own language: a locale prefix is always
 * dropped (account paths too, `/en/orders` → `/orders`), and
 * `/stores/<uuid>/<rest>` becomes the path that reaches the same page
 * (`storelessTarget`, or the `/products` and `/welcome` redirect pages).
 * `/stores/<uuid>` alone becomes My stores. Any other path (account pages,
 * a store route with no store-less form such as the builder's `editor`) is
 * returned as is, minus the locale prefix. A query string or hash is kept.
 */
export function toStorelessPath(pathname: string): string {
  const cut = pathname.search(/[?#]/);
  const path = cut === -1 ? pathname : pathname.slice(0, cut);
  const suffix = cut === -1 ? "" : pathname.slice(cut);

  const bare = path.replace(LOCALE_PREFIX_RE, "") || (path ? "/" : "");
  const unchanged = `${bare}${suffix}`;

  const match = /^\/stores\/([^/]+)((?:\/[^/]*)*)$/.exec(bare);
  if (!match || !isUuid(match[1]!)) return unchanged;

  const segments = (match[2] ?? "").split("/").filter(Boolean);
  const [section, ...more] = segments;
  if (section === undefined) return `/stores${suffix}`;
  if (!includes(STORE_SECTIONS, section)) return unchanged;

  const joined = `/${segments.join("/")}`;
  if (includes(TOP_LEVEL_STORE_SECTIONS, section) || section === "products") return `${joined}${suffix}`;
  if (section === "welcome" && more.length === 0) return `/welcome${suffix}`;
  const moved = movedAccountPath(segments.join("/"));
  if (moved) return `/${moved}${suffix}`;
  if (section === "settings" && includes(STORE_SETTINGS_PAGES, more[0])) return `${joined}${suffix}`;
  // `/stores/<id>/shipping`, `/stores/<id>/settings` (and anything else in a store section).
  return `/stores${joined}${suffix}`;
}

/**
 * The address of a moved account page (`/orders?order=<id>`, `/orders/customers`)
 * under `storeId`, query and hash kept: `/stores/<id>/orders?order=<id>`. With no
 * store, or an href that is not a moved page, the href is returned as is (the
 * old address redirects to the selected store). Navigation only: the page
 * checks the store belongs to the session's seller.
 */
export function storePageHref(storeId: string | null | undefined, href: string): string {
  if (!storeId) return href;
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const suffix = cut === -1 ? "" : href.slice(cut);
  const segments = movedStoreSegments(path.split("/").filter(Boolean));
  return segments ? `/stores/${encodeURIComponent(storeId)}/${segments.join("/")}${suffix}` : href;
}

/**
 * The store of a `/stores/<uuid>/…` dashboard path (locale prefix allowed) when
 * it is one of `storeIds` (the session seller's own stores), else null. Lets the
 * sidebar follow the store in the address. Navigation only, never a write target.
 */
export function storeIdFromPath(pathname: string, storeIds: readonly string[]): string | null {
  const bare = pathname.replace(LOCALE_PREFIX_RE, "");
  const id = /^\/stores\/([^/?#]+)/.exec(bare)?.[1];
  return id && isUuid(id) && storeIds.includes(id) ? id : null;
}
