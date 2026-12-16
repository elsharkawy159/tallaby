import type { ReactElement } from "react";
import { beforeEach, expect, it, vi } from "vitest";

/**
 * Insights › Reports opened by a staff member of a shared store (F-09d,
 * reports.view): the OWNER's order lock decides, a locked store shows the
 * staff note (no top-up link), and the store picker lists only this store,
 * never the owner's others (the session seller's list is not read).
 */
const state = vi.hoisted(() => ({ locked: false, lockFor: [] as string[], ownStoresRead: false, staff: true }));

vi.mock("@/lib/auth/require-seller.server", () => ({
  loadOrderLock: async (sellerId: string) => {
    state.lockFor.push(sellerId);
    return { activated: !state.locked, ordersLocked: state.locked, firstOrderId: null, pendingReview: false, grace: null };
  },
}));
vi.mock("@/components/orders/orders-locked", () => ({ OrdersLocked: () => null, StaffOrdersLocked: () => null }));
vi.mock("@/lib/stores/current-store.server", () => ({
  getSellerStores: async () => {
    state.ownStoresRead = true;
    return { stores: [{ id: "own-1", name: "Own 1" }, { id: "own-2", name: "Own 2" }] };
  },
}));
vi.mock("@/lib/stores/store-page.server", () => ({
  loadStorePageAccessFor: async (storeId: string, permission: string) => {
    if (permission !== "reports.view") throw new Error("wrong permission");
    return {
      actor: { kind: state.staff ? "staff" : "owner" },
      seller: { sellerId: "owner-1" },
      store: { id: storeId, sellerId: "owner-1", name: "Shared", subdomain: "s", isPrimary: true, status: "active" },
    };
  },
}));
vi.mock("@/app/[locale]/(main)/reports/reports.data", () => ({ StoreReportData: () => null }));
vi.mock("@/app/[locale]/(main)/reports/reports.client", () => ({ ReportsShell: () => null }));
vi.mock("@/components/seller-ui", () => ({ PageContainer: () => null }));

const STORE = "22222222-2222-4222-8222-222222222222";

type Element = ReactElement<Record<string, unknown> & { children: Element }>;

async function renderContent(): Promise<Element> {
  const { default: Page } = await import("./page");
  const child = (Page({ params: Promise.resolve({ storeId: STORE }), searchParams: Promise.resolve({}) }) as Element).props.children;
  return (child.type as (props: unknown) => Promise<Element>)(child.props);
}

beforeEach(() => {
  state.locked = false;
  state.lockFor = [];
  state.ownStoresRead = false;
  state.staff = true;
});

it("a staff member sees only this store, under the owner's lock", async () => {
  const { ReportsShell } = await import("@/app/[locale]/(main)/reports/reports.client");
  const element = await renderContent();
  expect(element.type).toBe(ReportsShell);
  expect(element.props).toMatchObject({ storeId: STORE, stores: [{ id: STORE, name: "Shared" }] });
  expect(state.lockFor).toEqual(["owner-1"]);
  expect(state.ownStoresRead).toBe(false);
});

it("a locked owner shows staff the staff note, not the top-up screen", async () => {
  state.locked = true;
  const { StaffOrdersLocked } = await import("@/components/orders/orders-locked");
  expect((await renderContent()).type).toBe(StaffOrdersLocked);
});

it("the owner still picks among their own stores", async () => {
  state.staff = false;
  const element = await renderContent();
  expect(element.props).toMatchObject({ stores: [{ id: "own-1" }, { id: "own-2" }] });
});
