import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The Reports queries (F-09d, F-197): counts and sums only, each one tied to the seller AND the store,
 * and a card order nobody paid is never a sale.
 */

const fake = vi.hoisted(() => ({ queries: [] as { sql: string; params: unknown[] }[] }));

vi.mock("@workspace/db", async () => {
  const schema = await import("@workspace/db/schema");
  const { PgDialect } = await import("drizzle-orm/pg-core");
  const dialect = new PgDialect();
  const drizzle = await import("drizzle-orm");
  return {
    ...schema,
    ...drizzle,
    db: {
      execute: async (query: unknown) => {
        fake.queries.push(dialect.sqlToQuery(query as never));
        return [];
      },
    },
  };
});
vi.mock("@workspace/cache", () => ({
  // No cache in the test: every call runs the query.
  createCachedQuery: ({ query }: { query: (...args: unknown[]) => unknown }) => query,
  storeTags: { reports: () => "reports" },
}));
vi.mock("@workspace/lib/analytics/store-sales/server", async () => {
  const { sql } = await import("drizzle-orm");
  const { UNPAID_ONLINE } = await vi.importActual<typeof import("@workspace/lib/analytics/store-sales/server")>("@workspace/lib/analytics/store-sales/server");
  return { UNPAID_ONLINE, productTitleSql: () => sql`'t'`, soldCte: () => sql`sold AS (SELECT 1)`, toSoldProduct: (r: unknown) => r };
});
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));
vi.mock("../_components/home.queries", () => ({ productImageUrl: (src: unknown) => src }));

const { getDailySales, getProductCounts, getProductsReport, getSalesByChannel, getStoreReport } = await import("./reports.server");

const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "44444444-4444-4444-8444-444444444444";
const PERIOD = { start: "2026-12-01", end: "2026-12-07", days: 7 };
const PAID_ONLY = "NOT (o.status = 'payment_processing' AND o.payment_status IS DISTINCT FROM 'paid')";

beforeEach(() => {
  fake.queries = [];
});

const everyReport = async (storeId = STORE) => [
  await getStoreReport(SELLER, storeId, PERIOD, "EGP"),
  await getDailySales(SELLER, storeId, PERIOD, "EGP"),
  await getSalesByChannel(SELLER, storeId, PERIOD, "EGP"),
  await getProductsReport(SELLER, storeId, PERIOD, "EGP", { locale: "en", view: "best", sort: "sales", page: 1 }),
  await getProductsReport(SELLER, storeId, PERIOD, "EGP", { locale: "en", view: "weakest", sort: "units", page: 1 }),
  await getProductCounts(SELLER, storeId, PERIOD, "EGP"),
];

describe("Reports queries", () => {
  it("ties every query to the seller and the store", async () => {
    await everyReport();
    expect(fake.queries).toHaveLength(8);
    for (const { params } of fake.queries) expect(params).toEqual(expect.arrayContaining([SELLER, STORE]));
  });

  it("counts only this store's paid or cash orders, for the owner too", async () => {
    await everyReport();
    const sales = fake.queries.filter((q) => q.sql.includes("AS revenue_piastres"));
    expect(sales).toHaveLength(3);
    for (const { sql } of sales) {
      expect(sql).toMatch(/WHERE o\.store_id = \$\d+::uuid/);
      expect(sql).toContain(PAID_ONLY);
      expect(sql).toContain("NOT o.is_test");
    }
  });

  it("holds sales figures only: no wallet, fee, payout or Tallaby Pay field", async () => {
    const report = await getStoreReport(SELLER, STORE, PERIOD, "EGP");
    expect(Object.keys(report!).sort()).toEqual(["abandonedCheckouts", "governorates", "paymentMethods"]);
  });

  it("reads nothing for an id that can't be a store", async () => {
    expect(await everyReport("x' OR 1=1")).toEqual([null, null, null, null, null, null]);
    expect(fake.queries).toEqual([]);
  });
});
