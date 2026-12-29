import { describe, expect, it } from "vitest";
import {
  customSwitches,
  isStaffPermission,
  isStaffRole,
  memberSwitches,
  normalizeSwitches,
  permissionsFor,
  ROLE_SWITCHES,
  STAFF_PERMISSIONS,
  STAFF_ROLES,
  STAFF_SWITCHES,
  SWITCH_ACTIONS,
  SWITCH_AREAS,
  SWITCH_NEEDS,
  toggleSwitch,
  type StaffPermission,
  type StaffRole,
} from "./permissions";

/** The approved matrix (design note §0.3, split into switches in F-196), written out in full on purpose. */
const MATRIX: Record<StaffRole, readonly StaffPermission[]> = {
  manager: [
    "orders.view",
    "orders.add",
    "orders.manage",
    "orders.refund",
    "customers.view",
    "customers.manage",
    "products.lookup",
    "products.view",
    "products.add",
    "products.edit",
    "products.write",
    "products.delete",
    "products.purge",
    "marketing.view",
    "marketing.add",
    "marketing.edit",
    "marketing.delete",
    "tracking.manage",
    "website.manage",
    "website.publish",
    "media.view",
    "media.add",
    "media.edit",
    "media.delete",
    "store.settings",
    "integrations.manage",
    "reports.view",
  ],
  orders: ["orders.view", "orders.add", "orders.manage", "customers.view", "customers.manage", "products.lookup"],
  products: [
    "products.lookup",
    "products.view",
    "products.add",
    "products.edit",
    "products.write",
    "products.delete",
    "media.view",
    "media.add",
    "media.edit",
    "media.delete",
  ],
  website: ["website.manage", "website.publish", "media.view", "media.add", "media.edit", "media.delete", "products.lookup"],
  media_buyer: [
    "marketing.view",
    "marketing.add",
    "marketing.edit",
    "marketing.delete",
    "tracking.manage",
    "reports.view",
    "media.view",
    "media.add",
    "products.lookup",
  ],
};

/** What each permission before F-196 covered. A member with no switches of their own must keep exactly that. */
const BEFORE: Record<Exclude<StaffRole, "media_buyer">, readonly string[]> = {
  manager: ["orders.view", "orders.manage", "orders.refund", "customers.view", "customers.manage", "products.view", "products.manage", "products.purge", "marketing.manage", "website.manage", "website.publish", "media.manage", "store.settings", "integrations.manage", "reports.view"],
  orders: ["orders.view", "orders.manage", "customers.view", "customers.manage", "products.view"],
  products: ["products.view", "products.manage", "media.manage"],
  website: ["website.manage", "website.publish", "media.manage", "products.view"],
};
const SPLIT: Record<string, readonly StaffPermission[]> = {
  "orders.manage": ["orders.add", "orders.manage"],
  "products.view": ["products.lookup"],
  "products.manage": ["products.view", "products.add", "products.edit", "products.write", "products.delete"],
  "marketing.manage": ["marketing.view", "marketing.add", "marketing.edit", "marketing.delete"],
  "media.manage": ["media.view", "media.add", "media.edit", "media.delete"],
  "integrations.manage": ["integrations.manage", "tracking.manage"],
};

const sorted = (list: readonly string[]) => [...list].sort();

describe("staff roles", () => {
  it("has exactly the five roles", () => {
    expect([...STAFF_ROLES]).toEqual(["manager", "orders", "products", "website", "media_buyer"]);
    expect(Object.keys(ROLE_SWITCHES).sort()).toEqual(sorted(STAFF_ROLES));
  });

  it("recognises roles and nothing else", () => {
    for (const role of STAFF_ROLES) expect(isStaffRole(role)).toBe(true);
    for (const bad of ["owner", "admin", "Manager", "", null, undefined, 1, "toString", "__proto__"]) expect(isStaffRole(bad)).toBe(false);
  });
});

