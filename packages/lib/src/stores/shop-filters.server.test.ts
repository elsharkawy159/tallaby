import { describe, expect, it, vi } from "vitest";
import { setStoreShopFilters } from "./server";

/**
 * setStoreShopFilters with a fake transaction: it keeps other settings keys,
 * "auto" removes the key, and a foreign or read-only store is refused.
 */

const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";

function fakeDb(row: { settings: unknown; status: string } | null) {
  const set = vi.fn();
  const tx = {
    select: () => ({ from: () => ({ where: () => ({ for: () => Promise.resolve(row ? [row] : []) }) }) }),
    update: () => ({ set: (values: unknown) => (set(values), { where: () => Promise.resolve() }) }),
  };
  const q = { transaction: async (fn: (t: typeof tx) => unknown) => fn(tx) };
  return { q: q as never, set };
}

describe("setStoreShopFilters", () => {
  it("saves the value and keeps the other settings", async () => {
    const { q, set } = fakeDb({ settings: { minOrder: { enabled: true }, shopFilters: "off" }, status: "active" });
    const result = await setStoreShopFilters(SELLER, SELLER, STORE, "top", q);
    expect(result).toEqual({ success: true, data: "top" });
    expect(set.mock.calls[0]![0].settings).toEqual({ minOrder: { enabled: true }, shopFilters: "top" });
  });

  it("auto removes the key", async () => {
    const { q, set } = fakeDb({ settings: { minOrder: { enabled: true }, shopFilters: "side" }, status: "active" });
    await setStoreShopFilters(SELLER, SELLER, STORE, "auto", q);
    expect(set.mock.calls[0]![0].settings).toEqual({ minOrder: { enabled: true } });
  });

  it("refuses a store that is not the seller's", async () => {
    const { q, set } = fakeDb(null);
    expect(await setStoreShopFilters(SELLER, SELLER, STORE, "top", q)).toEqual({ success: false, error: "not_found" });
    expect(set).not.toHaveBeenCalled();
  });

  it("refuses a read-only store", async () => {
    const { q, set } = fakeDb({ settings: {}, status: "suspended" });
    expect(await setStoreShopFilters(SELLER, SELLER, STORE, "top", q)).toEqual({ success: false, error: "store_read_only" });
    expect(set).not.toHaveBeenCalled();
  });

  it("refuses a bad value or id", async () => {
    const { q } = fakeDb({ settings: {}, status: "active" });
    expect(await setStoreShopFilters(SELLER, SELLER, STORE, "x" as never, q)).toEqual({ success: false, error: "invalid_input" });
    expect(await setStoreShopFilters(SELLER, SELLER, "nope", "top", q)).toEqual({ success: false, error: "not_found" });
  });
});
