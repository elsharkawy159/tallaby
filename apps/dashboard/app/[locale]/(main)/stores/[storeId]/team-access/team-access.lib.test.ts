import { describe, expect, it } from "vitest";
import { permissionsForRole } from "@workspace/lib/staff";
import { staffAreaLinks } from "./team-access.lib";

const STORE = "11111111-1111-4111-8111-111111111111";
const keys = (role: Parameters<typeof permissionsForRole>[0], storeBuilder = true) =>
  staffAreaLinks(STORE, permissionsForRole(role), storeBuilder).map((l) => l.key);

describe("staffAreaLinks (the shared store's Your access page)", () => {
  it("lists only the areas the role opens, never this page or an owner-only one", () => {
    expect(keys("orders")).toEqual(["ordersGroup", "customersGroup"]);
    expect(keys("products")).toEqual(["products", "customersGroup", "websiteContent"]);
    expect(keys("website")).toEqual(["websiteContent"]);
    const manager = keys("manager");
    expect(manager).toEqual(expect.arrayContaining(["ordersGroup", "products", "marketing", "insights", "apps", "settingsGroup"]));
    for (const ownerOnly of ["dashboard", "wallet", "planUsage", "earn", "help", "roadmap", "sharedStore"]) {
      expect(manager).not.toContain(ownerOnly);
    }
  });

  it("points each area at a page of this store", () => {
    for (const link of staffAreaLinks(STORE, permissionsForRole("manager"), true)) {
      expect(link.href.startsWith(`/stores/${STORE}/`)).toBe(true);
    }
    expect(staffAreaLinks(STORE, permissionsForRole("orders"), true)[0]?.href).toBe(`/stores/${STORE}/orders`);
  });

  it("drops the website area while the store builder is off for the owner", () => {
    expect(keys("website", false)).toEqual([]);
  });
});
