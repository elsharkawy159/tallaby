import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getStore: vi.fn() }));
vi.mock("@workspace/lib/stores/server", () => ({ getStore: mocks.getStore }));

import { findSelectableStore, selectedStoreCookieOptions } from "./select-store.server";

const SELLER = "11111111-1111-4111-8111-111111111111";
const OTHER_SELLER = "44444444-4444-4444-8444-444444444444";
const STORE = "22222222-2222-4222-8222-222222222222";

beforeEach(() => vi.clearAllMocks());

describe("findSelectableStore", () => {
  it("accepts the seller's own active store, asking only within that seller", async () => {
    mocks.getStore.mockResolvedValue({ id: STORE, sellerId: SELLER, status: "active" });
    await expect(findSelectableStore(SELLER, STORE)).resolves.toEqual({ id: STORE });
    expect(mocks.getStore).toHaveBeenCalledWith(SELLER, STORE);
  });

  it("refuses a store that isn't the seller's (not found within the seller)", async () => {
    mocks.getStore.mockResolvedValue(null);
    await expect(findSelectableStore(SELLER, STORE)).resolves.toBeNull();
  });

  it("refuses a row of another seller even if one came back", async () => {
    mocks.getStore.mockResolvedValue({ id: STORE, sellerId: OTHER_SELLER, status: "active" });
    await expect(findSelectableStore(SELLER, STORE)).resolves.toBeNull();
  });

  it("refuses an archived store", async () => {
    mocks.getStore.mockResolvedValue({ id: STORE, sellerId: SELLER, status: "archived" });
    await expect(findSelectableStore(SELLER, STORE)).resolves.toBeNull();
  });

  it.each(["not-a-uuid", "", 42, null, undefined])("refuses %j without a query", async (id) => {
    await expect(findSelectableStore(SELLER, id)).resolves.toBeNull();
    expect(mocks.getStore).not.toHaveBeenCalled();
  });
});

describe("selectedStoreCookieOptions", () => {
  it("is an httpOnly, lax, site-wide, one-year cookie", () => {
    expect(selectedStoreCookieOptions()).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 31_536_000 });
  });
});
