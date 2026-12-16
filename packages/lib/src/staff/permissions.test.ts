import { describe, expect, it } from "vitest";
import {
  isStaffPermission,
  isStaffRole,
  permissionsForRole,
  ROLE_PERMISSIONS,
  roleHas,
  STAFF_PERMISSIONS,
  STAFF_ROLES,
  type StaffPermission,
  type StaffRole,
} from "./permissions";

/** The approved matrix (design note §0.3), written out in full on purpose. */
const MATRIX: Record<StaffRole, readonly StaffPermission[]> = {
  manager: [
    "orders.view",
    "orders.manage",
    "orders.refund",
    "customers.view",
    "customers.manage",
    "products.view",
    "products.manage",
    "products.purge",
    "marketing.manage",
    "website.manage",
    "website.publish",
    "media.manage",
    "store.settings",
    "integrations.manage",
    "reports.view",
  ],
  orders: ["orders.view", "orders.manage", "customers.view", "customers.manage", "products.view"],
  products: ["products.view", "products.manage", "media.manage"],
  website: ["website.manage", "website.publish", "media.manage", "products.view"],
};

describe("staff roles", () => {
  it("has exactly the four roles", () => {
    expect([...STAFF_ROLES]).toEqual(["manager", "orders", "products", "website"]);
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual([...STAFF_ROLES].sort());
  });

  it("recognises roles and nothing else", () => {
    for (const role of STAFF_ROLES) expect(isStaffRole(role)).toBe(true);
    for (const bad of ["owner", "admin", "Manager", "", null, undefined, 1, "toString", "__proto__"]) expect(isStaffRole(bad)).toBe(false);
  });
});

describe("role × permission matrix", () => {
  for (const role of STAFF_ROLES) {
    for (const permission of STAFF_PERMISSIONS) {
      const expected = MATRIX[role].includes(permission);
      it(`${role} ${expected ? "has" : "lacks"} ${permission}`, () => {
        expect(roleHas(role, permission)).toBe(expected);
      });
    }
  }

  it("lists each role's permissions exactly", () => {
    for (const role of STAFF_ROLES) expect([...permissionsForRole(role)].sort()).toEqual([...MATRIX[role]].sort());
  });

  it("gives the manager every key and nobody else orders.refund", () => {
    expect([...permissionsForRole("manager")].sort()).toEqual([...STAFF_PERMISSIONS].sort());
    for (const role of STAFF_ROLES.filter((r) => r !== "manager")) expect(roleHas(role, "orders.refund")).toBe(false);
  });

  it("grants nothing to an unknown role", () => {
    for (const bad of ["owner", "", null, undefined, "constructor"]) {
      expect(permissionsForRole(bad)).toEqual([]);
      expect(roleHas(bad, "orders.view")).toBe(false);
    }
  });

  it("can't be changed at runtime", () => {
    expect(Object.isFrozen(ROLE_PERMISSIONS)).toBe(true);
  });
});

describe("permission keys", () => {
  it("are unique and well formed", () => {
    expect(new Set(STAFF_PERMISSIONS).size).toBe(STAFF_PERMISSIONS.length);
    for (const key of STAFF_PERMISSIONS) expect(key).toMatch(/^[a-z]+\.[a-z]+$/);
    expect(isStaffPermission("orders.view")).toBe(true);
    expect(isStaffPermission("wallet.view")).toBe(false);
  });

  it("never name an owner-only area", () => {
    const ownerOnly = /wallet|top.?up|payout|earning|billing|plan|kyc|payment|domain|subdomain|api|webhook|agent|mcp|staff|account|affiliate|referral|roadmap|onboarding|delete|archive|stores\./i;
    for (const key of STAFF_PERMISSIONS) expect(key).not.toMatch(ownerOnly);
  });
});
