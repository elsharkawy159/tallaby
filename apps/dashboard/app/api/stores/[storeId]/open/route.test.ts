import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

class FakeAccessError extends Error {}

const mocks = vi.hoisted(() => ({ requireSeller: vi.fn(), findSelectableStore: vi.fn() }));
vi.mock("@/lib/auth/require-seller.server", () => ({
  requireSeller: mocks.requireSeller,
  isAccessError: (error: unknown) => error instanceof FakeAccessError,
}));
vi.mock("@/lib/stores/current-store.server", () => ({ SELECTED_STORE_COOKIE: "tallaby_store" }));
vi.mock("@/lib/stores/select-store.server", () => ({
  findSelectableStore: mocks.findSelectableStore,
  selectedStoreCookieOptions: () => ({ httpOnly: true, sameSite: "lax", secure: false, path: "/", maxAge: 31_536_000 }),
}));

import { GET } from "./route";

const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";

const call = (next: string | null, storeId = STORE) => {
  const url = new URL(`http://localhost:3002/api/stores/${storeId}/open`);
  if (next !== null) url.searchParams.set("next", next);
  return GET(new NextRequest(url), { params: Promise.resolve({ storeId }) });
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSeller.mockResolvedValue({ sellerId: SELLER });
});

describe("GET /api/stores/[storeId]/open", () => {
  it("selects the seller's own store and opens next", async () => {
    mocks.findSelectableStore.mockResolvedValue({ id: STORE });
    const res = await call("/en/coupons?x=1");
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("http://localhost:3002/en/coupons?x=1");
    expect(mocks.findSelectableStore).toHaveBeenCalledWith(SELLER, STORE);
    const cookie = res.cookies.get("tallaby_store");
    expect(cookie?.value).toBe(STORE);
    expect(cookie?.httpOnly).toBe(true);
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("leaves the cookie alone for a store that isn't the seller's", async () => {
    mocks.findSelectableStore.mockResolvedValue(null);
    const res = await call("/orders");
    expect(res.headers.get("location")).toBe("http://localhost:3002/orders");
    expect(res.cookies.get("tallaby_store")).toBeUndefined();
  });

  it("redirects a signed-out visitor without setting the cookie", async () => {
    mocks.requireSeller.mockRejectedValue(new FakeAccessError("unauthorized"));
    const res = await call("/orders");
    expect(res.headers.get("location")).toBe("http://localhost:3002/orders");
    expect(mocks.findSelectableStore).not.toHaveBeenCalled();
    expect(res.cookies.get("tallaby_store")).toBeUndefined();
  });

  it.each(["https://evil.com", "//evil.com", "/\\evil.com", null])("never leaves the site for next=%j", async (next) => {
    mocks.findSelectableStore.mockResolvedValue({ id: STORE });
    const res = await call(next);
    expect(res.headers.get("location")).toBe("http://localhost:3002/");
  });

  it("rethrows unexpected errors", async () => {
    mocks.requireSeller.mockRejectedValue(new Error("db down"));
    await expect(call("/orders")).rejects.toThrow("db down");
  });
});
