import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * Billing's invoices against a real database (F-195): which wallet charges are invoices, and only
 * the seller's own. Runs only when TEST_DATABASE_URL is set; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("billing invoices (integration)", { timeout: 60_000 }, () => {
  const [seller, other] = [randomUUID(), randomUUID()];
  const load = async () => ({ ...(await import("@workspace/db")), ...(await import("@workspace/db/wallet")), ...(await import("./billing-data.server")) });

  async function post(sellerId: string, amount: string, type: "service_charge" | "adjustment", referenceType: string, referenceId: string, description: string, metadata = {}) {
    const { db, postStoreWalletEntry } = await load();
    await db.transaction((tx) =>
      postStoreWalletEntry(tx, { sellerId, type, amount, currency: "EGP", referenceType: referenceType as "plan", referenceId, description, metadata }),
    );
  }

  beforeAll(async () => {
    const { db, sql } = await load();
    for (const id of [seller, other]) {
      const sub = `bi-${id.slice(0, 8)}`;
      await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${`${sub}@example.test`}, 'authenticated', 'authenticated')`);
      await db.execute(sql`UPDATE users SET is_guest = false, role = 'seller' WHERE id = ${id}`);
      await db.execute(sql`
        INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status)
        VALUES (${id}, ${sub}, ${sub}, ${sub}, ${sub}, 'bi@example.com', 'approved')`);
      await post(id, "9000.00", "adjustment", "admin", randomUUID(), "Tallaby adjustment");
    }
    const domain = randomUUID();
    await post(seller, "-3597.00", "service_charge", "plan", `${seller}:a`, "Tallaby Pro", { plan: "pro", interval: "quarterly", periodStart: "2027-01-10T10:00:00.000Z" });
    await post(seller, "-800.00", "service_charge", "domain", domain, "Domain shop.com (1 year)");
    await post(seller, "800.00", "adjustment", "domain_refund", domain, "Refund: domain shop.com was not registered");
    await post(seller, "-1.00", "service_charge", "store_app", `${seller}:per-order`, "App: x", { model: "per_order" });
    await post(seller, "-99.00", "service_charge", "store_app", `${seller}:monthly`, "App: x", { model: "monthly" });
    await post(other, "-499.00", "service_charge", "plan", `${other}:a`, "Tallaby Basic", { plan: "basic", interval: "monthly", periodStart: "2027-01-10T10:00:00.000Z" });
  }, 60_000);

  // The ledger is append-only and this database is thrown away, so nothing is cleaned up.

  it("lists plans, domains and app prices, not per-use charges, top-ups or refunds", async () => {
    const { listInvoices } = await load();
    const rows = await listInvoices(seller, null);
    expect(rows.map((row) => [row.description, row.amount, row.refunded])).toEqual(
      expect.arrayContaining([
        ["Tallaby Pro", "-3597.00", false],
        ["Domain shop.com (1 year)", "-800.00", true],
        ["App: x", "-99.00", false],
      ]),
    );
    expect(rows).toHaveLength(3);
  });

  it("opens the seller's own invoice only, and nothing that is not an invoice", async () => {
    const { db, sql, getInvoice, listInvoices } = await load();
    const [mine] = await listInvoices(seller, null);
    const [theirs] = await listInvoices(other, null);
    expect((await getInvoice(seller, mine!.id))?.id).toBe(mine!.id);
    expect(await getInvoice(seller, theirs!.id)).toBeNull();
    const [credit] = [...(await db.execute(sql`SELECT id FROM wallet_transactions WHERE seller_id = ${seller} AND type = 'adjustment' LIMIT 1`))] as { id: string }[];
    expect(await getInvoice(seller, credit!.id)).toBeNull();
  });

  it("reads the details a seller saved, and none for a new seller", async () => {
    const { db, sellers, eq, loadBillingParty } = await load();
    await db.update(sellers).set({ billingDetails: { companyName: "Nour", address: "Cairo", taxNumber: "123" } }).where(eq(sellers.id, seller));
    expect((await loadBillingParty(seller)).details).toEqual({ companyName: "Nour", address: "Cairo", taxNumber: "123" });
    expect((await loadBillingParty(other)).details).toEqual({ companyName: "", address: "", taxNumber: "" });
  });
});
