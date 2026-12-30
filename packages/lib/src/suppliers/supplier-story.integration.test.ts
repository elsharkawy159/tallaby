import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@workspace/db/schema";
import { cairoToday } from "../products/preorder.lib";
import { fakeProduct } from "./testing/fake-supplier";
import { createSupplierWorld, type SupplierWorld } from "./testing/supplier-world";

/** The whole way, as a seller lives it (F-99). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("a seller sells a supplier's product (integration)", { timeout: 60_000 }, () => {
  let world: SupplierWorld;

  beforeAll(async () => {
    world = await createSupplierWorld(TEST_DATABASE_URL!);
  }, 120_000);

  afterAll(async () => {
    await world?.cleanup();
  });

  it("connects, adds, sells, sends, delivers and disconnects", async () => {
    const { addSupplierProducts } = await import("./supplier-import.server");
    const { sendOrderToSupplier } = await import("./supplier-send.server");
    const { syncSupplierOrders } = await import("./supplier-sync.server");
    const { shipOrderWithBosta } = await import("../shipping/bosta-ship.server");
    const { saveBostaKey } = await import("../integrations/bosta.server");
    const { disconnectStoreIntegration } = await import("../integrations/store-integrations.server");
    const { sellerId, a1: store } = world.w.a;
    const { state } = world.fake;
    let bostaDeliveries = 0;
    const fetchImpl = (async (input: string | URL | Request) => {
      if (String(input).endsWith("/pickup-locations")) {
        return Response.json({ success: true, data: { list: [{ _id: "loc-1", locationName: "Warehouse", isDefault: true }] } });
      }
      bostaDeliveries += 1;
      return Response.json({ success: true, data: { _id: `b-${randomUUID()}`, trackingNumber: "TN1", state: { code: 10, value: "Created" } } });
    }) as unknown as typeof fetch;
    const bosta = (orderId: string) => shipOrderWithBosta(store, orderId, { trigger: "manual", fetchImpl });
    expect(await saveBostaKey(sellerId, sellerId, store, "bosta-test-key-story-01", { fetchImpl })).toMatchObject({ success: true });

    // Connects the supplier and adds a product with two options.
    await world.connect(store);
    const ids = ["Red", "Blue"].map((color) => {
      const id = `S-${color}-${randomUUID().slice(0, 6)}`;
      state.products.set(id, fakeProduct(id, { name: "Story lamp", options: [{ name: "Color", value: color }] }));
      return id;
    });
    const added = await addSupplierProducts(
      world.ctx(store),
      "taager",
      { supplierProductIds: ids, margin: { kind: "amount", piastres: 10000 }, categoryId: world.categoryId },
      { ...world.deps, sanitizeHtml: (html) => html, uploadImage: async () => "p/lamp.jpg", fetchImpl: (async () => new Response("jpeg", { headers: { "content-type": "image/jpeg" } })) as unknown as typeof fetch },
    );
    if (!added.success) throw new Error(added.error);
    const productId = added.data[0]!.productId!;
    const variants = await world.db.select().from(s.productVariants).where(eq(s.productVariants.productId, productId)).orderBy(asc(s.productVariants.position));
    expect(variants).toMatchObject([{ option1: "Red", price: { final: 550 } }, { option1: "Blue", price: { final: 550 } }]);
    await world.db.update(s.products).set({ status: "active" }).where(eq(s.products.id, productId));

    // An order comes in. Bosta leaves it alone; the supplier takes it, delivers it and collects the cash.
    const line = { productId, variantId: variants[1]!.id, quantity: 2, total: 1100 };
    const orderId = await world.order(store, [line]);
    expect(await bosta(orderId)).toEqual({ ok: false, error: "supplier_order" });
    expect(await sendOrderToSupplier(world.ctx(store), orderId, world.deps)).toMatchObject({ ok: true });
    expect(state.sent).toMatchObject([{ lines: [{ supplierProductId: ids[1], quantity: 2, totalPiastres: 110000 }], collectPiastres: 115000 }]);
    state.orders.set(`T-${orderId}`, { code: 3, text: "Delivered", status: "delivered", reason: null });
    await syncSupplierOrders({ ...world.deps, staleMinutes: 0 });
    expect((await world.orderRow(orderId)).status).toBe("delivered");

    // Net profit reads the supplier's cost for that day.
    const costs = await world.db.select().from(s.productCosts).where(and(eq(s.productCosts.productId, productId), eq(s.productCosts.effectiveFrom, cairoToday())));
    expect(costs).toMatchObject([{ cost: "360.00", currency: "EGP" }]);

    // Disconnected: the product is the seller's own, and Bosta can take it.
    expect(await disconnectStoreIntegration(sellerId, store, "taager")).toMatchObject({ success: true });
    expect(await bosta(await world.order(store, [line]))).toMatchObject({ ok: true });
    expect(bostaDeliveries).toBe(1);
    expect(state.sent).toHaveLength(1);
  });
});
