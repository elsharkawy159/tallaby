import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getStore: vi.fn(), loadActiveMembership: vi.fn() }));
vi.mock("@workspace/lib/stores/server", () => ({ getStore: mocks.getStore }));
vi.mock("@/lib/staff/memberships.server", () => ({ loadActiveMembership: mocks.loadActiveMembership }));

import { findSelectableSharedStore, findSelectableStore, selectedStoreCookieOptions } from "./select-store.server";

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

describe("findSelectableSharedStore (F-09c)", () => {
  const USER = "55555555-5555-4555-8555-555555555555";
  const member = (over = {}) => ({ id: "m1", role: "orders", sellerId: OTHER_SELLER, storeStatus: "active", ownerStatus: "approved", ...over });

  it("accepts a store with an active membership of this user, asking only for this user", async () => {
    mocks.loadActiveMembership.mockResolvedValue(member());
    await expect(findSelectableSharedStore(USER, STORE)).resolves.toEqual({ id: STORE });
    expect(mocks.loadActiveMembership).toHaveBeenCalledWith(USER, STORE);
  });

  it("refuses a store with no membership (removed, left, or someone else's)", async () => {
    mocks.loadActiveMembership.mockResolvedValue(null);
    await expect(findSelectableSharedStore(USER, STORE)).resolves.toBeNull();
  });

  it("refuses an archived or suspended store and a blocked owner", async () => {
    mocks.loadActiveMembership.mockResolvedValue(member({ storeStatus: "archived" }));
    await expect(findSelectableSharedStore(USER, STORE)).resolves.toBeNull();
    mocks.loadActiveMembership.mockResolvedValue(member({ storeStatus: "suspended" }));
    await expect(findSelectableSharedStore(USER, STORE)).resolves.toBeNull();
    mocks.loadActiveMembership.mockResolvedValue(member({ ownerStatus: "suspended" }));
    await expect(findSelectableSharedStore(USER, STORE)).resolves.toBeNull();
    mocks.loadActiveMembership.mockResolvedValue(member({ ownerStatus: null }));
    await expect(findSelectableSharedStore(USER, STORE)).resolves.toBeNull();
  });

  it.each(["not-a-uuid", "", 42, null])("refuses %j without a query", async (id) => {
    await expect(findSelectableSharedStore(USER, id)).resolves.toBeNull();
    expect(mocks.loadActiveMembership).not.toHaveBeenCalled();
  });
});
