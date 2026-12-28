import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Insights › Reports for staff of a shared store (F-09d, reports.view, T3):
 * the report holds sales counts and sums only (no wallet, fee, payout or
 * Tallaby Pay figure), and a staff report (`storeOnly`) counts sales by
 * source of THIS store's orders only, never the owner's other stores.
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
  return { UNPAID_ONLINE, loadBestSellers: async () => [], productTitleSql: () => sql`'t'`, soldCte: () => sql`sold AS (SELECT 1)`, toSoldProduct: (r: unknown) => r };
});
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));
vi.mock("../_components/home.queries", () => ({ productImageUrl: (src: unknown) => src }));

const { getStoreReport } = await import("./reports.server");

const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "44444444-4444-4444-8444-444444444444";
const START = "2026-12-01T00:00:00+02:00";

const sourcesQuery = () => fake.queries.find((q) => q.sql.includes("AS source"))!;

beforeEach(() => {
  fake.queries = [];
});

describe("getStoreReport", () => {
  it("holds sales figures only: no wallet, fee, payout or Tallaby Pay field", async () => {
    const report = await getStoreReport(SELLER, STORE, START, "en", "EGP", { storeOnly: true });
    expect(Object.keys(report!).sort()).toEqual(["abandonedCheckouts", "best", "governorates", "paymentMethods", "sources", "worstCandidates"]);
    expect(JSON.stringify(Object.keys(report!))).not.toMatch(/wallet|fee|payout|balance|net|earning|tallaby/i);
  });

  it("the owner's sales by source keep every store of the account, as before", async () => {
    await getStoreReport(SELLER, STORE, START, "en", "EGP");
    expect(sourcesQuery().sql).not.toMatch(/AND o\.store_id = \$\d+::uuid\s+GROUP BY/);
  });

  it("a card order nobody paid is not a sale, in any table", async () => {
    await getStoreReport(SELLER, STORE, START, "en", "EGP");
    const counted = fake.queries.filter((q) => /AS (source|method|governorate),/.test(q.sql));
    expect(counted).toHaveLength(3);
    for (const { sql } of counted) expect(sql).toContain("NOT (o.status = 'payment_processing' AND o.payment_status IS DISTINCT FROM 'paid')");
  });

  it("a staff report counts only this store's orders", async () => {
    await getStoreReport(SELLER, STORE, START, "en", "EGP", { storeOnly: true });
    expect(sourcesQuery().sql).toMatch(/AND o\.store_id = \$\d+::uuid\s+GROUP BY/);
    expect(sourcesQuery().params).toEqual(expect.arrayContaining([SELLER, STORE]));
  });
});
