import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Store settings pages for staff (F-09d part 4): `loadStoreSettingsPage`
 * opens a page to a staff member whose role has its permission, 404s the
 * others, and keeps `"owner"` pages owner only. The owner always gets the page.
 */

let world: World = defaultWorld();

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/lib/stores/server", () => ({
  getStore: vi.fn(async (sellerId: string, storeId: string) => ({ id: storeId, sellerId, name: "Store" })),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/i18n/navigation", () => ({
  redirect: ({ href }: { href: string }) => {
    throw new Error(`REDIRECT ${href}`);
  },
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
// React's per-request cache is not set up in tests: call through.
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: <T,>(fn: T) => fn }));

const { loadStoreSettingsPage } = await import("./store-page.server");

beforeEach(() => {
  world = defaultWorld();
});

describe("loadStoreSettingsPage", () => {
  it("gives the owner every settings page, owner-only ones included", async () => {
    for (const permission of ["store.settings", "integrations.manage", "products.manage", "owner"] as const) {
      const page = await loadStoreSettingsPage(STORE, permission);
      expect(page.store).toMatchObject({ id: STORE, sellerId: OWNER });
      expect(page.actor.kind).toBe("owner");
    }
  });

  it("opens a store.settings page to a manager, with the owner's store row", async () => {
    asStaff(world, "manager");
    const page = await loadStoreSettingsPage(STORE, "store.settings");
    expect(page.store).toMatchObject({ id: STORE, sellerId: OWNER });
    expect(page.actor).toMatchObject({ kind: "staff", role: "manager" });
  });

  it("404s an owner-only page for every staff role, the manager included", async () => {
    for (const role of ["manager", "orders", "products", "website"]) {
      asStaff(world, role);
      await expect(loadStoreSettingsPage(STORE, "owner"), role).rejects.toThrow("NOT_FOUND");
    }
  });

  it("404s a page whose permission the role lacks, another store and a removed member", async () => {
    for (const role of ["orders", "products", "website"]) {
      asStaff(world, role);
      await expect(loadStoreSettingsPage(STORE, "store.settings"), role).rejects.toThrow("NOT_FOUND");
    }
    asStaff(world, "products");
    await expect(loadStoreSettingsPage(STORE, "products.manage")).resolves.toMatchObject({ store: { id: STORE } });
    asStaff(world, "manager", OWNER_STORE_2);
    await expect(loadStoreSettingsPage(STORE, "store.settings")).rejects.toThrow("NOT_FOUND");
    asStaff(world, "manager", STORE, "removed");
    await expect(loadStoreSettingsPage(STORE, "store.settings")).rejects.toThrow("NOT_FOUND");
  });
});
