/**
 * Staff roles and permissions (ROADMAP.md F-09, F-196;
 * docs/superpowers/specs/2026-10-30-staff-accounts-design.md §0.3). Pure and
 * edge-safe.
 *
 * A permission is what a staff member may do in ONE store they were added to.
 * The store owner has every permission and everything owner-only, which is
 * never a key here, so no role or switch can ever give it: wallet, top-ups,
 * payouts, earnings, Tallaby Pay payouts and KYC, plan and billing, store
 * payment methods, subdomain and domains, API keys, webhooks and AI agent
 * connections, staff management, creating, archiving or deleting stores,
 * account settings and deletion, affiliate, roadmap votes, onboarding.
 *
 * A role is a starting set of switches. The owner may change the switches of
 * one person (`store_staff.permissions`, 0234); NULL there means "what the
 * role gives", so a member the owner never touched keeps exactly the role.
 */

export const STAFF_ROLES = ["manager", "orders", "products", "website", "media_buyer"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** What the owner can turn on or off for one person, and what is saved. */
export const STAFF_SWITCHES = [
  "orders.view",
  /** Orders the store types in by hand. */
  "orders.add",
  "orders.manage",
  /** Cancel a paid or wallet-paid order, which returns money. */
  "orders.refund",
  "customers.view",
  "customers.manage",
  /** Products, stock, categories, brands, reviews and questions, here and in the three below. */
  "products.view",
  "products.add",
  "products.edit",
  /** To the Trash, and back from it. */
  "products.delete",
  /** Delete from the Trash for good. */
  "products.purge",
  "marketing.view",
  "marketing.add",
  "marketing.edit",
  "marketing.delete",
  "tracking.manage",
  "reports.view",
  "website.manage",
  "website.publish",
  "media.view",
  "media.add",
  "media.edit",
  "media.delete",
  "store.settings",
  "integrations.manage",
] as const;
export type StaffSwitch = (typeof STAFF_SWITCHES)[number];

/**
 * Permissions no one switches on: they follow from the switches.
 * - `products.lookup`: finding a product to use somewhere else (an order, a
 *   coupon, a section of the website), without the Products pages.
 * - `products.write`: what adding and editing share (photo uploads, AI fill).
 */
const DERIVED: Readonly<Record<"products.lookup" | "products.write", readonly StaffSwitch[]>> = {
  "products.lookup": ["orders.view", "products.view", "marketing.view", "website.manage"],
  "products.write": ["products.add", "products.edit"],
};

export type StaffPermission = StaffSwitch | keyof typeof DERIVED;
const DERIVED_KEYS = Object.keys(DERIVED) as (keyof typeof DERIVED)[];
export const STAFF_PERMISSIONS: readonly StaffPermission[] = [...STAFF_SWITCHES, ...DERIVED_KEYS];

/** A switch that means nothing without another one: turning it on turns that on too. */
export const SWITCH_NEEDS: Readonly<Partial<Record<StaffSwitch, StaffSwitch>>> = {
  "orders.add": "orders.view",
  "orders.manage": "orders.view",
  "orders.refund": "orders.manage",
  "customers.manage": "customers.view",
  "products.add": "products.view",
  "products.edit": "products.view",
  "products.delete": "products.view",
  "products.purge": "products.delete",
  "marketing.add": "marketing.view",
  "marketing.edit": "marketing.view",
  "marketing.delete": "marketing.view",
  "website.publish": "website.manage",
  "media.add": "media.view",
  "media.edit": "media.view",
  "media.delete": "media.view",
};

const MEDIA = ["media.view", "media.add", "media.edit", "media.delete"] as const;
const MARKETING = ["marketing.view", "marketing.add", "marketing.edit", "marketing.delete"] as const;

export const ROLE_SWITCHES: Readonly<Record<StaffRole, readonly StaffSwitch[]>> = Object.freeze({
  manager: STAFF_SWITCHES,
  orders: ["orders.view", "orders.add", "orders.manage", "customers.view", "customers.manage"],
  products: ["products.view", "products.add", "products.edit", "products.delete", ...MEDIA],
  website: ["website.manage", "website.publish", ...MEDIA],
  media_buyer: [...MARKETING, "tracking.manage", "reports.view", "media.view", "media.add"],
});

/** The switches as the page shows them: one row per area, one column per action. */
export const SWITCH_AREAS = [
  { area: "orders", view: "orders.view", add: "orders.add", edit: "orders.manage", extra: "orders.refund" },
  { area: "customers", view: "customers.view", edit: "customers.manage" },
  { area: "products", view: "products.view", add: "products.add", edit: "products.edit", delete: "products.delete", extra: "products.purge" },
  { area: "marketing", view: "marketing.view", add: "marketing.add", edit: "marketing.edit", delete: "marketing.delete" },
  { area: "tracking", edit: "tracking.manage" },
  { area: "reports", view: "reports.view" },
  { area: "website", edit: "website.manage", extra: "website.publish" },
  { area: "media", view: "media.view", add: "media.add", edit: "media.edit", delete: "media.delete" },
  { area: "settings", edit: "store.settings" },
  { area: "apps", edit: "integrations.manage" },
] as const satisfies readonly ({ area: string } & Partial<Record<SwitchAction | "extra", StaffSwitch>>)[];

export const SWITCH_ACTIONS = ["view", "add", "edit", "delete"] as const;
export type SwitchAction = (typeof SWITCH_ACTIONS)[number];
export type SwitchArea = (typeof SWITCH_AREAS)[number]["area"];

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

export function isStaffSwitch(value: unknown): value is StaffSwitch {
  return typeof value === "string" && (STAFF_SWITCHES as readonly string[]).includes(value);
}

export function isStaffPermission(value: unknown): value is StaffPermission {
  return typeof value === "string" && (STAFF_PERMISSIONS as readonly string[]).includes(value);
}

/** Known switches only, each with the ones it needs, in the catalog's order. */
export function normalizeSwitches(input: Iterable<unknown>): StaffSwitch[] {
  const on = new Set<StaffSwitch>();
  for (const value of input) {
    let next = isStaffSwitch(value) ? value : undefined;
    while (next && !on.has(next)) {
      on.add(next);
      next = SWITCH_NEEDS[next];
    }
  }
  return STAFF_SWITCHES.filter((key) => on.has(key));
}

/** One switch turned on or off, with what it needs (on) or what needs it (off). */
export function toggleSwitch(current: readonly StaffSwitch[], key: StaffSwitch, on: boolean): StaffSwitch[] {
  if (on) return normalizeSwitches([...current, key]);
  // Whatever still leads to `key` goes off with it.
  const leadsTo = (from: StaffSwitch): boolean => {
    for (let next: StaffSwitch | undefined = from; next; next = SWITCH_NEEDS[next]) if (next === key) return true;
    return false;
  };
  return STAFF_SWITCHES.filter((item) => current.includes(item) && !leadsTo(item));
}

/** The switches of a member: their own, or the role's when the owner never changed them. */
export function memberSwitches(role: unknown, custom: readonly unknown[] | null | undefined): readonly StaffSwitch[] {
  if (!isStaffRole(role)) return [];
  return custom ? normalizeSwitches(custom) : ROLE_SWITCHES[role];
}

/** What to save for these switches: null when they are the role's own, so the member keeps following the role. */
export function customSwitches(role: StaffRole, switches: Iterable<unknown>): StaffSwitch[] | null {
  const list = normalizeSwitches(switches);
  const own = ROLE_SWITCHES[role];
  return list.length === own.length && list.every((key) => own.includes(key)) ? null : list;
}

/** Everything a member may do in the store; nothing for anything that isn't a role. Deny by default. */
export function permissionsFor(role: unknown, custom: readonly unknown[] | null | undefined = null): readonly StaffPermission[] {
  const switches = memberSwitches(role, custom);
  return [...switches, ...DERIVED_KEYS.filter((key) => DERIVED[key].some((from) => switches.includes(from)))];
}
