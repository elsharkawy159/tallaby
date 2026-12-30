import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as s from "@workspace/db/schema";
import { SELF_HANDLED_KEY, SUPPLIER_CREATING } from "./supplier-order.lib";
import { createSupplierWorld, type SupplierWorld, type WorldLine } from "./testing/supplier-world";

/** Supplier orders stay away from the store's couriers (F-99). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("supplier order guards (integration)", { timeout: 60_000 }, () => {
  let world: SupplierWorld;
  let store = "";
  let linked = "";
  let own = "";
  let m: Awaited<ReturnType<typeof load>>;
  const bostaCalls: string[] = [];
  const bostaFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith("/pickup-locations")) {
      return Response.json({ success: true, data: { list: [{ _id: "loc-1", locationName: "Warehouse", isDefault: true }] } });
    }
    bostaCalls.push(url);
    return Response.json({ success: true, data: { _id: `b-${bostaCalls.length}-${Date.now()}`, trackingNumber: `TN${bostaCalls.length}`, state: { code: 10, value: "Created" } } });
  }) as unknown as typeof fetch;
  const effects = { after: () => {}, invalidate: async () => {} };

  const load = async () => ({
    ...(await import("./supplier-state.server")),
    ...(await import("../shipping/bosta-ship.server")),
    ...(await import("../shipping/wassalha-export.server")),
    ...(await import("../store-api/orders/seller-order-actions.server")),
    ...(await import("../orders/order-edit.server")),
    ...(await import("../orders/customer-order-actions.server")),
    ...(await import("../integrations/bosta.server")),
    ...(await import("../integrations/wassalha.server")),
    workspaceDb: (await import("@workspace/db")).db,
  });

  const bundleOf = (productId: string): WorldLine => ({ productId: own, bundleItems: [{ productId, variantId: null, quantity: 1, name: "Lamp", sku: "x" }] });
  const supplierOrders: [string, () => WorldLine[]][] = [
    ["a supplier line", () => [{ productId: linked }]],
    ["a supplier line and an own line", () => [{ productId: linked }, { productId: own }]],
    ["a bundle holding a supplier product", () => [bundleOf(linked)]],
  ];
  /** An order the supplier has: sent, or its send is in the air. */
  const heldOrder = async (values: Partial<typeof s.shipments.$inferInsert> = {}, order: Partial<typeof s.orders.$inferInsert> = {}) => {
    const orderId = await world.order(store, [{ productId: linked }], order);
    await world.db.insert(s.shipments).values({
      orderId,
      sellerId: world.w.a.sellerId,
      carrier: "taager",
      status: "assigned",
      externalId: `T-${orderId}`,
      externalState: "received",
      ...values,
    });
    return orderId;
  };
  const inFlight = { status: "pending", externalId: null, externalState: SUPPLIER_CREATING } as const;
  const standing = async (orderId: string) => (await m.loadSupplierStandings(world.db, [orderId])).get(orderId) ?? "none";

  beforeAll(async () => {
    world = await createSupplierWorld(TEST_DATABASE_URL!);
    store = world.w.a.a1;
    m = await load();
    await world.connect(store);
    linked = (await world.linkedProduct(store)).productId;
    own = await world.product(store);
    const { sellerId } = world.w.a;
    const bosta = await m.saveBostaKey(sellerId, sellerId, store, "bosta-test-key-guards-01", { fetchImpl: bostaFetch });
    if (!bosta.success) throw new Error(`bosta: ${bosta.error}`);
    await world.db
      .update(s.storeIntegrations)
      .set({ config: sql`${s.storeIntegrations.config} || '{"autoShip":"on_confirm"}'::jsonb` })
      .where(sql`${s.storeIntegrations.storeId} = ${store} AND ${s.storeIntegrations.provider} = 'bosta'`);
    const wassalha = await m.saveWassalhaSettings(sellerId, sellerId, store, { postId: "123", merchantName: "Mona", warehouseName: "Main", senderName: "Mona", hasPod: false, volume: "Small", note: "" });
    if (!wassalha.success) throw new Error(`wassalha: ${wassalha.error}`);
  }, 120_000);

  afterAll(async () => {
    await world?.cleanup();
  });

  describe.each(supplierOrders)("%s", (_name, lines) => {
    it("isn't taken by Bosta, Wassalha or the seller's own delivery", async () => {
      const orderId = await world.order(store, lines());
      const { sellerId } = world.w.a;
      bostaCalls.length = 0;
      expect(await standing(orderId)).toBe("unsent");
      const refused = { ok: false, error: "supplier_order" };
      expect(await m.shipOrderWithBosta(store, orderId, { trigger: "manual", fetchImpl: bostaFetch })).toEqual(refused);
      expect(await m.tryAutoShipOrderWithBosta(store, orderId, sellerId, { fetchImpl: bostaFetch })).toEqual(refused);
      const preview = await m.previewBostaShipment(sellerId, store, orderId);
      expect(preview).toMatchObject({ ok: true, data: { blocker: "supplier_order" } });
      expect(await m.exportWassalhaOrders(sellerId, store, [orderId])).toMatchObject({
        data: { rows: [], skipped: [{ orderId, reason: "supplier_order" }] },
      });
      await expect(m.runSellerOrderAction(sellerId, orderId, "ship", undefined, effects)).rejects.toMatchObject({ key: "supplierOrder" });
      expect(bostaCalls).toEqual([]);
      expect(await world.shipmentOf(orderId)).toBeUndefined();
    });
  });

  it("leaves ordinary orders alone", async () => {
    const { sellerId } = world.w.a;
    const byBosta = await world.order(store, [{ productId: own }]);
    expect(await m.shipOrderWithBosta(store, byBosta, { trigger: "manual", fetchImpl: bostaFetch })).toMatchObject({ ok: true });
    const byPost = await world.order(store, [{ productId: own }]);
    expect(await m.exportWassalhaOrders(sellerId, store, [byPost])).toMatchObject({ data: { exportedOrderIds: [byPost], skipped: [] } });
    const byHand = await world.order(store, [bundleOf(own)]);
    await m.runSellerOrderAction(sellerId, byHand, "ship", undefined, effects);
    expect(await world.shipmentOf(byHand)).toMatchObject({ carrier: "seller", status: "out_for_delivery" });
  });

  it("doesn't hold back an order the supplier has no part in", async () => {
    const selfHandled = await world.order(store, [{ productId: linked }], { metadata: { [SELF_HANDLED_KEY]: "2026-12-30T10:00:00Z" } });
    expect(await standing(selfHandled)).toBe("none");

    const { productId: unlinked } = await world.linkedProduct(store, { unlinkedAt: "2026-12-30T10:00:00Z" });
    expect(await standing(await world.order(store, [{ productId: unlinked }]))).toBe("none");

    // Another option of the same product, which the supplier doesn't have.
    const withOption = await world.product(store);
    const variants = await world.db
      .insert(s.productVariants)
      .values(["Red", "Blue"].map((title, index) => ({ productId: withOption, title, option1: title, sku: `${withOption}-${title}`, price: { base: 450, list: 450, final: 450 }, stock: 5, position: index + 1 })))
      .returning({ id: s.productVariants.id });
    await world.linkProduct(store, withOption, { variantId: variants[0]!.id });
    expect(await standing(await world.order(store, [{ productId: withOption, variantId: variants[0]!.id }]))).toBe("unsent");
    expect(await standing(await world.order(store, [{ productId: withOption, variantId: variants[1]!.id }]))).toBe("none");

    // A store that isn't connected: links left over from before, or another store's product.
    const { productId: leftover } = await world.linkedProduct(world.w.a.a2);
    expect(await standing(await world.order(world.w.a.a2, [{ productId: leftover }]))).toBe("none");
    expect(await standing(await world.order(world.w.a.a2, [{ productId: linked }]))).toBe("none");
  });

  it("lets go of a sent order once the store disconnects", async () => {
    await world.connect(world.w.a.a2);
    const orderId = await world.order(world.w.a.a2, [{ productId: own }]);
    await world.db.insert(s.shipments).values({ orderId, sellerId: world.w.a.sellerId, carrier: "taager", status: "assigned", externalId: `T-${orderId}` });
    expect(await standing(orderId)).toBe("held");
    await world.db.delete(s.storeIntegrations).where(sql`${s.storeIntegrations.storeId} = ${world.w.a.a2} AND ${s.storeIntegrations.provider} = 'taager'`);
    expect(await standing(orderId)).toBe("released");
    await m.runSellerOrderAction(world.w.a.sellerId, orderId, "ship", undefined, effects);
    expect(await world.shipmentOf(orderId)).toMatchObject({ status: "out_for_delivery", externalId: `T-${orderId}` });
  });

  it("an order the supplier has can't be changed or cancelled here", async () => {
    const { sellerId } = world.w.a;
    const actor = { sellerId, actorId: sellerId, canRefund: true };
    const stock = async () => (await world.db.select({ quantity: s.products.quantity }).from(s.products).where(eq(s.products.id, linked)))[0]!.quantity;
    for (const shipment of [{}, inFlight]) {
      const orderId = await heldOrder(shipment);
      const before = [await world.orderRow(orderId), await world.shipmentOf(orderId), await stock()];
      await expect(m.runSellerOrderAction(sellerId, orderId, "cancel", undefined, effects)).rejects.toMatchObject({ key: "atSupplier" });
      expect(await m.loadOrderEdit(actor, orderId)).toEqual({ success: false, error: "atSupplier" });
      expect(await m.shipOrderWithBosta(store, orderId, { trigger: "manual", fetchImpl: bostaFetch })).toEqual({ ok: false, error: "already_shipped" });
      expect(await m.exportWassalhaOrders(sellerId, store, [orderId])).toMatchObject({ data: { skipped: [{ reason: "other_carrier" }] } });
      expect([await world.orderRow(orderId), await world.shipmentOf(orderId), await stock()]).toEqual(before);
    }
    const waiting = await heldOrder(inFlight, { status: "pending" });
    const ref = { orderId: waiting, storeId: store, sellerId };
    expect(await m.confirmOrderByCustomer(ref)).toBe("refused");
    expect(await m.cancelOrderByCustomer(ref, { sendCancelledEmail: async () => {} })).toBe("refused");
    expect((await world.orderRow(waiting)).status).toBe("pending");
  });

  it("a send that starts while the seller cancels or edits wins", async () => {
    const { sellerId } = world.w.a;
    const claim = (orderId: string) =>
      world.db.insert(s.shipments).values({ orderId, sellerId, carrier: "taager", ...inFlight });
    /** Runs `action`, putting the supplier's claim in just before its transaction opens. */
    const overtaken = async (orderId: string, action: () => Promise<unknown>) => {
      const real = m.workspaceDb.transaction.bind(m.workspaceDb);
      const spy = vi.spyOn(m.workspaceDb, "transaction").mockImplementationOnce((async (...args: Parameters<typeof real>) => {
        await claim(orderId);
        return real(...args);
      }) as typeof real);
      try {
        return await action();
      } finally {
        spy.mockRestore();
      }
    };

    const cancelled = await world.order(store, [{ productId: linked }]);
    await expect(overtaken(cancelled, () => m.runSellerOrderAction(sellerId, cancelled, "cancel", undefined, effects))).rejects.toMatchObject({ key: "atSupplier" });
    expect((await world.orderRow(cancelled)).status).toBe("confirmed");

    const byCustomer = await world.order(store, [{ productId: linked }], { status: "pending" });
    const ref = { orderId: byCustomer, storeId: store, sellerId };
    expect(await overtaken(byCustomer, () => m.cancelOrderByCustomer(ref, { sendCancelledEmail: async () => {} }))).toBe("refused");
    expect((await world.orderRow(byCustomer)).status).toBe("pending");

    const edited = await world.order(store, [{ productId: linked }]);
    const actor = { sellerId, actorId: sellerId, canRefund: true };
    const form = await m.loadOrderEdit(actor, edited);
    if (!form.success) throw new Error(form.error);
    const { data } = form;
    const input = {
      orderId: edited,
      version: data.version,
      lines: data.lines.map((line) => ({ id: line.id, quantity: 2, price: line.price / 100 })),
      shipping: 50,
      discount: 0,
      total: null,
      deposit: null,
    };
    expect(await overtaken(edited, () => m.saveOrderEdit(actor, input as never, effects))).toMatchObject({ success: false, error: "atSupplier" });
  });

  it("asks the database once for a page of orders without a supplier", async () => {
    const orderIds: string[] = [];
    for (let index = 0; index < 50; index++) orderIds.push(await world.order(world.w.b.b1, [{ productId: own }]));
    const select = vi.spyOn(world.db, "select");
    expect((await m.loadSupplierStandings(world.db, orderIds)).size).toBe(0);
    expect(select).toHaveBeenCalledTimes(1);
    select.mockRestore();
    expect((await m.loadSupplierStandings(world.db, [])).size).toBe(0);
  });
});
