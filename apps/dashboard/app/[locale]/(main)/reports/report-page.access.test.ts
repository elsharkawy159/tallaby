import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STAFF, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Who may open a Reports page (F-09d, F-68, F-197): the store check comes before anything is read, the
 * OWNER's order lock decides, and Expenses is the owner's only.
 */
let world: World = defaultWorld();
const state = vi.hoisted(() => ({ locked: false, lockFor: [] as string[], plans: {} as Record<string, string> }));

vi.mock("@/lib/auth/require-seller.server", () => ({
  ...staffWorldModule(() => world),
  loadSeller: async (sellerId: string) => ({ plan: state.plans[sellerId] ?? "free", planExpiresAt: null, planGraceUntil: null }),
  loadOrderLock: async (sellerId: string) => {
    state.lockFor.push(sellerId);
    return { activated: !state.locked, ordersLocked: state.locked, firstOrderId: null, pendingReview: false, grace: null };
  },
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/i18n/navigation", () => ({ Link: () => null, redirect: vi.fn() }));
vi.mock("@workspace/lib/stores/server", () => ({ getStore: vi.fn() }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en", getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/stores/account-money.server", () => ({ loadStoreMoney: async () => ({ [STORE]: { currency: "SAR", label: undefined } }) }));
vi.mock("@/components/money", () => ({ MoneyText: () => null }));
vi.mock("@/components/dashboard/plan-gate.client", () => ({ PlanGate: () => null }));
vi.mock("@/components/orders/orders-locked", () => ({ OrdersLocked: () => null, StaffOrdersLocked: () => null }));
vi.mock("@/components/seller-ui", () => ({ PageContainer: () => null, PageHeader: () => null, SellerCard: () => null, SellerCardHeader: () => null }));
vi.mock("../_components/home-range.client", () => ({ HomeRangeProvider: () => null, RangePending: () => null, RangeSelect: () => null }));

const { ReportPageContent } = await import("./report-page");
const { OrdersLocked, StaffOrdersLocked } = await import("@/components/orders/orders-locked");
const { PlanGate } = await import("@/components/dashboard/plan-gate.client");
const { HomeRangeProvider } = await import("../_components/home-range.client");

const children = vi.fn(() => null);
const open = (over: Partial<Parameters<typeof ReportPageContent>[0]> = {}, storeId = STORE) =>
  ReportPageContent({
    name: "overview",
    params: Promise.resolve({ storeId }),
    searchParams: Promise.resolve({ store: "other", range: "7" }),
    children,
    ...over,
  }) as Promise<ReactElement>;

beforeEach(() => {
  world = defaultWorld();
  state.locked = false;
  state.lockFor = [];
  state.plans = {};
  children.mockClear();
});

const REFUSED = [
  ["orders", STORE, "active"],
  ["products", STORE, "active"],
  ["website", STORE, "active"],
  ["manager", OWNER_STORE_2, "active"],
  ["manager", STORE, "removed"],
] as const;

describe("Reports access", () => {
  it("gives the owner and a manager the store in the address, in the owner's account and the store's currency", async () => {
    for (const staff of [false, true]) {
      if (staff) asStaff(world, "manager");
      expect((await open()).type).toBe(HomeRangeProvider);
      const [context] = children.mock.lastCall as unknown as [Record<string, unknown>];
      expect(context).toMatchObject({ sellerId: OWNER, store: { id: STORE }, isOwner: !staff, currency: "SAR", period: { days: 7 } });
    }
    expect(state.lockFor).toEqual([OWNER, OWNER]);
  });

  it("is a 404 for other roles, another store and a removed member, before the lock is read", async () => {
    for (const [role, store, status] of REFUSED) {
      asStaff(world, role, store, status);
      await expect(open()).rejects.toThrow("NEXT_NOT_FOUND");
    }
    expect(state.lockFor).toEqual([]);
    expect(children).not.toHaveBeenCalled();
  });

  it("shows a locked owner the top-up screen and staff a note, and reads no report", async () => {
    state.locked = true;
    expect((await open()).type).toBe(OrdersLocked);
    asStaff(world, "manager");
    expect((await open()).type).toBe(StaffOrdersLocked);
    expect(children).not.toHaveBeenCalled();
  });

  it("tells a page that opens locked, so it can hide the sales", async () => {
    state.locked = true;
    await open({ opensLocked: true });
    expect(children).toHaveBeenCalledWith(expect.objectContaining({ salesLocked: true }));
  });

  it("opens Products and Channels on the store OWNER's plan only, whoever looks (F-204)", async () => {
    for (const staff of [false, true]) {
      if (staff) asStaff(world, "manager");
      for (const name of ["products", "channels"] as const) {
        // The staff member's own plan never opens it.
        state.plans = { [OWNER]: "free", [STAFF]: "pro" };
        const locked = await open({ name });
        expect(locked.type).toBe(PlanGate);
        expect(locked.props).toMatchObject({ feature: "advancedReports", isOwner: !staff, examples: true });
        // Example numbers only: the page under the pop-up reads none of the store's.
        expect(children).toHaveBeenLastCalledWith(expect.objectContaining({ sample: true }));
        for (const plan of ["basic", "pro"]) {
          state.plans = { [OWNER]: plan, [STAFF]: "free" };
          expect((await open({ name })).type).toBe(HomeRangeProvider);
          expect(children).toHaveBeenLastCalledWith(expect.objectContaining({ sample: false }));
        }
        children.mockClear();
      }
      state.plans = {};
      for (const name of ["overview", "statistics", "expenses"] as const) expect((await open({ name })).type).toBe(HomeRangeProvider);
      children.mockClear();
    }
  });

  it("keeps an owner's page from every team member, a manager too", async () => {
    await open({ ownerOnly: true });
    expect(children).toHaveBeenCalledWith(expect.objectContaining({ isOwner: true }));
    children.mockClear();
    asStaff(world, "manager");
    await expect(open({ ownerOnly: true })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(children).not.toHaveBeenCalled();
  });
});
