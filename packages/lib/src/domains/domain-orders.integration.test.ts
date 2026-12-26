import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { NamecomClient } from "./namecom.server";
import { NamecomError } from "./namecom.server";

/**
 * Buy a domain against the test database (F-133d) with a fake name.com client:
 * charge, register, refund on a clear refusal, no refund on a timeout, the
 * idempotent replay, and nothing written when the wallet is short. Runs only
 * when TEST_DATABASE_URL is set (docs/ops/test-database.md); needs 0222.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const contact = {
  firstName: "Omar",
  lastName: "Ali",
  address1: "12 Tahrir St",
  city: "Cairo",
  state: "Cairo",
  zip: "11511",
  country: "EG",
  phone: "+201001234567",
  email: "qa-domain@example.test",
};

type FakeOptions = { create?: () => Promise<unknown>; getDomain?: () => Promise<unknown>; orders?: unknown[] };

function fakeClient(options: FakeOptions = {}) {
  const calls: string[] = [];
  const domainInfo = { domainName: "x", createDate: "2026-12-27T10:00:00Z", expireDate: "2027-12-27T10:00:00Z", autorenewEnabled: false, locked: true, privacyEnabled: true, renewalPrice: 12.99 };
  const client = {
    checkAvailability: async (names: string[]) => {
      calls.push("check");
      return names.map((domainName) => ({ domainName, sld: "x", tld: "com", purchasable: true, premium: false, purchasePrice: 10.99, renewalPrice: 12.99 }));
    },
    balance: async () => 500,
    createDomain: async () => {
      calls.push("create");
      if (options.create) return options.create();
      return { order: 77, totalPaid: 10.99, domain: domainInfo };
    },
    getDomain: async () => {
      calls.push("get");
      if (options.getDomain) return options.getDomain();
      return domainInfo;
    },
    listOrders: async () => options.orders ?? [],
    listRecords: async () => [],
    createRecord: async () => ({}),
    updateRecord: async () => ({}),
    deleteRecord: async () => undefined,
  } as unknown as NamecomClient;
  return { client, calls };
}

describe.skipIf(!TEST_DATABASE_URL)("buy a domain (integration)", { timeout: 120_000 }, () => {
  const sellerId = randomUUID();
  let storeId = "";
  const load = async () => ({ ...(await import("@workspace/db")), ...(await import("./domain-orders.server")) });

  const setBalance = async (egp: string) => {
    const { db, sellerWallet, eq } = await load();
    await db.update(sellerWallet).set({ balance: egp, status: "active" }).where(eq(sellerWallet.sellerId, sellerId));
  };
  const balance = async () => {
    const { db, sellerWallet, eq } = await load();
    const [row] = await db.select({ b: sellerWallet.balance }).from(sellerWallet).where(eq(sellerWallet.sellerId, sellerId));
    return Number(row!.b);
  };
  const order = async (id: string) => {
    const { db, domainOrders, eq } = await load();
    const [row] = await db.select().from(domainOrders).where(eq(domainOrders.id, id));
    return row!;
  };
  const buy = async (client: NamecomClient, domain = `qa-${randomUUID().slice(0, 8)}.com`, now?: () => Date) => {
    const { startDomainPurchase } = await load();
    return startDomainPurchase(
      { sellerId, storeId, domain, contact, acceptedAgreement: true, expectedPricePiastres: 80_000 },
      { client, now },
    );
  };

  beforeAll(async () => {
    process.env.NAMECOM_API_BASE = "https://api.dev.name.com";
    process.env.NAMECOM_USERNAME = "qa-test";
    process.env.NAMECOM_API_TOKEN = "qa";
    process.env.NAMECOM_ADMIN_CONTACT = JSON.stringify({ ...contact, email: "domains@example.test" });
    const { db, sql, sellerWallet } = await load();
    const email = `qa-${sellerId.slice(0, 8)}@example.test`;
    await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${sellerId}, ${email}, 'authenticated', 'authenticated')`);
    await db.execute(sql`INSERT INTO users (id, email, is_guest) VALUES (${sellerId}, ${email}, false) ON CONFLICT DO NOTHING`);
    await db.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, support_email, status)
      VALUES (${sellerId}, 'QA domains', 'QA domains', ${`qa-${sellerId.slice(0, 8)}`}, ${email}, 'approved')`);
    await db.insert(sellerWallet).values({ sellerId, balance: "0", currency: "EGP" }).onConflictDoNothing();
    storeId = randomUUID();
    await db.execute(sql`
      INSERT INTO stores (id, seller_id, name, subdomain, status)
      VALUES (${storeId}, ${sellerId}, 'QA domains', ${`qa-dom-${storeId.slice(0, 8)}`}, 'active')`);
    await db.execute(sql`INSERT INTO platform_switches (key, enabled) VALUES ('domain_purchase', true) ON CONFLICT (key) DO UPDATE SET enabled = true`);
  });

  afterAll(async () => {
    const { db, sql } = await load();
    await db.execute(sql`DELETE FROM domain_orders WHERE seller_id = ${sellerId}`);
    await db.execute(sql`DELETE FROM registered_domains WHERE seller_id = ${sellerId}`);
    await db.execute(sql`DELETE FROM seller_custom_domains WHERE seller_id = ${sellerId}`);
    await db.execute(sql`DELETE FROM auth.users WHERE id = ${sellerId}`);
    await db.execute(sql`UPDATE platform_switches SET enabled = false WHERE key = 'domain_purchase'`);
  });

  beforeEach(async () => {
    const { db, sql } = await load();
    await db.execute(sql`DELETE FROM domain_orders WHERE seller_id = ${sellerId}`);
    await db.execute(sql`DELETE FROM registered_domains WHERE seller_id = ${sellerId}`);
    await db.execute(sql`DELETE FROM seller_custom_domains WHERE seller_id = ${sellerId}`);
  });

  it("refuses when the wallet can't pay the full price, and writes nothing", async () => {
    await setBalance("799.00");
    const { client, calls } = fakeClient();
    expect(await buy(client)).toEqual({ ok: false, error: "insufficient_balance" });
    expect(calls).not.toContain("create");
    expect(await balance()).toBe(799);
  });

  it("charges EGP 800 for a $10.99 name and registers it", async () => {
    await setBalance("1000.00");
    const { client } = fakeClient();
    const result = await buy(client);
    expect(result.ok).toBe(true);
    expect(await balance()).toBe(200);
    const row = await order((result as { orderId: string }).orderId);
    // Registered; connecting needs a real provider, so it stops at connect_failed here.
    expect(["registered", "connecting", "connect_failed"]).toContain(row.status);
    expect(row.registeredDomainId).not.toBeNull();
    expect(row.totalPaidCents).toBe(1099);
  });

  it("refunds a clear refusal once", async () => {
    await setBalance("1000.00");
    const { client } = fakeClient({ create: () => Promise.reject(new NamecomError("unavailable", 422, "no", true)) });
    const result = await buy(client);
    const row = await order((result as { orderId: string }).orderId);
    expect(row.status).toBe("refunded");
    expect(await balance()).toBe(1000);
    const { advanceDomainOrder } = await load();
    await advanceDomainOrder(row.id, { client });
    expect(await balance()).toBe(1000);
  });

  it("never refunds a timeout, and the replay registers it", async () => {
    await setBalance("1000.00");
    const timeout = fakeClient({ create: () => Promise.reject(new NamecomError("timeout", null, "slow", false)) });
    const result = await buy(timeout.client);
    const id = (result as { orderId: string }).orderId;
    expect((await order(id)).status).toBe("unknown");
    expect(await balance()).toBe(200);

    const { advanceDomainOrder } = await load();
    const ok = fakeClient();
    // Inside the idempotency window, past the backoff: the same key is sent again.
    await advanceDomainOrder(id, { client: ok.client, now: () => new Date(Date.now() + 10 * 60_000) });
    expect(ok.calls).toContain("create");
    expect(["registered", "connecting", "connect_failed"]).toContain((await order(id)).status);
    expect(await balance()).toBe(200);
  });

  it("refunds after the window when name.com has neither the domain nor an order", async () => {
    await setBalance("1000.00");
    const timeout = fakeClient({ create: () => Promise.reject(new NamecomError("timeout", null, "slow", false)) });
    const id = ((await buy(timeout.client)) as { orderId: string }).orderId;
    const { advanceDomainOrder } = await load();
    const missing = fakeClient({ getDomain: () => Promise.reject(new NamecomError("not_found", 404, "no", false)), orders: [] });
    await advanceDomainOrder(id, { client: missing.client, now: () => new Date(Date.now() + 2 * 3_600_000) });
    expect((await order(id)).status).toBe("refunded");
    expect(await balance()).toBe(1000);
  });

  it("allows one open registration per seller", async () => {
    await setBalance("2000.00");
    const timeout = fakeClient({ create: () => Promise.reject(new NamecomError("timeout", null, "slow", false)) });
    expect((await buy(timeout.client)).ok).toBe(true);
    expect(await buy(timeout.client)).toEqual({ ok: false, error: "busy" });
    expect(await balance()).toBe(1200);
  });
});
