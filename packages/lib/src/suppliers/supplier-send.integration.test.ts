import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as s from "@workspace/db/schema";
import { SUPPLIER_CREATING, SUPPLIER_UNKNOWN } from "./supplier-order.lib";
import type { SupplierSendResult } from "./supplier.types";
import { createSupplierWorld, type SupplierWorld } from "./testing/supplier-world";

/** Sending an order to a supplier once (F-99). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("sendOrderToSupplier (integration)", { timeout: 60_000 }, () => {
  let world: SupplierWorld;
  let m: typeof import("./supplier-send.server");
  let actions: typeof import("../store-api/orders/seller-order-actions.server");
  let store = "";
  let lamp: { productId: string; supplierProductId: string };
  let own = "";
  const effects = { after: () => {}, invalidate: async () => {} };

  const send = (orderId: string, storeId = store) => m.sendOrderToSupplier(world.ctx(storeId), orderId, world.deps);
  const lampOrder = (values: Partial<typeof s.orders.$inferInsert> = {}, storeId = store) =>
    world.order(storeId, [{ productId: lamp.productId, quantity: 2, total: 1000 }], values);
  const events = async (orderId: string) => {
    const shipment = await world.shipmentOf(orderId);
    return world.db.select().from(s.shipmentCarrierEvents).where(eq(s.shipmentCarrierEvents.shipmentId, shipment!.id));
  };
  const setShipment = (orderId: string, values: Partial<typeof s.shipments.$inferInsert>) =>
    world.db.insert(s.shipments).values({ orderId, sellerId: world.w.a.sellerId, carrier: "seller", status: "pending", ...values });
  /** An order whose answer was lost, saved at the supplier or not. */
  const unknownOrder = async (saved: boolean) => {
    const orderId = await lampOrder();
    world.fake.state.send = saved ? "timeout_after_saving" : "throw";
    expect(await send(orderId)).toEqual({ ok: false, error: "unknown" });
    world.fake.state.send = "ok";
    return orderId;
  };

  beforeAll(async () => {
    world = await createSupplierWorld(TEST_DATABASE_URL!);
    m = await import("./supplier-send.server");
    actions = await import("../store-api/orders/seller-order-actions.server");
    store = world.w.a.a1;
    await world.connect(store);
    await world.connect(world.w.a.a2);
    lamp = await world.linkedProduct(store);
    own = await world.product(store);
  }, 120_000);

  afterAll(async () => {
    await world?.cleanup();
  });

  beforeEach(() => {
    Object.assign(world.fake.state, { send: "ok", login: "ok", sent: [], calls: [] });
  });

  it("sends", async () => {
    const orderId = await lampOrder({ notes: "Call first" });
    const wallet = () => world.db.select().from(s.walletTransactions).where(eq(s.walletTransactions.sellerId, world.w.a.sellerId));
    const before = await wallet();
    expect(await m.previewSupplierOrder(world.ctx(store), orderId)).toEqual({ provider: "taager", collectPiastres: 105000 });
    expect(await send(orderId)).toEqual({ ok: true, supplierOrderId: `T-${orderId}`, orderNumber: "TG-1001" });
    expect(world.fake.state.sent).toEqual([
      {
        reference: orderId,
        customerName: "Mona Adel",
        phone: "01012345678",
        address: "12 Abbas El Akkad St",
        governorate: "Cairo",
        city: "Nasr City",
        note: "Call first",
        lines: [{ supplierProductId: lamp.supplierProductId, quantity: 2, totalPiastres: 100000 }],
        collectPiastres: 105000,
        currency: "EGP",
      },
    ]);
    expect(await world.shipmentOf(orderId)).toMatchObject({
      carrier: "taager",
      status: "assigned",
      externalId: `T-${orderId}`,
      needsAttention: false,
      createAttempts: 1,
      sellerId: world.w.a.sellerId,
    });
    expect(await events(orderId)).toHaveLength(1);
    expect(await wallet()).toEqual(before);
    expect(await send(orderId)).toEqual({ ok: false, error: "blocked", blocker: { code: "already_sent" } });
    expect(world.fake.state.sent).toHaveLength(1);
  });

  it("sends once when pressed twice", async () => {
    const orderId = await lampOrder();
    world.fake.state.send = "slow";
    const results = await Promise.all([send(orderId), send(orderId)]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toEqual({ ok: false, error: "in_progress" });
    expect(world.fake.state.sent).toHaveLength(1);
  });

  it("can be sent again after a refusal", async () => {
    const orderId = await lampOrder();
    const before = await world.orderRow(orderId);
    world.fake.state.send = "refuse";
    expect(await send(orderId)).toEqual({ ok: false, error: "refused", reason: "The address is not covered" });
    expect(await world.shipmentOf(orderId)).toMatchObject({
      carrier: "seller",
      status: "pending",
      externalState: null,
      needsAttention: true,
      lastError: "The address is not covered",
    });
    expect(await world.orderRow(orderId)).toEqual(before);
    world.fake.state.send = "ok";
    expect(await send(orderId)).toMatchObject({ ok: true });
    expect(await world.shipmentOf(orderId)).toMatchObject({ needsAttention: false, lastError: null, createAttempts: 2 });
  });

  it.each([true, false])("never sends again when the answer is lost (saved there: %s)", async (saved) => {
    const orderId = await unknownOrder(saved);
    expect(await world.shipmentOf(orderId)).toMatchObject({ carrier: "taager", status: "pending", externalId: null, externalState: SUPPLIER_UNKNOWN, needsAttention: true });
    expect((await world.shipmentOf(orderId))!.lastError ?? "").not.toContain("01012345678");
    expect(await send(orderId)).toEqual({ ok: false, error: "blocked", blocker: { code: "unknown" } });
    expect(world.fake.state.sent).toHaveLength(1);
  });

  it("an answer that comes too late never touches a newer send", async () => {
    const orderId = await lampOrder();
    const late: ((answer: SupplierSendResult) => void)[] = [];
    const adapter = { ...world.fake.adapter, sendOrder: () => new Promise<SupplierSendResult>((resolve) => late.push(resolve)) };
    const slowSend = () => m.sendOrderToSupplier(world.ctx(store), orderId, { adapter });
    const first = slowSend();
    await expect.poll(() => late.length, { timeout: 10_000, interval: 20 }).toBe(1);
    await world.db.update(s.shipments).set({ updatedAt: new Date(Date.now() - 180_000).toISOString() }).where(eq(s.shipments.orderId, orderId));
    expect(await m.answerUnknownSend(world.ctx(store), orderId, { found: false }, world.deps)).toEqual({ ok: true });
    const second = slowSend();
    await expect.poll(() => late.length, { timeout: 10_000, interval: 20 }).toBe(2);

    late[0]!({ result: "refused", reason: "Too late" });
    await first;
    expect(await world.shipmentOf(orderId)).toMatchObject({ carrier: "taager", externalState: SUPPLIER_CREATING });
    late[1]!({ result: "sent", supplierOrderId: `T2-${orderId}`, orderNumber: null });
    expect(await second).toMatchObject({ ok: true });
    expect(await world.shipmentOf(orderId)).toMatchObject({ externalId: `T2-${orderId}`, status: "assigned" });
  });

  it("waits for a customer who hasn't confirmed their order link", async () => {
    const waiting = await lampOrder({ status: "pending", metadata: { manualOrder: { awaitingCustomer: true } } });
    expect(await send(waiting)).toEqual({ ok: false, error: "blocked", blocker: { code: "not_sendable" } });
    const confirmed = await lampOrder({ metadata: { manualOrder: { awaitingCustomer: false } } });
    expect(await send(confirmed)).toMatchObject({ ok: true });
  });

  it("a send that stopped in the middle becomes unknown", async () => {
    const orderId = await lampOrder();
    await setShipment(orderId, { carrier: "taager", externalState: SUPPLIER_CREATING, updatedAt: new Date(Date.now() - 180_000).toISOString() });
    expect(await send(orderId)).toEqual({ ok: false, error: "unknown" });
    expect(await world.shipmentOf(orderId)).toMatchObject({ externalState: SUPPLIER_UNKNOWN, needsAttention: true });
    expect(world.fake.state.sent).toEqual([]);
  });

  it("sends the order as it is now", async () => {
    const edited = await lampOrder();
    await m.previewSupplierOrder(world.ctx(store), edited);
    await world.db.update(s.orderItems).set({ total: "1100.00" }).where(eq(s.orderItems.orderId, edited));
    await world.db.update(s.orders).set({ subtotal: "1100.00", totalAmount: "1150.00" }).where(eq(s.orders.id, edited));
    expect(await send(edited)).toMatchObject({ ok: true });
    expect(world.fake.state.sent[0]).toMatchObject({ collectPiastres: 115000, lines: [{ totalPiastres: 110000 }] });

    const cancelled = await lampOrder({ status: "cancelled" });
    expect(await send(cancelled)).toEqual({ ok: false, error: "blocked", blocker: { code: "not_sendable" } });
  });

  it("a cancel during a send is refused", async () => {
    const orderId = await lampOrder();
    world.fake.state.send = "slow";
    const sending = send(orderId);
    await expect.poll(() => world.fake.state.sent.length, { timeout: 10_000, interval: 20 }).toBe(1);
    await expect(actions.runSellerOrderAction(world.w.a.sellerId, orderId, "cancel", undefined, effects)).rejects.toMatchObject({ key: "atSupplier" });
    expect(await sending).toMatchObject({ ok: true });
    expect((await world.orderRow(orderId)).status).toBe("confirmed");
  });

  it("counts free delivery, gift wrap and tax as the customer pays them", async () => {
    const free = await lampOrder({
      totalAmount: "1000.00",
      discountAmount: "50.00",
      discounts: [{ type: "threshold_free_shipping", label: "Free delivery", amount: "50.00" }],
    });
    expect(await send(free)).toMatchObject({ ok: true });
    const extras = await lampOrder({ tax: "14.00", giftWrapCost: "20.00", totalAmount: "1084.00" });
    expect(await send(extras)).toMatchObject({ ok: true });
    expect(world.fake.state.sent.map((request) => request.collectPiastres)).toEqual([100000, 108400]);
    const typed = await lampOrder({ totalAmount: "900.00" });
    expect(await send(typed)).toEqual({ ok: false, error: "blocked", blocker: { code: "total_mismatch" } });
  });

  it("doesn't send what the seller has to handle", async () => {
    const mixed = await world.order(store, [{ productId: lamp.productId }, { productId: own }]);
    expect(await send(mixed)).toEqual({ ok: false, error: "blocked", blocker: { code: "mixed" } });
    const bundle = await world.order(store, [{ productId: own, bundleItems: [{ productId: lamp.productId, variantId: null, quantity: 1 }] }]);
    expect(await send(bundle)).toEqual({ ok: false, error: "blocked", blocker: { code: "mixed" } });
    const paid = await lampOrder({ paymentStatus: "paid" });
    expect(await send(paid)).toEqual({ ok: false, error: "blocked", blocker: { code: "already_paid" } });
    const plain = await world.order(store, [{ productId: own }]);
    expect(await send(plain)).toEqual({ ok: false, error: "blocked", blocker: { code: "not_sendable" } });
    expect(world.fake.state.sent).toEqual([]);
  });

  it("takes over a delivery nobody started, never a rider's", async () => {
    const waiting = await lampOrder();
    await setShipment(waiting, {});
    expect(await send(waiting)).toMatchObject({ ok: true });
    const withRider = await lampOrder();
    await setShipment(withRider, { riderId: world.buyer });
    expect(await send(withRider)).toEqual({ ok: false, error: "blocked", blocker: { code: "already_sent" } });
  });

  it("the seller finds the lost order at the supplier", async () => {
    const orderId = await unknownOrder(true);
    const answer = (supplierOrderId: string, id = orderId) => m.answerUnknownSend(world.ctx(store), id, { found: true, supplierOrderId }, world.deps);
    expect(await answer("T-nothing")).toEqual({ ok: false, error: "no_such_order" });

    const other = await lampOrder();
    await send(other);
    expect(await answer(`T-${other}`)).toEqual({ ok: false, error: "number_in_use" });
    expect(await answer("T-1", other)).toEqual({ ok: false, error: "not_unknown" });

    expect(await answer(` T-${orderId} `)).toEqual({ ok: true });
    expect(await world.shipmentOf(orderId)).toMatchObject({ status: "assigned", externalId: `T-${orderId}`, needsAttention: false });
  });

  it("the seller doesn't find it, and sends it again", async () => {
    const orderId = await unknownOrder(false);
    const missing = (id: string) => m.answerUnknownSend(world.ctx(store), id, { found: false }, world.deps);
    expect(await missing(orderId)).toEqual({ ok: true });
    expect(await world.shipmentOf(orderId)).toMatchObject({ carrier: "seller", externalState: null, needsAttention: false });
    expect(await send(orderId)).toMatchObject({ ok: true });
    expect(await missing(orderId)).toEqual({ ok: false, error: "not_unknown" });
    expect(await missing(await lampOrder())).toEqual({ ok: false, error: "not_unknown" });
  });

  it("the seller handles it by hand", async () => {
    const { loadSupplierStandings } = await import("./supplier-state.server");
    const orderId = await lampOrder({ metadata: { kept: true } });
    expect(await m.handleSupplierOrderMyself(world.ctx(store), orderId)).toEqual({ ok: true });
    expect((await world.orderRow(orderId)).metadata).toMatchObject({ kept: true });
    expect((await loadSupplierStandings(world.db, [orderId])).size).toBe(0);
    expect(await send(orderId)).toEqual({ ok: false, error: "blocked", blocker: { code: "self_handled" } });

    const sent = await lampOrder();
    await send(sent);
    for (const id of [sent, await unknownOrder(true)]) {
      expect(await m.handleSupplierOrderMyself(world.ctx(store), id)).toEqual({ ok: false, error: "already_sent" });
    }
  });

  it("is closed to other sellers and stores", async () => {
    const orderId = await lampOrder();
    const lost = await unknownOrder(true);
    world.fake.state.calls = [];
    for (const ctx of [world.ctx(world.w.b.b1), world.ctx(world.w.a.a2), { ...world.ctx(world.w.b.b1), storeId: store }]) {
      const notFound = { ok: false, error: "not_found" };
      expect(await m.sendOrderToSupplier(ctx, orderId, world.deps)).toEqual(notFound);
      expect(await m.previewSupplierOrder(ctx, orderId)).toBeNull();
      expect(await m.answerUnknownSend(ctx, lost, { found: false }, world.deps)).toEqual(notFound);
      expect(await m.handleSupplierOrderMyself(ctx, orderId)).toEqual(notFound);
    }
    expect(world.fake.state.calls).toEqual([]);
    expect(await world.shipmentOf(orderId)).toBeUndefined();
  });

  it("asks nothing while suppliers are switched off, or the sign-in stopped working", async () => {
    const orderId = await lampOrder();
    await world.setSwitch(false);
    try {
      expect(await send(orderId)).toEqual({ ok: false, error: "not_available" });
    } finally {
      await world.setSwitch(true);
    }
    const mine = and(eq(s.storeIntegrations.storeId, store), eq(s.storeIntegrations.provider, "taager"));
    await world.db.update(s.storeIntegrations).set({ status: "error" }).where(mine);
    expect(await send(orderId)).toEqual({ ok: false, error: "not_connected" });
    await world.db.update(s.storeIntegrations).set({ status: "connected", lastError: sql`null` }).where(mine);
    expect(world.fake.state.calls).toEqual([]);
    expect(await world.shipmentOf(orderId)).toBeUndefined();
  });
});
