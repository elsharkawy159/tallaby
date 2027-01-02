import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAuthUsers, createPartners } from "../../../db/src/testing/auth-users";

/** Everything that happens, for the admin (F-215), against a Postgres with 0267. Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("Admin activity (integration)", { timeout: 60_000 }, () => {
  const tag = randomUUID().slice(0, 6);
  const people: string[] = [];
  const orderIds: string[] = [];
  let d: typeof import("@workspace/db");
  let lib: typeof import("./server");
  let seller: string;
  let storeId: string;
  let productId: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    lib = await import("./server");
    seller = await person("Seller One");
    const name = `act-${tag}`;
    await d.db.insert(d.sellers).values({ id: seller, businessName: name, displayName: name, slug: name, subdomain: name, supportEmail: `${name}@example.com`, status: "approved" });
    const [store] = await d.db.select({ id: d.stores.id }).from(d.stores).where(eq(d.stores.sellerId, seller)).limit(1);
    storeId =
      store?.id ??
      (await d.db.insert(d.stores).values({ sellerId: seller, name, slug: name, subdomain: name, isPrimary: true }).returning({ id: d.stores.id }))[0]!.id;
    const [category] = await d.db.select({ id: d.categories.id }).from(d.categories).limit(1);
    const [product] = await d.db
      .insert(d.products)
      .values({ sellerId: seller, categoryId: category!.id, sku: name, quantity: 5, price: { base: 100, list: 100, final: 100 } } as unknown as typeof d.products.$inferInsert)
      .returning({ id: d.products.id });
    productId = product!.id;
  }, 120_000);

  afterAll(async () => {
    if (!d) return;
    await d.db.delete(d.adminNotifications).where(inArray(sql`coalesce(${d.adminNotifications.data}->>'userId', ${d.adminNotifications.data}->>'partnerId', ${d.adminNotifications.sellerId}::text)`, people));
    if (orderIds.length) {
      await d.db.delete(d.orderItems).where(inArray(d.orderItems.orderId, orderIds));
      await d.db.delete(d.orders).where(inArray(d.orders.id, orderIds));
    }
  });

  async function person(fullName: string) {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, fullName, isGuest: false, role: "customer", isVerified: true }).onConflictDoUpdate({ target: d.users.id, set: { fullName } });
    people.push(id);
    return id;
  }

  async function order(input: { lines?: number; status?: string; isTest?: boolean; store?: string | null; createdAt?: string } = {}) {
    const id = randomUUID();
    orderIds.push(id);
    await d.db.insert(d.orders).values({
      id,
      userId: seller,
      orderNumber: `ACT-${id.slice(0, 8)}`,
      subtotal: "100.00",
      totalAmount: "150.00",
      status: input.status ?? "pending",
      isTest: input.isTest ?? false,
      storeId: input.store === undefined ? storeId : input.store,
      ...(input.createdAt && { createdAt: input.createdAt }),
    } as unknown as typeof d.orders.$inferInsert);
    await d.db.insert(d.orderItems).values(
      Array.from({ length: input.lines ?? 1 }, () => ({ orderId: id, productId, sellerId: seller, sku: "x", productName: "Shirt", quantity: 1, price: "100.00", subtotal: "100.00", total: "100.00", commissionAmount: "0.00", commissionRate: "0.00", sellerEarning: "100.00" })) as unknown as (typeof d.orderItems.$inferInsert)[],
    );
    return id;
  }

  const rowsOf = (orderId: string) =>
    d.db.select().from(d.adminNotifications).where(eq(sql`${d.adminNotifications.data}->>'orderId'`, orderId));

  it("writes one row per order, and the first one only as the first order", async () => {
    expect((await rowsOf(await order())).map((row) => row.type)).toEqual(["first_order_received"]);
    const rows = await rowsOf(await order({ lines: 3 }));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: "order_created", storeId, sellerId: seller, data: { amount: "150.00", currency: "EGP", sellerName: `act-${tag}` } });
  });

  it("names the seller of a marketplace order", async () => {
    expect((await rowsOf(await order({ store: null })))[0]).toMatchObject({ type: "order_created", storeId: null, sellerId: seller });
  });

  it("waits for an online payment", async () => {
    const id = await order({ status: "payment_processing" });
    expect(await rowsOf(id)).toHaveLength(0);
    await d.db.update(d.orders).set({ status: "confirmed" }).where(eq(d.orders.id, id));
    await d.db.update(d.orders).set({ status: "shipped" } as never).where(eq(d.orders.id, id));
    expect((await rowsOf(id)).map((row) => row.type)).toEqual(["order_created"]);
  });

  it("stays silent about test, cancelled and imported orders", async () => {
    expect(await rowsOf(await order({ isTest: true }))).toHaveLength(0);
    expect(await rowsOf(await order({ status: "cancelled" }))).toHaveLength(0);
    expect(await rowsOf(await order({ createdAt: "2026-01-01T00:00:00Z" }))).toHaveLength(0);
  });

  it("announces a partner once, when they accept the terms, with the name read later", async () => {
    const id = await person("Mona Adel");
    await createPartners(id);
    const mine = () => d.db.select().from(d.adminNotifications).where(eq(d.adminNotifications.dedupeKey, `partner_joined:${id}`));
    await d.db.update(d.partners).set({ termsAcceptedAt: null }).where(eq(d.partners.id, id));
    await d.db.delete(d.adminNotifications).where(eq(d.adminNotifications.dedupeKey, `partner_joined:${id}`));
    await d.db.update(d.partners).set({ name: "Mona A.", termsAcceptedAt: new Date().toISOString() }).where(eq(d.partners.id, id));
    await d.db.update(d.partners).set({ termsAcceptedAt: new Date().toISOString() }).where(eq(d.partners.id, id));
    const rows = await mine();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.data).toEqual({ partnerId: id });
    const [named] = await lib.withActivityNames(rows);
    expect(named!.data).toMatchObject({ personName: "Mona A.", isPartner: true, isSeller: false });
  });

  it("notes a sign-in once a day per product, with no name in the row", async () => {
    const id = await person("Omar Ali");
    await lib.recordProductSignIn({ product: "chat", userId: id });
    await lib.recordProductSignIn({ product: "chat", userId: id });
    await lib.recordProductSignIn({ product: "partners", userId: id });
    await lib.recordProductSignIn({ product: "stores", userId: id, storeId });
    const rows = await d.db.select().from(d.adminNotifications).where(eq(sql`${d.adminNotifications.data}->>'userId'`, id));
    expect(rows.map((row) => row.data.product).sort()).toEqual(["chat", "partners", "stores"]);
    for (const row of rows) expect(Object.keys(row.data).sort()).toEqual(["product", "userId"]);
    expect(rows.find((row) => row.data.product === "stores")!.readAt).not.toBeNull();
    expect(rows.find((row) => row.data.product === "chat")!.readAt).toBeNull();

    const feed = await lib.listAdminNotifications(50);
    const mine = feed.items.filter((item) => item.data.userId === id);
    expect(mine.map((item) => item.data.product).sort()).toEqual(["chat", "partners"]);
    expect(mine[0]!.data.personName).toBe("Omar Ali");

    const has = async (filter: Parameters<typeof lib.listAdminActivity>[0]) => (await lib.listAdminActivity(filter, 1)).items.filter((item) => item.data.userId === id).length;
    expect(await has({})).toBe(2);
    expect(await has({ topic: "shoppers" })).toBe(1);
    expect(await has({ topic: "sign_ins" })).toBe(2);
    expect(await has({ product: "chat" })).toBe(1);
    expect(await has({ topic: "orders" })).toBe(0);
  });

  it("never throws, whatever it is given", async () => {
    await expect(lib.recordProductSignIn({ product: "chat", userId: "not an id" })).resolves.toBeUndefined();
    await expect(lib.recordProductSignIn({ product: "stores", userId: seller, storeId: randomUUID() })).resolves.toBeUndefined();
    expect(() => lib.noteSignIn(() => { throw new Error("outside a request"); }, "chat", seller)).not.toThrow();
  });

  it("counts today's sellers, orders and partners", async () => {
    const before = await lib.countAdminToday();
    await order();
    expect((await lib.countAdminToday()).orders).toBe(before.orders + 1);
    expect(before.sellers).toBeGreaterThan(0);
  });

  it("deletes only old orders and sign-ins", async () => {
    const id = await person("Old One");
    const old = new Date(Date.now() - 100 * 86_400_000).toISOString();
    await d.db.insert(d.adminNotifications).values([
      { type: "product_sign_in", data: { product: "chat", userId: id }, dedupeKey: `t1:${id}`, createdAt: old },
      { type: "partner_joined", data: { partnerId: id }, dedupeKey: `t2:${id}`, createdAt: old },
      { type: "product_sign_in", data: { product: "talent", userId: id }, dedupeKey: `t3:${id}` },
    ]);
    expect(await lib.cleanUpAdminActivity()).toBeGreaterThan(0);
    const left = await d.db.select({ key: d.adminNotifications.dedupeKey }).from(d.adminNotifications).where(inArray(d.adminNotifications.dedupeKey, [`t1:${id}`, `t2:${id}`, `t3:${id}`]));
    expect(left.map((row) => row.key).sort()).toEqual([`t2:${id}`, `t3:${id}`]);
  });
});
