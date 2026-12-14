import { beforeEach, describe, expect, it, vi } from "vitest";

/** Old account addresses redirect to the selected store's page; `/reports?store=` may pick another own store (F-145d). */
const OWN = "22222222-2222-4222-8222-222222222222";
const SELECTED = "33333333-3333-4333-8333-333333333333";
const FOREIGN = "99999999-9999-4999-8999-999999999999";
const state = vi.hoisted(() => ({ stores: [] as { id: string }[], selected: null as { id: string } | null }));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@/i18n/navigation", () => ({
  redirect: ({ href }: { href: string }) => {
    throw new Error(`REDIRECT ${href}`);
  },
}));
vi.mock("@/lib/auth/require-seller.server", () => ({ isAccessError: () => false }));
vi.mock("@/lib/stores/current-store.server", () => ({
  getSellerStores: async () => ({ stores: state.stores, selected: state.selected }),
}));

const { redirectStorelessPath } = await import("./storeless-redirect.server");

describe("redirectStorelessPath", () => {
  beforeEach(() => {
    state.stores = [{ id: OWN }, { id: SELECTED }];
    state.selected = { id: SELECTED };
  });

  it("opens the selected store's page, query kept", async () => {
    await expect(redirectStorelessPath(["coupons"], { tab: "a" })).rejects.toThrow(`REDIRECT /stores/${SELECTED}/coupons?tab=a`);
    await expect(redirectStorelessPath(["marketing", "subscribers"], {})).rejects.toThrow(`REDIRECT /stores/${SELECTED}/subscribers`);
    // Account statements was merged into Reports (2026-12-14).
    await expect(redirectStorelessPath(["financial"], { range: "7" })).rejects.toThrow(`REDIRECT /stores/${SELECTED}/insights/reports?range=7`);
  });

  it("prefers one of the seller's own stores when asked, never a foreign one", async () => {
    await expect(redirectStorelessPath(["reports"], { range: "7" }, OWN)).rejects.toThrow(`REDIRECT /stores/${OWN}/insights/reports?range=7`);
    await expect(redirectStorelessPath(["reports"], {}, FOREIGN)).rejects.toThrow(`REDIRECT /stores/${SELECTED}/insights/reports`);
  });

  it("sends a seller with no store to My stores, and 404s a path that is not a store link", async () => {
    state.stores = [];
    state.selected = null;
    await expect(redirectStorelessPath(["reviews"], {})).rejects.toThrow("REDIRECT /stores");
    await expect(redirectStorelessPath(["financial"], {})).rejects.toThrow("REDIRECT /stores");
    await expect(redirectStorelessPath(["marketing"], {})).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
