import { describe, expect, it, vi } from "vitest";
import { setStoreShowSku } from "./server";
import { parseShowSku } from "./show-sku";

const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";

function fakeDb(row: { settings: unknown; status: string } | null) {
  const set = vi.fn();
  const tx = {
    select: () => ({ from: () => ({ where: () => ({ for: () => Promise.resolve(row ? [row] : []) }) }) }),
    update: () => ({ set: (values: unknown) => (set(values), { where: () => Promise.resolve() }) }),
  };
  return { q: { transaction: async (fn: (t: typeof tx) => unknown) => fn(tx) } as never, set };
}

describe("show the product code (F-173)", () => {
  it("is off unless it was turned on", () => {
    expect(parseShowSku({ showSku: true })).toBe(true);
    for (const settings of [null, undefined, {}, { showSku: "true" }, { showSku: 1 }, { showSku: false }]) expect(parseShowSku(settings)).toBe(false);
  });

  it("saves on, removes the key for off, and keeps the other settings", async () => {
    const on = fakeDb({ settings: { shopFilters: "top" }, status: "active" });
    expect(await setStoreShowSku(SELLER, SELLER, STORE, true, on.q)).toEqual({ success: true, data: true });
    expect(on.set.mock.calls[0]![0].settings).toEqual({ shopFilters: "top", showSku: true });
    const off = fakeDb({ settings: { shopFilters: "top", showSku: true }, status: "active" });
    expect(await setStoreShowSku(SELLER, SELLER, STORE, false, off.q)).toEqual({ success: true, data: false });
    expect(off.set.mock.calls[0]![0].settings).toEqual({ shopFilters: "top" });
  });

  it("refuses a foreign store, a read-only one and a bad value", async () => {
    const foreign = fakeDb(null);
    expect(await setStoreShowSku(SELLER, SELLER, STORE, true, foreign.q)).toEqual({ success: false, error: "not_found" });
    const suspended = fakeDb({ settings: {}, status: "suspended" });
    expect(await setStoreShowSku(SELLER, SELLER, STORE, true, suspended.q)).toEqual({ success: false, error: "store_read_only" });
    const ok = fakeDb({ settings: {}, status: "active" });
    expect(await setStoreShowSku(SELLER, SELLER, STORE, "yes" as never, ok.q)).toEqual({ success: false, error: "invalid_input" });
    for (const { set } of [foreign, suspended, ok]) expect(set).not.toHaveBeenCalled();
  });
});
