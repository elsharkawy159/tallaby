import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";

/**
 * The SQL behind Admin › Wallets on a real Postgres (F-156, docs/ops/test-database.md):
 * the provider filter and the "to review" count. Skipped without TEST_DATABASE_URL;
 * its rows go with the auth user createAuthUsers removes.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("admin wallet reads (integration)", { timeout: 60_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const seller = randomUUID();
  let d: typeof import("@workspace/db");
  let view: typeof import("./wallet-view.server");

  beforeAll(async () => {
    d = await import("@workspace/db");
    view = await import("./wallet-view.server");
    await createAuthUsers(seller);
    await d.db.insert(d.users).values({ id: seller, isGuest: false, role: "seller", email: `wallet-${run}@example.test` });
    await d.db.insert(d.sellers).values({
      id: seller,
      businessName: `Wallet ${run}`,
      displayName: `Wallet ${run}`,
      slug: `wallet-${run}`,
      subdomain: `wallet-${run}`,
      supportEmail: "wallet@example.test",
      status: "approved",
    });
    const topUp = (provider: string, status: "pending" | "succeeded") => ({ sellerId: seller, amount: "200.00", provider, status });
    await d.db
      .insert(d.sellerWalletTopUps)
      .values([topUp("instapay", "pending"), topUp("vodafone_cash", "pending"), topUp("paymob", "pending"), topUp("paymob", "succeeded"), topUp("kashier", "succeeded")]);
  });

  const providers = async (filter: object) => {
    const page = await view.listStoreTopUpsPagedForAdmin({ sellerId: seller, ...filter });
    expect(page.rows).toHaveLength(page.totalCount);
    return page.rows.map((row) => row.provider).sort();
  };

  it("finds Paymob top-ups on their own", async () => {
    expect(await providers({ provider: ["paymob"] })).toEqual(["paymob", "paymob"]);
    expect(await providers({ provider: ["paymob"], status: ["succeeded"] })).toEqual(["paymob"]);
    expect(await providers({ provider: ["paymob", "kashier"], status: ["succeeded"] })).toEqual(["kashier", "paymob"]);
    expect(await providers({})).toHaveLength(5);
  });

  it("counts only manual top-ups as waiting for review", async () => {
    const { rows } = await view.listStoreWalletsForAdmin({ search: `Wallet ${run}` });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ sellerId: seller, pendingTopUps: 2 });
    const topUps = await view.listStoreTopUpsPagedForAdmin({ sellerId: seller });
    expect(topUps.rows.filter((row) => row.reviewable)).toHaveLength(2);
  });
});
