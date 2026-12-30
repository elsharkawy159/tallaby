import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as s from "@workspace/db/schema";
import { SUPPLIER_CREATING, SUPPLIER_UNKNOWN } from "./supplier-order.lib";
import type { SupplierOrderState } from "./supplier.types";
import { fakeProduct } from "./testing/fake-supplier";
import { createSupplierWorld, type SupplierWorld } from "./testing/supplier-world";

/** Following orders and products at a supplier (F-99). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("supplier sync (integration)", { timeout: 60_000 }, () => {
  let world: SupplierWorld;
  let sync: typeof import("./supplier-sync.server");
  let store = "";
  let lamp: { productId: string; supplierProductId: string };

  const STATES = {
    received: { code: 1, text: "Received", status: "assigned", reason: null },
    onTheWay: { code: 2, text: "On the way", status: "out_for_delivery", reason: null },
    delivered: { code: 3, text: "Delivered", status: "delivered", reason: null },
    cancelled: { code: 4, text: "Cancelled", status: "cancelled", reason: "Out of stock" },
    unknown: { code: 0, text: "حالة جديدة", status: null, reason: null },
  } satisfies Record<string, SupplierOrderState>;

  /** An order the supplier has. */
  async function sentOrder(state: SupplierOrderState | null, values: Partial<typeof s.shipments.$inferInsert> = {}, storeId = store) {
    const orderId = await world.order(storeId, [{ productId: lamp.productId, quantity: 2, total: 1000 }]);
    const externalId = `T-${randomUUID()}`;
    if (state) world.fake.state.orders.set(externalId, state);
    await world.db.insert(s.shipments).values({
      orderId,
      sellerId: world.ctx(storeId).sellerId,
      carrier: "taager",
      status: "assigned",
      externalId,
      externalState: "sent",
      ...values,
    });
    return { orderId, externalId };
  }
  const run = (options: Parameters<typeof sync.syncSupplierOrders>[0] = {}) => sync.syncSupplierOrders({ ...world.deps, staleMinutes: 0, ...options });
  const step = async (externalId: string, state: SupplierOrderState) => {
    world.fake.state.orders.set(externalId, state);
    await run();
  };
  const events = async (orderId: string) => {
    const shipment = await world.shipmentOf(orderId);
    return world.db
      .select({ code: s.shipmentCarrierEvents.stateCode, text: s.shipmentCarrierEvents.stateText })
      .from(s.shipmentCarrierEvents)
      .where(eq(s.shipmentCarrierEvents.shipmentId, shipment!.id))
      .orderBy(asc(s.shipmentCarrierEvents.occurredAt));
  };
  const stockOf = async (productId: string) => Number((await world.db.select({ quantity: s.products.quantity }).from(s.products).where(eq(s.products.id, productId)))[0]!.quantity);
  const setStock = (productId: string, quantity: number) => world.db.update(s.products).set({ quantity: String(quantity) }).where(eq(s.products.id, productId));

  beforeAll(async () => {
    world = await createSupplierWorld(TEST_DATABASE_URL!);
    sync = await import("./supplier-sync.server");
    store = world.w.a.a1;
    await world.connect(store);
    await world.connect(world.w.a.a2);
    lamp = await world.linkedProduct(store);
  }, 120_000);

  afterAll(async () => {
    await world?.cleanup();
  });

  beforeEach(async () => {
    Object.assign(world.fake.state, { login: "ok", calls: [] });
    // Each test follows only its own orders.
    await world.db.update(s.shipments).set({ status: "delivered" }).where(eq(s.shipments.sellerId, world.w.a.sellerId));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("orders", () => {
    it("follows an order to the door, one event per state", async () => {
      const { orderId, externalId } = await sentOrder(STATES.received);
      await run();
      expect(await world.shipmentOf(orderId)).toMatchObject({ status: "assigned", externalState: "Received", externalStateCode: 1 });
      await run();
      expect(await events(orderId)).toHaveLength(1);

      await step(externalId, STATES.onTheWay);
      expect((await world.orderRow(orderId)).status).toBe("out_for_delivery");
      await step(externalId, STATES.delivered);
      expect((await world.orderRow(orderId)).status).toBe("delivered");
      expect(await world.shipmentOf(orderId)).toMatchObject({ status: "delivered", needsAttention: false });
      const lines = await world.db.select({ status: s.orderItems.status }).from(s.orderItems).where(eq(s.orderItems.orderId, orderId));
      expect(lines).toEqual([{ status: "delivered" }]);
      expect((await events(orderId)).map((event) => event.code)).toEqual([1, 2, 3]);

      // Finished: never asked about again.
      world.fake.state.calls = [];
      await step(externalId, STATES.received);
      expect(world.fake.state.calls).toEqual([]);
    });

    it("passes through the steps the supplier skipped", async () => {
      const { orderId } = await sentOrder(STATES.delivered);
      const shipment = (await world.shipmentOf(orderId))!;
      const result = await sync.applySupplierState({ ...shipment, sellerId: shipment.sellerId!, carrier: "taager" }, STATES.delivered);
      expect(result).toEqual({ status: "delivered", moved: ["out_for_delivery", "delivered"] });
      expect((await world.orderRow(orderId)).shippedAt).not.toBeNull();
    });

    it("never goes back", async () => {
      const { orderId } = await sentOrder(STATES.received, { status: "delivered" });
      const shipment = (await world.shipmentOf(orderId))!;
      const result = await sync.applySupplierState({ ...shipment, sellerId: shipment.sellerId!, carrier: "taager" }, STATES.received);
      expect(result).toEqual({ status: "delivered", moved: [] });
      expect((await world.shipmentOf(orderId))!.status).toBe("delivered");
    });

    it("keeps a state it doesn't know as text and reports it once", async () => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      const { orderId } = await sentOrder(STATES.unknown);
      await run();
      await run();
      expect(await world.shipmentOf(orderId)).toMatchObject({ status: "assigned", externalState: "حالة جديدة", externalStateCode: 0 });
      expect((await world.orderRow(orderId)).status).toBe("confirmed");
      const reports = log.mock.calls.filter(([message]) => String(message).includes("unknown supplier state"));
      expect(reports).toEqual([[expect.any(String), { provider: "taager", state: "حالة جديدة" }]]);
    });

    it("cancels the order and puts the stock back once", async () => {
      await setStock(lamp.productId, 98);
      const { orderId } = await sentOrder(STATES.cancelled);
      await run();
      await run();
      expect((await world.orderRow(orderId)).status).toBe("cancelled");
      expect(await world.shipmentOf(orderId)).toMatchObject({ status: "cancelled", externalState: "Cancelled" });
      expect(await stockOf(lamp.productId)).toBe(100);
    });

    it("leaves a parcel already on its way to the seller when the supplier cancels", async () => {
      await setStock(lamp.productId, 98);
      const { orderId } = await sentOrder(STATES.cancelled, { status: "out_for_delivery" });
      await run();
      expect((await world.orderRow(orderId)).status).toBe("confirmed");
      expect(await world.shipmentOf(orderId)).toMatchObject({ status: "out_for_delivery", needsAttention: true, lastError: "Out of stock" });
      expect(await stockOf(lamp.productId)).toBe(98);
    });

    it("goes on after a failed attempt", async () => {
      const again = await sentOrder(STATES.onTheWay, { status: "failed" });
      const delivered = await sentOrder(STATES.delivered, { status: "failed" });
      await run();
      expect((await world.shipmentOf(again.orderId))!.status).toBe("out_for_delivery");
      expect((await world.shipmentOf(delivered.orderId))!.status).toBe("delivered");
      expect((await world.orderRow(delivered.orderId)).status).toBe("delivered");
    });

    it("cancels an order the supplier gave up on after a failed attempt", async () => {
      await setStock(lamp.productId, 98);
      const { orderId } = await sentOrder(STATES.cancelled, { status: "failed" });
      await run();
      expect((await world.orderRow(orderId)).status).toBe("cancelled");
      expect(await stockOf(lamp.productId)).toBe(100);
    });

    it("a store that can't be asked doesn't hold up the others", async () => {
      const setDeleted = (deletedAt: string | null) => world.db.update(s.stores).set({ deletedAt }).where(eq(s.stores.id, store));
      const setSecret = (credentialsEncrypted: string) =>
        world.db.update(s.storeIntegrations).set({ credentialsEncrypted }).where(and(eq(s.storeIntegrations.storeId, store), eq(s.storeIntegrations.provider, "taager")));
      const [{ secret }] = (await world.db
        .select({ secret: s.storeIntegrations.credentialsEncrypted })
        .from(s.storeIntegrations)
        .where(and(eq(s.storeIntegrations.storeId, store), eq(s.storeIntegrations.provider, "taager")))) as [{ secret: string }];
      const stuck = await sentOrder(STATES.onTheWay);
      const live = await sentOrder(STATES.onTheWay, { lastSyncedAt: new Date(Date.now() - 3_600_000).toISOString() }, world.w.a.a2);
      const other = await world.linkedProduct(world.w.a.a2, { lastSyncedAt: new Date(Date.now() - 3_600_000).toISOString() });
      world.fake.state.products.set(other.supplierProductId, fakeProduct(other.supplierProductId, { available: false }));
      await world.db.update(s.supplierProducts).set({ lastSyncedAt: null }).where(eq(s.supplierProducts.storeId, store));
      try {
        await setDeleted(new Date().toISOString());
        await run({ limit: 1 });
        await sync.syncSupplierProducts({ ...world.deps, staleMinutes: 0, limit: 1 });
        expect((await world.orderRow(live.orderId)).status).toBe("out_for_delivery");
        expect(await stockOf(other.productId)).toBe(0);
        await setDeleted(null);
        // A secret that can't be read: looked at once, then behind the others.
        await setSecret("broken");
        await run({ limit: 1 });
        expect((await world.shipmentOf(stuck.orderId))!.lastSyncedAt).not.toBeNull();
      } finally {
        await setDeleted(null);
        await setSecret(secret);
      }
    });

    it("asks the seller to look when the supplier has no such order", async () => {
      const { orderId } = await sentOrder(null);
      await run();
      expect(await world.shipmentOf(orderId)).toMatchObject({ status: "assigned", needsAttention: true, lastError: "supplier_order_missing" });
    });

    it("a send that stopped in the middle becomes unknown and isn't sent", async () => {
      const at = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();
      const claim = { status: "pending" as const, externalId: null, externalState: SUPPLIER_CREATING };
      const old = await sentOrder(null, { ...claim, updatedAt: at(180) });
      const fresh = await sentOrder(null, { ...claim, updatedAt: at(5) });
      await run();
      expect(await world.shipmentOf(old.orderId)).toMatchObject({ externalState: SUPPLIER_UNKNOWN, needsAttention: true });
      expect(await world.shipmentOf(fresh.orderId)).toMatchObject({ externalState: SUPPLIER_CREATING });
      expect(world.fake.state.calls).toEqual([]);
    });

    it("a refused sign-in stops that store only", async () => {
      const bad = [await sentOrder(STATES.onTheWay), await sentOrder(STATES.onTheWay)];
      const good = await sentOrder(STATES.onTheWay, {}, world.w.a.a2);
      const refused = new Set(bad.map((order) => order.externalId));
      const asked: string[] = [];
      const adapter = {
        ...world.fake.adapter,
        getOrder: async (secret: never, id: string) => {
          asked.push(id);
          return refused.has(id) ? { ok: false as const, error: "invalid_login" as const } : world.fake.adapter.getOrder(secret, id);
        },
      };
      expect(await run({ adapter: adapter as never })).toMatchObject({ moved: 1, failed: 1 });
      expect(asked.filter((id) => refused.has(id))).toHaveLength(1);
      expect((await world.orderRow(good.orderId)).status).toBe("out_for_delivery");
      expect((await world.orderRow(bad[0]!.orderId)).status).toBe("confirmed");
    });

    it("asks nothing for a store whose sign-in stopped working, or while suppliers are off", async () => {
      await sentOrder(STATES.onTheWay);
      const mine = and(eq(s.storeIntegrations.storeId, store), eq(s.storeIntegrations.provider, "taager"));
      await world.db.update(s.storeIntegrations).set({ status: "error" }).where(mine);
      await run();
      await world.db.update(s.storeIntegrations).set({ status: "connected" }).where(mine);
      await world.setSwitch(false);
      await run();
      await world.setSwitch(true);
      expect(world.fake.state.calls).toEqual([]);
    });

    it("stops at its deadline", async () => {
      await sentOrder(STATES.onTheWay);
      expect(await run({ deadlineMs: 0 })).toEqual({ checked: 0, moved: 0, failed: 0 });
    });
  });

  describe("products", () => {
    const offer = (id: string, values: Parameters<typeof fakeProduct>[1] = {}) => world.fake.state.products.set(id, fakeProduct(id, values));
    const follow = () => sync.syncSupplierProducts({ ...world.deps, staleMinutes: 0 });
    const linkOf = async (supplierProductId: string) =>
      (await world.db.select().from(s.supplierProducts).where(eq(s.supplierProducts.supplierProductId, supplierProductId)))[0]!;
    /** What `follow` leaves in stock when it finds `quantity` there. */
    const after = async (product: typeof lamp, quantity: number) => {
      await setStock(product.productId, quantity);
      await follow();
      return stockOf(product.productId);
    };

    it("sold out empties the stock, and it fills up again", async () => {
      const product = await world.linkedProduct(store);
      offer(product.supplierProductId, { available: false });
      expect(await after(product, 80)).toBe(0);
      expect((await linkOf(product.supplierProductId)).available).toBe(false);
      offer(product.supplierProductId);
      expect(await after(product, 0)).toBe(100);
      expect(await after(product, 49)).toBe(100);
      expect(await after(product, 60)).toBe(60);
    });

    it("an option changes only its own stock", async () => {
      const productId = await world.product(store, { quantity: "150" });
      const variants = await world.db
        .insert(s.productVariants)
        .values(["Red", "Blue"].map((title) => ({ productId, title, option1: title, stock: 75, price: { base: 450, list: 450, final: 450 } })))
        .returning({ id: s.productVariants.id });
      const [red, blue] = await Promise.all(variants.map((variant) => world.linkProduct(store, productId, { variantId: variant.id })));
      offer(red!, { available: false });
      offer(blue!);
      await follow();
      const rows = await world.db.select({ title: s.productVariants.title, stock: s.productVariants.stock }).from(s.productVariants).where(eq(s.productVariants.productId, productId)).orderBy(asc(s.productVariants.title));
      expect(rows).toEqual([{ title: "Blue", stock: 75 }, { title: "Red", stock: 0 }]);
    });

    it("a new supplier price changes the cost, never the seller's price, and is told once", async () => {
      const productId = await world.product(store, { price: { base: 480, list: 480, final: 480, discountType: null, discountValue: null } });
      const id = await world.linkProduct(store, productId);
      offer(id, { minPricePiastres: 50000, builtInProfitPiastres: 9000 });
      await follow();
      await follow();
      expect(await linkOf(id)).toMatchObject({ minPrice: "500.00", cost: "410.00" });
      const costs = await world.db.select().from(s.productCosts).where(eq(s.productCosts.productId, productId));
      expect(costs).toMatchObject([{ cost: "410.00", currency: "EGP" }]);
      const [row] = await world.db.select({ price: s.products.price }).from(s.products).where(eq(s.products.id, productId));
      expect(row!.price).toMatchObject({ final: 480 });
      const bells = (await world.bells(world.w.a.sellerId, "supplier_price_low")).filter((bell) => (bell.data as { productId: string }).productId === productId);
      expect(bells).toMatchObject([{ storeId: store, data: { productId, storeId: store, amount: "500.00", currency: "EGP" } }]);
    });

    it("leaves a cost the seller typed until the supplier's own price changes", async () => {
      const product = await world.linkedProduct(store);
      offer(product.supplierProductId);
      await world.db.insert(s.productCosts).values({ productId: product.productId, effectiveFrom: "2026-01-01", cost: "300.00", currency: "EGP" });
      await follow();
      const costs = await world.db.select().from(s.productCosts).where(eq(s.productCosts.productId, product.productId));
      expect(costs).toMatchObject([{ cost: "300.00" }]);
    });

    it("a product the supplier dropped is sold out; a failed call changes nothing", async () => {
      const product = await world.linkedProduct(store);
      world.fake.state.login = "unavailable";
      expect(await after(product, 80)).toBe(80);
      expect((await linkOf(product.supplierProductId)).available).toBe(true);
      world.fake.state.login = "ok";
      expect(await after(product, 80)).toBe(0);
      expect((await linkOf(product.supplierProductId)).available).toBe(false);
    });

    it("skips unlinked and trashed products", async () => {
      const unlinked = await world.linkedProduct(store, { unlinkedAt: new Date().toISOString() });
      const trashed = await world.linkedProduct(store);
      await world.db.update(s.products).set({ deletedAt: new Date().toISOString() }).where(eq(s.products.id, trashed.productId));
      await follow();
      expect([await stockOf(unlinked.productId), await stockOf(trashed.productId)]).toEqual([100, 100]);
    });
  });
});