describe("role × permission matrix", () => {
  it.each(STAFF_ROLES)("%s has exactly its permissions", (role) => {
    expect(sorted(permissionsFor(role))).toEqual(sorted(MATRIX[role]));
  });

  it.each(["manager", "orders", "products", "website"] as const)("a %s added before the switches keeps exactly the same access", (role) => {
    expect(sorted(permissionsFor(role, null))).toEqual(sorted(BEFORE[role].flatMap((key) => SPLIT[key] ?? [key as StaffPermission])));
  });

  it("gives the manager every key and nobody else orders.refund", () => {
    expect(sorted(permissionsFor("manager"))).toEqual(sorted(STAFF_PERMISSIONS));
    for (const role of STAFF_ROLES.filter((r) => r !== "manager")) expect(permissionsFor(role)).not.toContain("orders.refund");
  });

  it("grants nothing to an unknown role, whatever switches it has", () => {
    for (const bad of ["owner", "", null, undefined, "constructor"]) {
      expect(permissionsFor(bad)).toEqual([]);
      expect(permissionsFor(bad, [...STAFF_SWITCHES])).toEqual([]);
    }
  });

  it("can't be changed at runtime", () => {
    expect(Object.isFrozen(ROLE_SWITCHES)).toBe(true);
  });
});

describe("a person's own switches (F-196)", () => {
  it("replace the role's, both ways", () => {
    expect(permissionsFor("manager", ["reports.view"])).toEqual(["reports.view"]);
    expect(permissionsFor("orders", [])).toEqual([]);
    expect(permissionsFor("website", ["orders.view"])).toEqual(["orders.view", "products.lookup"]);
  });

  it("ignore unknown and derived keys", () => {
    expect(memberSwitches("orders", ["wallet.view", "products.lookup", "products.write", "products.manage", null, 3, "reports.view"])).toEqual(["reports.view"]);
  });

  it("turn on what they need, and turn off what needs them", () => {
    expect(normalizeSwitches(["orders.refund"])).toEqual(["orders.view", "orders.manage", "orders.refund"]);
    expect(toggleSwitch([], "products.purge", true)).toEqual(["products.view", "products.delete", "products.purge"]);
    expect(toggleSwitch(["orders.view", "orders.add", "orders.manage", "orders.refund"], "orders.manage", false)).toEqual(["orders.view", "orders.add"]);
    expect(toggleSwitch(["products.view", "products.add", "products.delete", "reports.view"], "products.view", false)).toEqual(["reports.view"]);
  });

  it("are saved only when they differ from the role's", () => {
    for (const role of STAFF_ROLES) expect(customSwitches(role, [...ROLE_SWITCHES[role]].reverse())).toBeNull();
    expect(customSwitches("orders", ["orders.view"])).toEqual(["orders.view"]);
    expect(customSwitches("orders", [...ROLE_SWITCHES.orders, "reports.view"])).toContain("reports.view");
  });

  it("every role's own list already has what it needs", () => {
    for (const role of STAFF_ROLES) expect(sorted(normalizeSwitches(ROLE_SWITCHES[role]))).toEqual(sorted(ROLE_SWITCHES[role]));
  });
});

describe("the switches on the page", () => {
  it("show every switch once", () => {
    const shown = SWITCH_AREAS.flatMap((row) => [...SWITCH_ACTIONS, "extra" as const].flatMap((action) => (action in row ? [(row as Record<string, string>)[action]!] : [])));
    expect(sorted(shown)).toEqual(sorted(STAFF_SWITCHES));
  });
});

describe("permission keys", () => {
  it("are unique and well formed", () => {
    expect(new Set(STAFF_PERMISSIONS).size).toBe(STAFF_PERMISSIONS.length);
    for (const key of STAFF_PERMISSIONS) expect(key).toMatch(/^[a-z]+\.[a-z]+$/);
    for (const [key, needs] of Object.entries(SWITCH_NEEDS)) expect([key, needs].every((k) => (STAFF_SWITCHES as readonly string[]).includes(k!))).toBe(true);
    expect(isStaffPermission("orders.view")).toBe(true);
    expect(isStaffPermission("wallet.view")).toBe(false);
  });

  it("never name an owner-only area", () => {
    const ownerOnly = /wallet|top.?up|payout|earning|billing|plan|kyc|payment|domain|subdomain|api|webhook|agent|mcp|staff|account|affiliate|referral|roadmap|onboarding|archive|stores\.|store\.(?!settings$)/i;
    for (const key of STAFF_PERMISSIONS) expect(key).not.toMatch(ownerOnly);
  });
});
