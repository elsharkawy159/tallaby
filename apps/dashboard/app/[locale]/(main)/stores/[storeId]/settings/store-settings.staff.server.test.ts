import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Store settings › General stays owner-only, except the logo and the tab icon
 * that Website › Design and Header & footer save through it: a staff member
 * with website.manage may change only those two keys, in the OWNER's account
 * (F-09d website area).
 */

let world: World = defaultWorld();
const mocks = vi.hoisted(() => ({ updateStoreSettings: vi.fn(async () => ({ success: true, data: {} })) }));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/lib/stores/server", () => mocks);
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn(), invalidateStorefront: vi.fn() }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/stores/storefront-ui-fill.server", () => ({ runStorefrontUiFill: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));

const { saveStoreGeneral } = await import("./store-settings.server");

const BRAND = { logoUrl: "https://x/logo.png", faviconUrl: null };

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
});

describe("saveStoreGeneral", () => {
  it("the owner saves anything, as before", async () => {
    expect(await saveStoreGeneral(STORE, { name: "New" })).toEqual({ success: true });
    expect(await saveStoreGeneral(STORE, BRAND)).toEqual({ success: true });
    expect(mocks.updateStoreSettings).toHaveBeenCalledWith(OWNER, STORE, BRAND);
  });

  it("a website member saves only the logo and tab icon, in the owner's account", async () => {
    asStaff(world, "website");
    expect(await saveStoreGeneral(STORE, BRAND)).toEqual({ success: true });
    expect(mocks.updateStoreSettings).toHaveBeenCalledWith(OWNER, STORE, BRAND);
    mocks.updateStoreSettings.mockClear();
    for (const input of [{ name: "Mine" }, { ...BRAND, defaultLocale: "en" }, {}, null]) {
      expect(await saveStoreGeneral(STORE, input)).toEqual({ success: false, error: "notFound" });
    }
    expect(mocks.updateStoreSettings).not.toHaveBeenCalled();
  });

  it("refuses the orders and products roles and another store", async () => {
    for (const [role, store] of [["orders", STORE], ["products", STORE], ["website", OWNER_STORE_2]] as const) {
      asStaff(world, role, store);
      expect(await saveStoreGeneral(STORE, BRAND)).toEqual({ success: false, error: "notFound" });
    }
    expect(mocks.updateStoreSettings).not.toHaveBeenCalled();
  });
});
