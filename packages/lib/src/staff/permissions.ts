/**
 * Staff roles and permissions (ROADMAP.md F-09,
 * docs/superpowers/specs/2026-10-30-staff-accounts-design.md §0.3). Pure and
 * edge-safe.
 *
 * A permission is what a staff member may do in ONE store they were added to.
 * The store owner has every permission and everything owner-only, which is
 * never a key here, so no role can ever be given it: wallet, top-ups,
 * payouts, earnings, Tallaby Pay payouts and KYC, plan and billing, store
 * payment methods, subdomain and domains, API keys, webhooks and AI agent
 * connections, staff management, creating, archiving or deleting stores,
 * account settings and deletion, affiliate, roadmap votes, onboarding.
 */

export const STAFF_ROLES = ["manager", "orders", "products", "website"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const STAFF_PERMISSIONS = [
  "orders.view",
  "orders.manage",
  /** Cancel a paid or wallet-paid order, which returns money. Manager only. */
  "orders.refund",
  "customers.view",
  "customers.manage",
  "products.view",
  /** Also reviews, questions, inventory, categories and brands. */
  "products.manage",
  "products.purge",
  "marketing.manage",
  "website.manage",
  "website.publish",
  "media.manage",
  "store.settings",
  "integrations.manage",
  "reports.view",
] as const;
export type StaffPermission = (typeof STAFF_PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Readonly<Record<StaffRole, readonly StaffPermission[]>> = Object.freeze({
  manager: STAFF_PERMISSIONS,
  orders: ["orders.view", "orders.manage", "customers.view", "customers.manage", "products.view"],
  products: ["products.view", "products.manage", "media.manage"],
  website: ["website.manage", "website.publish", "media.manage", "products.view"],
});

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

export function isStaffPermission(value: unknown): value is StaffPermission {
  return typeof value === "string" && (STAFF_PERMISSIONS as readonly string[]).includes(value);
}

/** The role's permissions; none for anything that isn't a role. */
export function permissionsForRole(role: unknown): readonly StaffPermission[] {
  return isStaffRole(role) ? ROLE_PERMISSIONS[role] : [];
}

/** Deny by default: an unknown role or permission is never granted. */
export function roleHas(role: unknown, permission: StaffPermission): boolean {
  return permissionsForRole(role).includes(permission);
}
