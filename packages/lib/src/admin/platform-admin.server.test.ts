import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { SUPPORT_ACCOUNT_EMAILS } from "../support/support-accounts.lib";
import type { Queryable } from "./guard.server";
import { getPaymentsOverviewForAdmin } from "./platform-admin.server";

describe("getPaymentsOverviewForAdmin", () => {
  it("leaves the top-ups of Tallaby's own accounts out, and nothing else", async () => {
    const queries: { sql: string; params: unknown[] }[] = [];
    const q = {
      execute: async (query: SQL) => {
        const compiled = new PgDialect().sqlToQuery(query);
        queries.push(compiled);
        return compiled.sql.includes("seller_wallet_top_ups")
          ? [{ provider: "paymob", status: "succeeded", count: 2, amount: "150.50" }]
          : [];
      },
    } as unknown as Queryable;

    const overview = await getPaymentsOverviewForAdmin(q);

    expect(overview.topUps).toEqual([{ provider: "paymob", status: "succeeded", count: 2, amount: 150.5 }]);
    const topUps = queries.find((query) => query.sql.includes("seller_wallet_top_ups"))!;
    expect(topUps.sql).toContain("NOT EXISTS");
    expect(topUps.params).toEqual([...SUPPORT_ACCOUNT_EMAILS]);
    expect(queries.filter((query) => query !== topUps).every((query) => query.params.length === 0)).toBe(true);
  });
});
