import { describe, expect, it } from "vitest";
import { permissionsForRole, type StaffPermission } from "@workspace/lib/staff";
import { STORE_SETTINGS_MENU, activeStoreSettingsKey, isStoreSettingsPath, storeSettingsMenu } from "./store-settings-menu.lib";

const STORE = "33333333-3333-4333-8333-333333333333";
const OTHER = "44444444-4444-4444-8444-444444444444";
const BASE = `/stores/${STORE}/settings`;

describe("storeSettingsMenu (the sidebar's settings panel)", () => {
  it("keeps the five groups and every item in STORE_SETTINGS_MENU order", () => {
    const groups = storeSettingsMenu(STORE, { phoneAlerts: true });
    expect(groups.map((g) => g.key)).toEqual(["store", "selling", "online", "developers", "other"]);
    const keys = groups.flatMap((g) => g.items.map((i) => i.key));
    expect(keys).toEqual(STORE_SETTINGS_MENU.flatMap((g) => g.items.map((i) => i.key)));
    expect(keys).not.toContain("deleteAccount");
  });

  it("lists Phone alerts only while push is set up", () => {
    const keys = (phoneAlerts: boolean) => storeSettingsMenu(STORE, { phoneAlerts }).flatMap((g) => g.items.map((i) => i.key));
    expect(keys(true)).toContain("phoneAlerts");
    expect(keys(false)).not.toContain("phoneAlerts");
  });

  it("keeps the Languages hash link", () => {
    const items = storeSettingsMenu(STORE, { phoneAlerts: false }).flatMap((g) => g.items);
    expect(items.find((i) => i.key === "languages")?.href).toBe(`${BASE}#languages`);
  });
});

describe("activeStoreSettingsKey", () => {
  const items = storeSettingsMenu(STORE, { phoneAlerts: true }).flatMap((g) => g.items);

  it("matches the page whose href is the pathname", () => {
    expect(activeStoreSettingsKey(items, BASE)).toBe("general");
    expect(activeStoreSettingsKey(items, `${BASE}/delivery`)).toBe("delivery");
    expect(activeStoreSettingsKey(items, `${BASE}/connect-ai`)).toBe("connectAi");
  });

  it("never picks a #section item (a pathname has no hash), and nothing outside the menu", () => {
    expect(activeStoreSettingsKey(items, BASE)).not.toBe("languages");
    expect(activeStoreSettingsKey(items, `/stores/${STORE}/products`)).toBeUndefined();
  });
});

describe("isStoreSettingsPath (which sidebar panel shows)", () => {
  it("is true for the settings frame and its pages", () => {
    expect(isStoreSettingsPath(BASE, STORE)).toBe(true);
    expect(isStoreSettingsPath(`${BASE}/payments`, STORE)).toBe(true);
    expect(isStoreSettingsPath(`${BASE}/delivery/zones/new`, STORE)).toBe(true);
  });

  it("is true for a settings item that opens outside the frame (Plan)", () => {
    expect(isStoreSettingsPath("/settings/plan", STORE)).toBe(true);
  });

  it("is false elsewhere, for another store, and with no store", () => {
    expect(isStoreSettingsPath("/", STORE)).toBe(false);
    expect(isStoreSettingsPath("/settings/account/delete", STORE)).toBe(false);
    expect(isStoreSettingsPath(`/stores/${STORE}/settingsx`, STORE)).toBe(false);
    expect(isStoreSettingsPath("/settings/plan", null)).toBe(false);
    expect(isStoreSettingsPath(`/stores/${OTHER}/settings`, STORE)).toBe(false);
    expect(isStoreSettingsPath(BASE, null)).toBe(false);
  });
});

describe("storeSettingsMenu in a store shared with the user (F-09d)", () => {
  const keys = (permissions: readonly StaffPermission[] | null) =>
    storeSettingsMenu(STORE, { phoneAlerts: true, staff: permissions ? { permissions } : null }).flatMap((g) => g.items.map((i) => i.key));
  const OWNER_ONLY = ["plan", "contact", "policies", "staff", "payments", "domain", "phoneAlerts", "connectAi", "apiKeys"];

  it("lists the store pages to a manager and never an owner-only one", () => {
    const manager = keys(permissionsForRole("manager"));
    expect(manager).toEqual(["general", "languages", "checkout", "priceRounding", "delivery", "protection", "souq", "seo", "social", "topLoader", "storeApp", "trash"]);
    for (const key of OWNER_ONLY) expect(manager).not.toContain(key);
  });

  it("lists only Trash to the products role and nothing to the orders and website roles", () => {
    expect(keys(permissionsForRole("products"))).toEqual(["trash"]);
    expect(keys(permissionsForRole("orders"))).toEqual([]);
    expect(keys(permissionsForRole("website"))).toEqual([]);
  });

  it("leaves the owner's menu unchanged", () => {
    expect(keys(null)).toEqual(STORE_SETTINGS_MENU.flatMap((g) => g.items.map((i) => i.key)));
  });
});
