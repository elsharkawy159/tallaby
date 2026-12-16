import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** A seller who isn't activated (ROADMAP.md F-68): Reports doesn't render (Account statements was merged into it, 2026-12-14). */
const state = vi.hoisted(() => ({ locked: true, dbTouched: false }));

const touchDb = () => {
  state.dbTouched = true;
  throw new Error("the database must not be read");
};

vi.mock("@/lib/auth/require-seller.server", () => ({
  currentOrderLock: async () => ({ activated: !state.locked, ordersLocked: state.locked, firstOrderId: null, pendingReview: false, grace: null }),
  loadOrderAccessLock: async () => ({ activated: !state.locked, ordersLocked: state.locked, firstOrderId: null, pendingReview: false, grace: null }),
  loadOrderLock: async () => ({ activated: !state.locked, ordersLocked: state.locked, firstOrderId: null, pendingReview: false, grace: null }),
}));
vi.mock("@/components/orders/orders-locked", () => ({ OrdersLocked: () => null, StaffOrdersLocked: () => null }));
vi.mock("@/lib/stores/current-store.server", () => ({ getSellerStores: touchDb }));
// Reports is under its store since F-145d: the store check comes first (a foreign store is a 404).
vi.mock("@/lib/stores/store-page.server", () => ({
  // Staff may open it with reports.view (F-09d); the owner path is the same check.
  loadStorePageAccessFor: async (storeId: string) => {
    if (storeId === "foreign") throw new Error("NEXT_NOT_FOUND");
    return {
      actor: { kind: "owner" },
      seller: { sellerId: "seller-1" },
      store: { id: storeId, sellerId: "seller-1", name: "Store", subdomain: "store", isPrimary: true, status: "active" },
    };
  },
}));
vi.mock("next-intl/server", () => ({ getTranslations: async () => () => "" }));
vi.mock("./reports.data", () => ({ StoreReportData: () => null }));
vi.mock("./reports.client", () => ({ ReportsShell: () => null }));
vi.mock("@/components/seller-ui", () => ({ PageContainer: () => null, SellerButton: () => null }));
vi.mock("../_components/home-ui", () => ({ EmptyState: () => null, HomeCard: () => null }));
vi.mock("../../../../actions/auth", () => ({ getUser: async () => ({ user: { id: "seller-1" } }) }));
vi.mock("@workspace/db", () => {
  const table = new Proxy({}, { get: () => touchDb });
  return new Proxy({}, { get: (_t, key) => (key === "db" ? table : {}) });
});

const STORE = "22222222-2222-4222-8222-222222222222";

type Element = ReactElement<Record<string, unknown> & { children: Element }>;

/** Each page is a static shell: its Suspense child does the lock check. */
async function renderContent(shell: unknown): Promise<Element> {
  const child = (shell as Element).props.children;
  return (child.type as (props: unknown) => Promise<Element>)(child.props);
}

describe("Reports for a seller who isn't activated", () => {
  beforeEach(() => {
    state.locked = true;
    state.dbTouched = false;
  });

  it("Reports shows the locked screen without loading stores", async () => {
    const { default: Page } = await import("../stores/[storeId]/insights/reports/page");
    const { OrdersLocked } = await import("@/components/orders/orders-locked");
    const element = await renderContent(Page({ params: Promise.resolve({ storeId: STORE }), searchParams: Promise.resolve({}) }));
    expect(element.type).toBe(OrdersLocked);
    expect(state.dbTouched).toBe(false);
  });

  it("Reports 404s a store that is not the seller's, before the lock", async () => {
    state.locked = false;
    const { default: Page } = await import("../stores/[storeId]/insights/reports/page");
    await expect(renderContent(Page({ params: Promise.resolve({ storeId: "foreign" }), searchParams: Promise.resolve({}) }))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(state.dbTouched).toBe(false);
  });

  it("Reports shows the store in the address once activated", async () => {
    state.locked = false;
    const stores = await import("@/lib/stores/current-store.server");
    vi.spyOn(stores, "getSellerStores").mockResolvedValueOnce({ stores: [{ id: STORE, name: "Store" }], selected: null } as never);
    const { default: Page } = await import("../stores/[storeId]/insights/reports/page");
    const { ReportsShell } = await import("./reports.client");
    const element = await renderContent(Page({ params: Promise.resolve({ storeId: STORE }), searchParams: Promise.resolve({ store: "other", range: "7" }) }));
    expect(element.type).toBe(ReportsShell);
    // The store comes from the checked address, never from `?store=`.
    expect(element.props).toMatchObject({ storeId: STORE, range: 7 });
  });
});
