import { beforeEach, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * One store's report for staff of a shared store (F-09d): reports.view, the
 * OWNER's account and a store-only report (storeOnly, T3); every other role,
 * another store or a removed member is a 404 before any query.
 */

let world: World = defaultWorld();
const report = vi.hoisted(() => ({
  getStoreReport: vi.fn(async () => ({ governorates: [], sources: [], paymentMethods: [], abandonedCheckouts: 0, best: [], worstCandidates: [] })),
}));

vi.mock("@/lib/auth/require-seller.server", () => {
  const world$ = staffWorldModule(() => world);
  return { ...world$, requireOrdersStore: world$.requireStore };
});
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getTranslations: async () => Object.assign((key: string) => key, { has: () => false }),
}));
vi.mock("./reports.server", () => report);
vi.mock("./reports.client", () => ({ FunnelChart: () => null, GovernorateChart: () => null, SourcesChart: () => null }));
vi.mock("@/lib/analytics/home-traffic.server", () => ({ getHomeTraffic: async () => null }));
vi.mock("@/lib/analytics/store-views.server", () => ({ isStoreViewsConfigured: () => false }));
vi.mock("@/lib/stores/account-money.server", () => ({ loadStoreMoney: async () => ({}) }));
vi.mock("../_components/home-ui", () => ({ EmptyState: () => null, HeaderLink: () => null, HomeCard: () => null, HomeCardHeader: () => null, ProductThumb: () => null }));
vi.mock("@/components/seller-ui", () => ({ IconTile: () => null, KpiCard: () => null, KpiGrid: () => null, Note: () => null, ResponsiveTable: () => null }));
vi.mock("@/components/money", () => ({ MoneyText: () => null }));
vi.mock("@/i18n/navigation", () => ({ Link: () => null }));

const { StoreReportData } = await import("./reports.data");

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
});

const render = () => StoreReportData({ storeId: STORE, range: 30 });

it("the owner's report is the account-wide one, as before", async () => {
  await render();
  expect(report.getStoreReport).toHaveBeenCalledWith(OWNER, STORE, expect.any(String), "en", "EGP", { storeOnly: false });
});

it("a manager of THIS store gets the store-only report in the owner's account", async () => {
  asStaff(world, "manager");
  await render();
  expect(report.getStoreReport).toHaveBeenCalledWith(OWNER, STORE, expect.any(String), "en", "EGP", { storeOnly: true });
});

it("is a 404 for other roles, another store and a removed member", async () => {
  for (const [role, store, status] of [
    ["orders", STORE, "active"],
    ["products", STORE, "active"],
    ["website", STORE, "active"],
    ["manager", OWNER_STORE_2, "active"],
    ["manager", STORE, "removed"],
  ] as const) {
    asStaff(world, role, store, status);
    await expect(render()).rejects.toThrow("NEXT_NOT_FOUND");
  }
  expect(report.getStoreReport).not.toHaveBeenCalled();
});
