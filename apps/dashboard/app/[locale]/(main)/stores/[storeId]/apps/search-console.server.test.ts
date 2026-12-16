import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ activated: false }));
const update = vi.hoisted(() => vi.fn(async (_seller: string, _store: string, token: string) => ({ success: true, data: { token: token || null } })));

vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn(), invalidateStorefront: vi.fn() }));
vi.mock("@workspace/lib/stores/server", () => ({ updateStoreGoogleSiteVerification: update }));
vi.mock("./apps-action.lib", () => ({ appsAccessError: () => null, appsSaveLimiter: { check: () => true } }));
vi.mock("@/lib/auth/require-seller.server", () => ({
  // The owner path of requireStoreOrStaff (F-09d): not a shared store.
  resolveStaffStore: async () => null,
  requireStore: async () => ({ seller: { sellerId: "seller" }, store: { id: "store", subdomain: "shop" } }),
  loadOrderLock: async () => ({ activated: state.activated }),
}));

import { saveSearchConsoleVerification } from "./search-console.server";

beforeEach(() => update.mockClear());

describe("Google Search Console code (owner, 2026-12-03)", () => {
  it("can't be added before the first top-up", async () => {
    state.activated = false;
    expect(await saveSearchConsoleVerification("store", "google-token_1")).toEqual({ success: false, error: "topUpRequired" });
    expect(update).not.toHaveBeenCalled();
  });

  it("can be removed before it", async () => {
    state.activated = false;
    expect(await saveSearchConsoleVerification("store", " ")).toEqual({ success: true, data: { token: null } });
  });

  it("can be added once activated", async () => {
    state.activated = true;
    expect(await saveSearchConsoleVerification("store", "google-token_1")).toEqual({ success: true, data: { token: "google-token_1" } });
    expect(update).toHaveBeenCalledWith("seller", "store", "google-token_1");
  });
});
