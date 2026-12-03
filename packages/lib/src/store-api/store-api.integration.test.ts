import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { StoreApiContext } from "./context.server";
import type { StoreApiError } from "./errors.lib";
import * as dto from "./index";

/**
 * The store services against a real Postgres (ROADMAP.md F-17b): a key of store
 * A never reads or changes store B's orders, coupons, stock, prices or
 * customers, whether B is another seller's store or another store of the same
 * seller. Runs only when TEST_DATABASE_URL is set; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const sent = vi.hoisted(() => ({ bosta: [] as string[] }));
vi.mock("../orders/notify", async (original) => ({
  ...(await original<object>()),
  sendOrderEventEmail: async () => ({ success: true }),
  notifyOrderWhatsApp: async () => undefined,
}));
vi.mock("../shipping/bosta-ship.server", async (original) => ({
  ...(await original<object>()),
  autoShipOrderWithBosta: async (_store: string, order: string) => void sent.bosta.push(order),
}));
vi.mock("../tallaby-pay/release.server", async (original) => ({
  ...(await original<object>()),
  releaseTallabyPayOrderOnDelivery: async () => undefined,
}));
vi.mock("../integrations/meta-tracking.server", async (original) => ({
  ...(await original<object>()),
  sendDeliveredMetaPurchase: async () => undefined,
}));

describe.skipIf(!TEST_DATABASE_URL)("store api (integration)", { timeout: 120_000 }, () => {
  const tag = randomUUID().slice(0, 8);
  const sellerA = randomUUID();
  const sellerB = randomUUID();
  const storeA = randomUUID();
  const storeA2 = randomUUID();
  const storeB = randomUUID();
  const users: string[] = [];

  const load = async () => ({ ...(await import("@workspace/db")), api: await import("./server") });
  const ctx = (over: Partial<StoreApiContext> = {}): StoreApiContext => ({
    sellerId: sellerA,
    storeId: storeA,
    userId: sellerA,
    scopes: ["store.read", "customers.read", "products.write", "orders.write"],
    locale: "en",
    source: "api",
    grantId: null,
    ...over,
  });
  /** Everyone who must get nothing of store A. */
  const strangers = (): [string, StoreApiContext][] => [
    ["another seller", ctx({ sellerId: sellerB, userId: sellerB, storeId: storeB })],
    ["another store of the seller", ctx({ storeId: storeA2 })],
    ["another seller naming store A", ctx({ sellerId: sellerB, userId: sellerB })],
  ];
  const codeOf = async (run: () => Promise<unknown>) => {
    try {
      await run();
      return "ok";
    } catch (error) {
      return (error as StoreApiError).code ?? error;
    }
  };

  async function newUser(id: string) {
    const { db, sql } = await load();
    users.push(id);
    await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${`qa-${id.slice(0, 8)}@example.test`}, 'authenticated', 'authenticated')`);
    await db.execute(sql`INSERT INTO users (id) VALUES (${id}) ON CONFLICT (id) DO NOTHING`);
  }

  async function newProduct(sellerId: string, storeId: string, over: Record<string, unknown> = {}) {
    const { db, categories, products, productTranslations } = await load();
    let [category] = await db.select({ id: categories.id }).from(categories).limit(1);
    if (!category) [category] = await db.insert(categories).values({ name: "QA", slug: `qa-${tag}` } as never).returning({ id: categories.id });
    const id = randomUUID();
    await db.insert(products).values({
      id,
      sellerId,
      storeId,
      categoryId: category!.id,
      status: "active",
      quantity: "10",
      price: { base: 120, list: 120, final: 100, discountType: "amount", discountValue: 20 },
      images: ["a.jpg"],
      sku: `QA-${id.slice(0, 8)}`,
      ...over,
    } as never);
    await db.insert(productTranslations).values({ productId: id, locale: "en", title: `Lamp ${id.slice(0, 4)}`, slug: `lamp-${id}` } as never);
    return id;
  }

  async function newVariant(productId: string, stock: number | null) {
    const { db, productVariants } = await load();
    const [row] = await db
      .insert(productVariants)
      .values({ productId, title: "Red", stock, price: { base: 50, list: 50, final: 50, discountType: null, discountValue: null } } as never)
      .returning({ id: productVariants.id });
    return row!.id;
  }

  async function newOrder(storeId: string, sellerId: string, productId: string, over: { phone?: string; createdAt?: string; order?: Record<string, unknown>; alsoSeller?: string } = {}) {
    const { db, sql, orders, orderItems } = await load();
    const customer = randomUUID();
    await newUser(customer);
    const [address] = (await db.execute(sql`
      INSERT INTO user_addresses (user_id, full_name, phone, address_line1, city, state, postal_code, country)
      VALUES (${customer}, 'Mona Ali', ${over.phone ?? "01012345678"}, '12 El Nasr St', 'Nasr City', 'Cairo', '', 'EG') RETURNING id`)) as unknown as { id: string }[];
    const id = randomUUID();
    await db.insert(orders).values({
      id,
      orderNumber: `SA-${id.slice(0, 10)}`,
      userId: customer,
      subtotal: "200.00",
      totalAmount: "230.50",
      shippingCost: "30.50",
      status: "pending",
      paymentStatus: "pending",
      paymentMethod: "cash_on_delivery",
      orderSource: "storefront",
      storeId,
      shippingAddressId: address!.id,
      notes: "Call Mona first",
      ...(over.createdAt ? { createdAt: over.createdAt, updatedAt: over.createdAt } : {}),
      ...over.order,
    } as never);
    const line = (owner: string, product: string) => ({
      orderId: id,
      productId: product,
      sellerId: owner,
      sku: "QA",
      productName: owner === sellerId ? "Lamp" : "Someone else's chair",
      quantity: 2,
      price: "100.00",
      subtotal: "200.00",
      total: "200.00",
      commissionAmount: "0",
      commissionRate: 0,
      sellerEarning: "200.00",
      status: "pending",
      fulfillmentType: "seller_fulfilled",
      ...(over.createdAt ? { createdAt: over.createdAt } : {}),
    });
    await db.insert(orderItems).values([line(sellerId, productId), ...(over.alsoSeller ? [line(over.alsoSeller, productId)] : [])] as never);
    return id;
  }

  const stockOf = async (productId: string) => {
    const { db, eq, products } = await load();
    const [row] = await db.select({ q: products.quantity }).from(products).where(eq(products.id, productId));
    return Number(row!.q);
  };

  beforeAll(async () => {
    const { db, sql } = await load();
    for (const id of [sellerA, sellerB]) {
      await newUser(id);
      await db.execute(sql`
        INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status)
        VALUES (${id}, 'QA', 'QA', ${`sa-${id.slice(0, 8)}`}, ${`sa-${id.slice(0, 8)}`}, 'sa@example.com', 'approved')`);
    }
    for (const [id, owner] of [[storeA, sellerA], [storeA2, sellerA], [storeB, sellerB]] as const) {
      await db.execute(sql`INSERT INTO stores (id, seller_id, name, subdomain, settings) VALUES (${id}, ${owner}, 'QA', ${`sa-${id.slice(0, 8)}`}, '{"currency":"SAR"}'::jsonb)`);
    }
    await db.execute(sql`INSERT INTO platform_switches (key, enabled) VALUES ('stores_catalog_split', true) ON CONFLICT (key) DO NOTHING`);
  }, 120_000);

  afterAll(async () => {
    const { db, sql } = await load();
    const ids = sql.join(users.map((id) => sql`${id}::uuid`), sql`, `);
    await db.execute(sql`DELETE FROM shipments WHERE order_id IN (SELECT id FROM orders WHERE user_id IN (${ids}))`);
    await db.execute(sql`DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id IN (${ids}))`);
    await db.execute(sql`DELETE FROM orders WHERE user_id IN (${ids})`);
    await db.execute(sql`DELETE FROM users WHERE id IN (${ids})`);
    await db.execute(sql`DELETE FROM auth.users WHERE id IN (${ids})`);
  }, 120_000);

  describe("orders", () => {
    let product = "";
    beforeAll(async () => {
      product = await newProduct(sellerA, storeA);
    }, 60_000);

    it("lists and reads an order as the schemas say, and nobody else can", async () => {
      const { api } = await load();
      const id = await newOrder(storeA, sellerA, product);
      const order = await api.getOrder(ctx(), { orderId: id });
      expect(dto.orderSchema.parse(order)).toEqual(order);
      expect(order).toMatchObject({
        status: "new",
        total: "230.50",
        currency: "EGP",
        customer: { name: "Mona Ali", phone: "01012345678", masked: false },
        address: { city: "Nasr City" },
        allowedActions: ["confirm", "cancel"],
      });
      const list = await api.listOrders(ctx(), { search: order.number, includeItems: true });
      expect(dto.listOrdersOutputSchema.parse(list)).toEqual(list);
      expect(list.data.map((o) => o.id)).toEqual([id]);

      for (const [, stranger] of strangers()) {
        expect(await codeOf(() => api.getOrder(stranger, { orderId: id }))).toBe("not_found");
        expect(await codeOf(() => api.getAllowedOrderActions(stranger, { orderId: id }))).toBe("not_found");
        expect(await codeOf(() => api.runOrderAction(stranger, { orderId: id, action: "confirm" }))).toBe("not_found");
        const bulk = await api.runOrderActions(stranger, { orderIds: [id], action: "confirm" }).catch((e: StoreApiError) => e.code);
        expect(bulk === "not_found" || (typeof bulk === "object" && bulk.data.done === 0 && bulk.data.results[0]!.error!.code === "not_found")).toBe(true);
        const seen = await api.listOrders(stranger, {}).then((r) => r.data.map((o) => o.id), () => []);
        expect(seen).not.toContain(id);
      }
      expect((await api.getOrder(ctx(), { orderId: id })).status).toBe("new");
    });

    it("hides the customer without customers.read, and a name search finds nothing", async () => {
      const { api } = await load();
      const id = await newOrder(storeA, sellerA, product);
      const masked = ctx({ scopes: ["store.read"] });
      const order = await api.getOrder(masked, { orderId: id });
      expect(JSON.stringify(order)).not.toMatch(/Mona|01012345678|Nasr|Call|@/);
      expect(order.customer).toMatchObject({ name: "M***", phone: "***78", masked: true });
      expect((await api.listOrders(masked, { search: "Mona" })).data).toEqual([]);
      expect((await api.listOrders(ctx(), { search: "mona" })).data.map((o) => o.id)).toContain(id);
    });

    it("never shows or moves an order shared with another seller", async () => {
      const { api } = await load();
      const id = await newOrder(storeA, sellerA, product, { alsoSeller: sellerB });
      const order = await api.getOrder(ctx(), { orderId: id });
      expect(order.items).toHaveLength(1);
      expect(JSON.stringify(order)).not.toContain("chair");
      expect(order).toMatchObject({ viewOnly: "multi_seller", allowedActions: [], itemCount: 2 });
      expect(await codeOf(() => api.runOrderAction(ctx(), { orderId: id, action: "confirm" }))).toBe("not_allowed");
    });

    it("pages without repeating or skipping when new orders arrive", async () => {
      const { api } = await load();
      const store = ctx({ storeId: storeA2 });
      const other = await newProduct(sellerA, storeA2);
      const at = (n: number) => `2026-03-0${n}T10:00:00.12345${n}Z`;
      // Two orders in the same microsecond: the id decides.
      const ids = [await newOrder(storeA2, sellerA, other, { createdAt: at(1) }), await newOrder(storeA2, sellerA, other, { createdAt: at(1) }), await newOrder(storeA2, sellerA, other, { createdAt: at(2) })];
      const first = await api.listOrders(store, { limit: 1 });
      expect(first.data.map((o) => o.id)).toEqual([ids[2]]);
      await newOrder(storeA2, sellerA, other, { createdAt: at(3) });
      const second = await api.listOrders(store, { limit: 1, cursor: first.nextCursor! });
      const third = await api.listOrders(store, { limit: 5, cursor: second.nextCursor! });
      expect([...second.data, ...third.data].map((o) => o.id).sort()).toEqual([ids[0], ids[1]].sort());
      expect(third.nextCursor).toBeNull();

      expect((await api.listOrders(store, { from: "2026-03-01", to: "2026-03-01" })).data).toHaveLength(2);
      const changed = await api.listOrders(store, { updatedSince: "2026-03-02T00:00:00Z", limit: 1 });
      expect(changed.data[0]!.id).toBe(ids[2]);
      expect((await api.listOrders(store, { updatedSince: "2026-03-02T00:00:00Z", cursor: changed.nextCursor! })).data).toHaveLength(1);
      expect(await codeOf(() => api.listOrders(store, { cursor: changed.nextCursor! }))).toBe("validation_failed");
    });

    it("confirms, ships and delivers like the dashboard, and a stale second try is a conflict", async () => {
      const { api } = await load();
      const id = await newOrder(storeA, sellerA, product);
      const confirmed = await api.runOrderAction(ctx(), { orderId: id, action: "confirm" });
      expect(dto.runOrderActionOutputSchema.parse(confirmed.data)).toEqual(confirmed.data);
      expect(confirmed.data.order).toMatchObject({ status: "to_ship", allowedActions: ["ship", "cancel"] });
      await vi.waitFor(() => expect(sent.bosta).toContain(id));
      expect(await codeOf(() => api.runOrderAction(ctx(), { orderId: id, action: "confirm" }))).toBe("not_allowed");
      const shipped = await api.runOrderAction(ctx(), { orderId: id, action: "ship" });
      expect(shipped.data.order!.status).toBe("out_for_delivery");
      expect(await codeOf(() => api.runOrderAction(ctx(), { orderId: id, action: "fail" }))).toBe("validation_failed");
      const failed = await api.runOrderAction(ctx(), { orderId: id, action: "fail", reason: "No answer" });
      expect(failed.data.order).toMatchObject({ status: "failed", shipment: { failureReason: "No answer" } });
      await api.runOrderAction(ctx(), { orderId: id, action: "ship" });
      const delivered = await api.runOrderAction(ctx(), { orderId: id, action: "deliver" });
      expect(delivered.data.order).toMatchObject({ status: "delivered" });
      expect(delivered.data.order!.deliveredAt).toMatch(/Z$/);
    });

    it("cancels an unpaid order into stock and refuses one with money in", async () => {
      const { api, db, eq, orders } = await load();
      const id = await newOrder(storeA, sellerA, product);
      const before = await stockOf(product);
      const cancelled = await api.runOrderAction(ctx(), { orderId: id, action: "cancel" });
      expect(cancelled.data.order!.status).toBe("cancelled");
      expect(cancelled.invalidation?.tags.length).toBeGreaterThan(0);
      expect(await stockOf(product)).toBe(before + 2);

      const paid = await newOrder(storeA, sellerA, product, { order: { paymentStatus: "paid" } });
      const deposit = await newOrder(storeA, sellerA, product, { order: { depositStatus: "paid", depositAmount: "50.00", depositPercent: 20 } });
      for (const orderId of [paid, deposit]) {
        expect(await api.getAllowedOrderActions(ctx(), { orderId })).toMatchObject({ cancelInDashboardOnly: true });
        expect(await codeOf(() => api.runOrderAction(ctx(), { orderId, action: "cancel" }))).toBe("not_allowed");
      }
      const bulk = await api.runOrderActions(ctx(), { orderIds: [paid, deposit], action: "cancel" });
      expect(bulk.data).toMatchObject({ done: 0, failed: 2 });
      const [row] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, paid));
      expect(row!.status).toBe("pending");
    });

    it("says what is missing when a closed order needs stock", async () => {
      const { api, db, eq, products } = await load();
      const scarce = await newProduct(sellerA, storeA);
      const id = await newOrder(storeA, sellerA, scarce, { order: { status: "cancelled" } });
      await db.update(products).set({ quantity: "1" }).where(eq(products.id, scarce));
      await expect(api.runOrderAction(ctx(), { orderId: id, action: "reopen" })).rejects.toMatchObject({
        code: "insufficient_stock",
        details: { shortage: [{ title: "Lamp", need: 2, have: 1 }] },
      });
      const done = await api.runOrderAction(ctx(), { orderId: id, action: "reopen", addMissingStock: true });
      expect(done.data.order!.status).toBe("to_ship");
      expect(await stockOf(scarce)).toBe(0);
    });
  });

  describe("two people at once", () => {
    /** Runs `first` to the end after the next action has read its rows and before it writes. */
    async function between(first: () => Promise<unknown>) {
      const { db } = await load();
      const transaction = db.transaction.bind(db);
      const spy = vi.spyOn(db, "transaction").mockImplementationOnce((async (...args: Parameters<typeof transaction>) => {
        spy.mockRestore();
        await first();
        return transaction(...args);
      }) as never);
    }

    it("a return restocked and reopened ends with the right stock, whoever is first", async () => {
      const { api } = await load();
      const product = await newProduct(sellerA, storeA);
      const restockFirst = await newOrder(storeA, sellerA, product, { order: { status: "returned" } });
      await between(() => api.runOrderAction(ctx(), { orderId: restockFirst, action: "restock" }));
      await api.runOrderAction(ctx(), { orderId: restockFirst, action: "reopen" });
      // Back on the shelf (12), then taken again for the reopened order.
      expect(await stockOf(product)).toBe(10);

      const reopenFirst = await newOrder(storeA, sellerA, product, { order: { status: "returned" } });
      await between(() => api.runOrderAction(ctx(), { orderId: reopenFirst, action: "reopen" }));
      expect(await codeOf(() => api.runOrderAction(ctx(), { orderId: reopenFirst, action: "restock" }))).toBe("conflict");
      expect(await stockOf(product)).toBe(10);

      const cancelled = await newOrder(storeA, sellerA, product, { order: { status: "returned" } });
      await between(() => api.runOrderAction(ctx(), { orderId: cancelled, action: "restock" }));
      await api.runOrderAction(ctx(), { orderId: cancelled, action: "cancel" });
      expect(await stockOf(product)).toBe(12);
    });

    it("an order without a shipment is shipped only from the status the seller saw", async () => {
      const { api, db, eq, orders, shipments } = await load();
      const product = await newProduct(sellerA, storeA);
      const statusOf = async (id: string) => (await db.select({ status: orders.status }).from(orders).where(eq(orders.id, id)))[0]!.status;

      // Reopening takes the stock again (12 → 10); the ship that read "cancelled" must not take it twice.
      const reopened = await newOrder(storeA, sellerA, product, { order: { status: "cancelled" } });
      await between(() => api.runOrderAction(ctx(), { orderId: reopened, action: "reopen" }));
      expect(await codeOf(() => api.runOrderAction(ctx(), { orderId: reopened, action: "ship" }))).toBe("conflict");
      expect([await stockOf(product), await statusOf(reopened)]).toEqual([8, "confirmed"]);

      // Cancelling puts it back; the ship that read "confirmed" must not send the order out.
      await between(() => api.runOrderAction(ctx(), { orderId: reopened, action: "cancel" }));
      expect(await codeOf(() => api.runOrderAction(ctx(), { orderId: reopened, action: "ship" }))).toBe("conflict");
      expect([await stockOf(product), await statusOf(reopened)]).toEqual([10, "cancelled"]);
      expect(await db.select({ id: shipments.id }).from(shipments).where(eq(shipments.orderId, reopened))).toEqual([]);
    });

    it("restoring from Trash never brings back a product Tallaby took down there", async () => {
      const { db, eq, products } = await load();
      const { restoreProducts, trashProducts } = await import("../products/trash.server");
      const productId = await newProduct(sellerA, storeA);
      const takeDown = () => db.update(products).set({ status: "rejected" }).where(eq(products.id, productId));
      const row = async () => (await db.select({ status: products.status, deletedAt: products.deletedAt }).from(products).where(eq(products.id, productId)))[0]!;

      await trashProducts(sellerA, sellerA, [productId]);
      await takeDown();
      expect(await restoreProducts(sellerA, [productId], { canPublish: true })).toMatchObject({ restored: [productId], wentLive: false });
      expect(await row()).toEqual({ status: "rejected", deletedAt: null });

      // Taken down after Restore read it: it stays in Trash, and the next Restore brings it back rejected.
      await db.update(products).set({ status: "active" }).where(eq(products.id, productId));
      await trashProducts(sellerA, sellerA, [productId]);
      const read = db.query.products.findMany.bind(db.query.products);
      const spy = vi.spyOn(db.query.products, "findMany").mockImplementationOnce((async (...args: Parameters<typeof read>) => {
        const rows = await read(...args);
        await takeDown();
        return rows;
      }) as never);
      expect((await restoreProducts(sellerA, [productId], { canPublish: true })).restored).toEqual([]);
      spy.mockRestore();
      expect((await row()).status).toBe("rejected");
    });

    it("an edit with a slow photo never brings back a product Tallaby took down", async () => {
      const { db, eq, products } = await load();
      const { agentUpdateProduct } = await import("../products/agent-products.server");
      const productId = await newProduct(sellerA, storeA);
      const takeDown = async () => {
        await db.update(products).set({ status: "rejected" }).where(eq(products.id, productId));
        return { ok: true as const, path: "b.jpg" };
      };
      const saved = await agentUpdateProduct(
        { sellerId: sellerA, userId: sellerA, sellerStatus: "approved", storeId: storeA },
        { storeId: storeA, productId, quantity: 3, images: ["https://example.com/b.jpg"] } as never,
        takeDown,
      );
      expect(saved).toMatchObject({ status: "rejected", wentLive: false });
      const [row] = await db.select({ status: products.status, images: products.images }).from(products).where(eq(products.id, productId));
      expect(row).toEqual({ status: "rejected", images: ["b.jpg"] });
    });
  });

  describe("customers", () => {
    it("lists this store's customers only, page by page", async () => {
      const { api } = await load();
      const product = await newProduct(sellerB, storeB);
      const b = ctx({ sellerId: sellerB, userId: sellerB, storeId: storeB });
      for (const phone of ["01111111111", "01222222222", "01111111111"]) await newOrder(storeB, sellerB, product, { phone });
      const all = await api.listCustomers(b, {});
      expect(dto.listCustomersOutputSchema.parse(all)).toEqual(all);
      expect(all.data.map((c) => [c.phone, c.orders])).toEqual([["01111111111", 2], ["01222222222", 1]]);
      const first = await api.listCustomers(b, { limit: 1 });
      const second = await api.listCustomers(b, { limit: 1, cursor: first.nextCursor! });
      expect([first.data[0]!.phone, second.data[0]!.phone, second.nextCursor]).toEqual(["01111111111", "01222222222", null]);
      expect((await api.listCustomers(b, { filter: "repeat" })).data).toHaveLength(1);

      const a = await api.listCustomers(ctx(), { limit: 100 });
      expect(a.data.map((c) => c.phone)).not.toContain("01111111111");
      expect(await codeOf(() => api.listCustomers(ctx({ storeId: storeB }), {}))).toBe("not_found");
      expect(await codeOf(() => api.listCustomers(ctx({ scopes: ["store.read"] }), {}))).toBe("scope_missing");
    });
  });

  describe("coupons", () => {
    const input = (code: string, over: object = {}) => ({
      code,
      name: "Summer",
      discountType: "percentage" as const,
      discountValue: "15",
      expiresAt: "2099-01-01T00:00:00Z",
      ...over,
    });

    it("creates, changes one field, turns off and deletes; nobody else can", async () => {
      const { api } = await load();
      const code = `QA${tag}`.toUpperCase();
      const made = await api.createCoupon(ctx(), input(code, { minimumPurchase: "500" }));
      expect(dto.couponSchema.parse(made.data)).toEqual(made.data);
      expect(made.data).toMatchObject({ code, state: "active", currency: "SAR", discountValue: "15.00", allStores: false });
      expect(await codeOf(() => api.createCoupon(ctx({ storeId: storeA2 }), input(code)))).toBe("conflict");
      const couponId = made.data.id;

      for (const [, stranger] of strangers()) {
        expect(await codeOf(() => api.updateCoupon(stranger, { couponId, name: "Mine" }))).toBe("not_found");
        expect(await codeOf(() => api.setCouponActive(stranger, { couponId, isActive: false }))).toBe("not_found");
        expect(await codeOf(() => api.deleteCoupon(stranger, { couponId }))).toBe("not_found");
        const seen = await api.listCoupons(stranger, {}).then((r) => r.data.map((c) => c.id), () => []);
        expect(seen).not.toContain(couponId);
      }

      const changed = await api.updateCoupon(ctx(), { couponId, discountValue: "20.5", isActive: false });
      expect(changed.data).toMatchObject({ name: "Summer", discountValue: "20.50", minimumPurchase: "500.00", state: "off" });
      expect(await codeOf(() => api.updateCoupon(ctx(), { couponId, discountValue: "95" }))).toBe("validation_failed");
      const foreign = await newProduct(sellerB, storeB);
      expect(await codeOf(() => api.updateCoupon(ctx(), { couponId, productIds: [foreign] }))).toBe("validation_failed");
      const list = await api.listCoupons(ctx(), { isActive: false, search: code });
      expect(dto.listCouponsOutputSchema.parse(list)).toEqual(list);
      expect(list.data).toHaveLength(1);
      expect((await api.deleteCoupon(ctx(), { couponId })).data).toEqual({ couponId, result: "deleted" });
    });

    it("leaves a coupon of all the seller's stores to the dashboard, unless there is one store", async () => {
      const { api, db, coupons } = await load();
      const insert = async (sellerId: string) => {
        const [row] = await db
          .insert(coupons)
          .values({ sellerId, code: `ALL${randomUUID().slice(0, 8)}`.toUpperCase(), name: "All", discountType: "percentage", discountValue: "5", startsAt: "2026-01-01T00:00:00Z", expiresAt: "2099-01-01T00:00:00Z", isActive: true })
          .returning({ id: coupons.id });
        return row!.id;
      };
      const shared = await insert(sellerA);
      expect((await api.listCoupons(ctx(), { limit: 100 })).data.find((c) => c.id === shared)).toMatchObject({ allStores: true });
      expect(await codeOf(() => api.updateCoupon(ctx(), { couponId: shared, name: "Changed" }))).toBe("not_allowed");
      expect(await codeOf(() => api.setCouponActive(ctx(), { couponId: shared, isActive: false }))).toBe("not_allowed");
      expect(await codeOf(() => api.deleteCoupon(ctx(), { couponId: shared }))).toBe("not_allowed");

      const b = ctx({ sellerId: sellerB, userId: sellerB, storeId: storeB });
      const { db: q, sql } = await load();
      // The seller trigger may have made a first store beside storeB.
      await q.execute(sql`UPDATE stores SET deleted_at = now() WHERE seller_id = ${sellerB} AND id <> ${storeB}`);
      const only = await insert(sellerB);
      expect((await api.updateCoupon(b, { couponId: only, name: "Changed" })).data).toMatchObject({ name: "Changed", allStores: true });
    });
  });

  describe("stock", () => {
    it("sets and adjusts, all or nothing, and only in its own store", async () => {
      const { api } = await load();
      const plain = await newProduct(sellerA, storeA, { quantity: "4" });
      const withVariant = await newProduct(sellerA, storeA);
      const variantId = await newVariant(withVariant, 3);
      const saved = await api.updateInventory(ctx(), {
        lines: [{ productId: plain, set: 0 }, { productId: withVariant, variantId, adjust: 5 }],
      });
      expect(dto.updateInventoryOutputSchema.parse(saved.data)).toEqual(saved.data);
      expect(saved.data).toEqual({
        changed: 2,
        lines: [{ productId: plain, variantId: null, before: 4, after: 0 }, { productId: withVariant, variantId, before: 3, after: 8 }],
      });
      expect(saved.invalidation?.tags.length).toBeGreaterThan(0);

      const list = await api.listInventory(ctx(), { productId: withVariant });
      expect(dto.listInventoryOutputSchema.parse(list)).toEqual(list);
      expect(list.data).toMatchObject([{ variantId, stock: 8, tracking: "tracked", isLow: false }]);
      expect((await api.listInventory(ctx(), { lowStock: true, limit: 100 })).data.map((l) => l.productId)).toContain(plain);

      for (const [, stranger] of strangers()) {
        expect(await codeOf(() => api.updateInventory(stranger, { lines: [{ productId: withVariant, variantId, set: 1 }] }))).toBe("not_found");
        const seen = await api.listInventory(stranger, { limit: 100 }).then((r) => r.data.map((l) => l.productId), () => []);
        expect(seen).not.toContain(plain);
      }

      const unlimited = await newProduct(sellerA, storeA, { trackStock: false });
      const preorder = await newProduct(sellerA, storeA, { trackStock: false, preorderEnabled: true, preorderShipsAt: "2099-01-01" });
      expect(await codeOf(() => api.updateInventory(ctx(), { lines: [{ productId: plain, set: 9 }, { productId: unlimited, set: 1 }] }))).toBe("stock_not_tracked");
      expect(await codeOf(() => api.updateInventory(ctx(), { lines: [{ productId: preorder, set: 1 }] }))).toBe("stock_preorder");
      expect(await codeOf(() => api.updateInventory(ctx(), { lines: [{ productId: withVariant, set: 1 }] }))).toBe("variant_required");
      expect(await codeOf(() => api.updateInventory(ctx(), { lines: [{ productId: plain, adjust: -1 }] }))).toBe("insufficient_stock");
      expect(await stockOf(plain)).toBe(0);

      const { db, sql } = await load();
      const moves = [...(await db.execute(sql`SELECT delta, reason, actor_user_id, store_id FROM stock_movements WHERE product_id IN (${plain}, ${withVariant}) ORDER BY delta`))];
      expect(moves.filter((m) => m.reason === "edit")).toMatchObject([
        { delta: -4, actor_user_id: sellerA, store_id: storeA },
        { delta: 5, actor_user_id: sellerA, store_id: storeA },
      ]);
    });

    it("pages through every line once", async () => {
      const { api } = await load();
      const all = (await api.listInventory(ctx(), { limit: 100 })).data.map((l) => `${l.productId}:${l.variantId}`);
      const paged: string[] = [];
      let cursor: string | null = null;
      do {
        const page: Awaited<ReturnType<typeof api.listInventory>> = await api.listInventory(ctx(), { limit: 2, ...(cursor ? { cursor } : {}) });
        paged.push(...page.data.map((l) => `${l.productId}:${l.variantId}`));
        cursor = page.nextCursor;
      } while (cursor);
      expect(paged).toEqual(all);
      expect(new Set(paged).size).toBe(paged.length);
    });
  });

  describe("prices", () => {
    it("applies exactly the preview, to this store's products only", async () => {
      const { api, db, eq, products, productVariants } = await load();
      const product = await newProduct(sellerA, storeA);
      const variantId = await newVariant(product, 1);
      const foreign = await newProduct(sellerB, storeB);
      const change = { productIds: [product, foreign], direction: "increase" as const, mode: "percent" as const, value: "10" };
      const preview = await api.previewPriceChange(ctx(), change);
      expect(dto.previewPriceChangeOutputSchema.parse(preview)).toEqual(preview);
      expect(preview).toMatchObject({
        matched: 1,
        changed: 1,
        skipped: [{ productId: foreign, reason: "notFound" }],
        sample: [{ before: { price: "100.00", compareAtPrice: "120.00" }, after: { price: "110.00", compareAtPrice: "132.00" }, variantsChanged: 1 }],
      });

      const { previewHash } = preview;
      const applied = await api.applyPriceChange(ctx(), { ...change, previewHash });
      expect(dto.applyPriceChangeOutputSchema.parse(applied.data)).toEqual(applied.data);
      expect(applied.data).toMatchObject({ changed: 1, variantsChanged: 1 });
      const [saved] = await db.select({ price: products.price }).from(products).where(eq(products.id, product));
      expect(saved!.price).toMatchObject({ list: 132, final: 110, discountType: "amount", discountValue: 22 });
      const [variant] = await db.select({ price: productVariants.price }).from(productVariants).where(eq(productVariants.id, variantId));
      expect(variant!.price).toMatchObject({ final: 55 });
      const [untouched] = await db.select({ price: products.price }).from(products).where(eq(products.id, foreign));
      expect(untouched!.price).toMatchObject({ final: 100 });

      // The same preview again: the prices are not what it showed.
      expect(await codeOf(() => api.applyPriceChange(ctx(), { ...change, previewHash }))).toBe("conflict");
      for (const [name, stranger] of strangers()) {
        const outcome = await api.applyPriceChange(stranger, { ...change, productIds: [product] }).catch((e: StoreApiError) => e.code);
        expect([name, outcome === "not_found" || (typeof outcome === "object" && outcome.data.changed === 0)]).toEqual([name, true]);
      }
      expect((await api.previewPriceChange(ctx({ storeId: storeA2 }), { ...change, productIds: undefined, all: true })).sample.map((s) => s.productId)).not.toContain(product);
    });
  });

  describe("store and overview", () => {
    it("answers as the schemas say, for the days asked", async () => {
      const { api } = await load();
      const info = await api.getStoreInfo(ctx());
      expect(dto.storeInfoSchema.parse(info)).toEqual(info);
      expect(info.currency).toBe("SAR");

      const product = await newProduct(sellerB, storeB);
      const b = ctx({ sellerId: sellerB, userId: sellerB, storeId: storeB });
      const order = { currency: "SAR" };
      // 22:30 UTC on 4 April is already the 5th in Cairo.
      await newOrder(storeB, sellerB, product, { createdAt: "2026-04-04T22:30:00Z", order });
      await newOrder(storeB, sellerB, product, { createdAt: "2026-04-05T10:00:00Z", order: { ...order, isTest: true } });
      await newOrder(storeB, sellerB, product, { createdAt: "2026-04-05T11:00:00Z", order: { ...order, status: "payment_processing" } });
      await newOrder(storeB, sellerB, product, { createdAt: "2026-04-04T10:00:00Z", order });
      const overview = await api.getOverview(b, { from: "2026-04-05", to: "2026-04-05" });
      expect(dto.overviewSchema.parse(overview)).toEqual(overview);
      expect(overview).toMatchObject({
        orders: 1,
        sales: "200.00",
        currency: "SAR",
        previous: { orders: 1, sales: "200.00" },
        ordersByStatus: [{ status: "awaiting_payment", orders: 1 }, { status: "new", orders: 1 }],
        bestProducts: [{ productId: product, units: 2, sales: "200.00" }],
      });
      for (const [, stranger] of strangers().filter(([, s]) => s.sellerId === sellerB && s.storeId !== storeB)) {
        expect(await codeOf(() => api.getOverview(stranger, {}))).toBe("not_found");
        expect(await codeOf(() => api.getStoreInfo(stranger))).toBe("not_found");
      }
    });

    it("refuses a blocked seller, a deleted store and writes to an archived one", async () => {
      const { api, db, sql, eq, stores } = await load();
      await db.execute(sql`UPDATE sellers SET status = 'suspended' WHERE id = ${sellerA}`);
      expect(await codeOf(() => api.getStoreInfo(ctx()))).toBe("not_found");
      await db.execute(sql`UPDATE sellers SET status = 'approved' WHERE id = ${sellerA}`);
      await db.update(stores).set({ status: "archived" }).where(eq(stores.id, storeA2));
      expect(await codeOf(() => api.applyPriceChange(ctx({ storeId: storeA2 }), { all: true, direction: "increase", mode: "percent", value: "5" }))).toBe("store_read_only");
      await db.update(stores).set({ deletedAt: new Date().toISOString() }).where(eq(stores.id, storeA2));
      expect(await codeOf(() => api.listOrders(ctx({ storeId: storeA2 }), {}))).toBe("not_found");
    });
  });
});
