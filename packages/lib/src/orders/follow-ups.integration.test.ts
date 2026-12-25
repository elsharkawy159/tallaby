import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setOutboxSwitchForTests as setSwitch } from "@workspace/db/outbox";
import * as DB_SCHEMA from "@workspace/db/schema";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import type { StorefrontCheckoutPayments } from "../payments/store-methods";
import type { IsolationWorld } from "../stores/isolation.fixtures";

/**
 * An order's follow-up work (0219, docs/plans/redis-bullmq.md §8.1): saved with
 * the order or the payment while the `job_outbox` switch is on, and sent the
 * old way while it is off. Skipped when TEST_DATABASE_URL is unset. Creates and
 * deletes its own rows.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("order follow-up work (integration)", { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4 });
  const db = drizzle(client, { schema: DB_SCHEMA });
  const s = DB_SCHEMA;
  const buyer = randomUUID();
  const post = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response("{}", { status: 200 }));
  let w: IsolationWorld;
  let lib: {
    placeOrderFromCart: typeof import("./place-order").placeOrderFromCart;
    claimGatewayPayment: typeof import("../payments/store-gateways.server").claimGatewayPayment;
    fulfillDigitalOrderItems: typeof import("../digital").fulfillDigitalOrderItems;
  };
  let physicalId = "";
  let digitalId = "";
  let addressId = "";

  const payments: StorefrontCheckoutPayments = {
    methods: ["cash_on_delivery", "vodafone_cash"],
    gateway: null,
    currency: "EGP",
    codMaxOrder: null,
    codNote: null,
    transfers: { vodafone_cash: { method: "vodafone_cash", holderName: "Seller", phone: "01012345678" } },
    deposit: null,
  };

  const jobsOf = async (orderId: string) =>
    (await db.select().from(s.jobOutbox).where(eq(s.jobOutbox.refId, orderId))).sort((a, b) => a.dedupeKey.localeCompare(b.dedupeKey));
  const kindsOf = async (orderId: string) => (await jobsOf(orderId)).map((row) => row.kind);
  const emailPosts = () => post.mock.calls.map(([url]) => String(url)).filter((url) => url.includes("/api/emails/"));

  async function place(productId: string, paymentMethod: string, quantity = 1) {
    const [cart] = await db
      .insert(s.carts)
      .values({ userId: buyer, currency: "EGP", storeId: w.a.a1, storeSellerId: w.a.sellerId })
      .returning({ id: s.carts.id });
    await db.insert(s.cartItems).values({ cartId: cart!.id, productId, sellerId: w.a.sellerId, price: "100.00", quantity });
    return lib.placeOrderFromCart({
      userId: buyer,
      cartId: cart!.id,
      shippingAddressId: addressId,
      paymentMethod,
      orderSource: "storefront",
      storefrontPayments: payments,
    });
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    lib = {
      placeOrderFromCart: (await import("./place-order")).placeOrderFromCart,
      claimGatewayPayment: (await import("../payments/store-gateways.server")).claimGatewayPayment,
      fulfillDigitalOrderItems: (await import("../digital")).fulfillDigitalOrderItems,
    };
    const { createIsolationWorld } = await import("../stores/isolation.fixtures");
    w = await createIsolationWorld(db);

    const [category] = await db.select({ id: s.categories.id }).from(s.categories).limit(1);
    const base = { sellerId: w.a.sellerId, storeId: w.a.a1, categoryId: category!.id, status: "active" as const };
    const [physical] = await db
      .insert(s.products)
      .values({ ...base, quantity: "3", sku: `fup-${buyer.slice(0, 8)}` })
      .returning({ id: s.products.id });
    const [digital] = await db
      .insert(s.products)
      .values({ ...base, productType: "digital", trackStock: false, quantity: "0", sku: `fud-${buyer.slice(0, 8)}` })
      .returning({ id: s.products.id });
    physicalId = physical!.id;
    digitalId = digital!.id;
    await db.insert(s.digitalProducts).values({ productId: digitalId, sellerId: w.a.sellerId, deliveryMethod: "automatic", price: "100.00" });

    await createAuthUsers(buyer);
    await db.insert(s.users).values({ id: buyer, isGuest: false, role: "customer" });
    const [address] = await db
      .insert(s.userAddresses)
      .values({ userId: buyer, fullName: "Follow Up", phone: "01012345678", addressLine1: "1 Test St", city: "Nasr City", state: "Cairo", postalCode: "11765" })
      .returning({ id: s.userAddresses.id });
    addressId = address!.id;
  }, 120_000);

  beforeEach(() => {
    post.mockClear();
    vi.stubGlobal("fetch", post);
    vi.stubEnv("BACKEND_API_URL", "http://backend.test");
    vi.stubEnv("INTERNAL_API_SECRET", "test-secret");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    setSwitch(null);
  });

  afterAll(async () => {
    const orderIds = (await db.select({ id: s.orders.id }).from(s.orders).where(eq(s.orders.userId, buyer))).map((r) => r.id);
    if (orderIds.length) {
      await db.delete(s.jobOutbox).where(inArray(s.jobOutbox.refId, orderIds));
      await db.delete(s.digitalOrders).where(inArray(s.digitalOrders.orderId, orderIds));
      await db.delete(s.sellerNotifications).where(inArray(sql`${s.sellerNotifications.data} ->> 'orderId'`, orderIds));
      await db.delete(s.payments).where(inArray(s.payments.orderId, orderIds));
      await db.delete(s.orderItems).where(inArray(s.orderItems.orderId, orderIds));
      await db.delete(s.orders).where(inArray(s.orders.id, orderIds));
    }
    await db.delete(s.carts).where(eq(s.carts.userId, buyer));
    const ids = [physicalId, digitalId].filter(Boolean);
    if (ids.length) await db.delete(s.products).where(inArray(s.products.id, ids));
    await db.delete(s.userAddresses).where(eq(s.userAddresses.userId, buyer));
    await db.delete(s.users).where(eq(s.users.id, buyer));
    await w?.cleanup();
    await client.end();
  });

  it("switch off: sends from the request as before, and writes no row", async () => {
    setSwitch(false);
    const result = await place(physicalId, "cash_on_delivery");
    if (!result.success) throw new Error(result.error);
    expect(emailPosts()).toEqual(["http://backend.test/api/emails/order-confirmation", "http://backend.test/api/emails/order-event"]);
    // Every call can end by itself, so a hung backend can't hang checkout.
    for (const [, init] of post.mock.calls) expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(await jobsOf(result.data.order.id)).toEqual([]);
  });

  it("switch on: saves the work with the order and calls nobody", async () => {
    setSwitch(true);
    const result = await place(physicalId, "cash_on_delivery");
    if (!result.success) throw new Error(result.error);
    expect(emailPosts()).toEqual([]);
    const rows = await jobsOf(result.data.order.id);
    expect(rows.map((row) => row.kind)).toEqual(["order-confirmation-email", "order-whatsapp", "seller-order-email"]);
    for (const row of rows) expect(row).toMatchObject({ status: "pending", storeId: w.a.a1 });
    // Ids and options only: nothing about the shopper.
    expect(JSON.stringify(rows)).not.toMatch(/Follow Up|01012345678|Test St/);
  });

  it("an order that fails leaves no work behind", async () => {
    setSwitch(true);
    const count = async () => (await db.select({ id: s.orders.id }).from(s.orders).where(eq(s.orders.userId, buyer))).length;
    const mine = async () => (await db.select({ id: s.jobOutbox.id }).from(s.jobOutbox).where(eq(s.jobOutbox.storeId, w.a.a1))).length;
    const before = [await count(), await mine()];
    expect((await place(physicalId, "cash_on_delivery", 50)).success).toBe(false);
    expect([await count(), await mine()]).toEqual(before);
  });

  it("a paid digital order keeps its delivery through a crash after the payment", async () => {
    setSwitch(true);
    const placed = await place(digitalId, "vodafone_cash");
    if (!placed.success) throw new Error(placed.error);
    const orderId = placed.data.order.id;
    await db.delete(s.jobOutbox).where(eq(s.jobOutbox.refId, orderId));
    await db.update(s.orders).set({ status: "payment_processing", paymentStatus: "pending" }).where(eq(s.orders.id, orderId));

    const pay = async () => {
      const [order] = await db.select().from(s.orders).where(eq(s.orders.id, orderId));
      return (db as unknown as typeof import("@workspace/db").db).transaction((tx) =>
        lib.claimGatewayPayment(tx, {
          order: order! as never,
          purpose: "order",
          event: {
            transactionId: `t-${orderId}`,
            reference: orderId,
            status: "SUCCESS",
            amountPiastres: Math.round(Number(order!.totalAmount) * 100),
            currency: "EGP",
          },
          transactionId: `test:${orderId}`,
          paymentData: {},
        }),
      );
    };
    expect(await pay()).toBe("paid");
    // The process dies here. The gateway asks again and hears "duplicate", as before…
    expect(await pay()).toBe("duplicate");
    // …but the work is waiting, once.
    expect(await kindsOf(orderId)).toEqual(["digital-delivery", "order-whatsapp", "seller-order-email"]);

    // The runner does it, twice for good measure: one link, one email about it.
    expect((await lib.fulfillDigitalOrderItems(orderId)).success).toBe(true);
    expect((await lib.fulfillDigitalOrderItems(orderId)).success).toBe(true);
    const links = await db.select({ id: s.digitalOrders.id }).from(s.digitalOrders).where(eq(s.digitalOrders.orderId, orderId));
    expect(links).toHaveLength(1);
    const mail = (await jobsOf(orderId)).filter((row) => row.kind === "digital-delivery-email");
    expect(mail).toHaveLength(1);
    expect(mail[0]!.payload).toEqual({ digitalOrderIds: [links[0]!.id] });
    expect(emailPosts()).toEqual([]);
  });
});
