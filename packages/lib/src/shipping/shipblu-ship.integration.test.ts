import { randomBytes, randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import * as DB_SCHEMA from "@workspace/db/schema";
import type { IsolationWorld } from "../stores/isolation.fixtures";

/**
 * ShipBlu (F-210) with a real database and a fake ShipBlu: one shipment however
 * often it is pressed, a lost answer is found again, only ShipBlu's own answer
 * moves an order. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const KEY = "shipblu-test-key-0001";

type Remote = { id: number; tracking_number: string; status: string; merchant_order_reference: string };

function fakeShipblu() {
  const state = {
    orders: [] as Remote[],
    byKey: new Map<string, Remote>(),
    bodies: [] as Array<Record<string, unknown>>,
    hooks: [] as Array<{ id: number; endpoint: string; headers: string }>,
    creates: 0,
    mode: "ok" as "ok" | "slow" | "lost" | "refused",
    pickup: true,
  };
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const path = url.pathname.replace("/api/v1", "");
    const headers = init?.headers as Record<string, string>;
    if (headers.Authorization !== `Api-Key ${KEY}`) {
      return Response.json({ detail: "You do not have permission to perform this action." }, { status: 403 });
    }
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    if (path === "/merchants/") return Response.json({ count: 1, results: [{ id: 9 }] });
    if (path === "/governorates/") return Response.json([{ id: 1, name: "القاهرة - Cairo" }, { id: 2, name: "الجيزة - Giza" }]);
    if (path === "/governorates/1/cities/") return Response.json([{ id: 11, name: "مدينة نصر - Nasr City" }]);
    if (path === "/cities/11/zones/") return Response.json([{ id: 111, name: "الحي الأول - 1st District" }]);
    if (path === "/webhooks/" && method === "POST") {
      const hook = { id: state.hooks.length + 1, ...body };
      state.hooks.push(hook);
      return Response.json(hook, { status: 201 });
    }
    const hook = /^\/webhooks\/(\d+)\/$/.exec(path);
    if (hook) {
      const found = state.hooks.some((h) => h.id === Number(hook[1]));
      if (method === "DELETE") state.hooks = state.hooks.filter((h) => h.id !== Number(hook[1]));
      return found ? new Response(method === "DELETE" ? null : "{}", { status: method === "DELETE" ? 204 : 200 }) : Response.json({}, { status: 404 });
    }
    if (path === "/delivery-orders/" && method === "POST") {
      state.creates += 1;
      state.bodies.push(body);
      if (state.mode === "slow") await new Promise((resolve) => setTimeout(resolve, 300));
      if (state.mode === "refused") return Response.json({ customer: { address: { zone: ["Not covered."] } } }, { status: 400 });
      const key = headers["Idempotency-Key"]!;
      let made = state.byKey.get(key);
      if (!made) {
        const id = 1000 + state.orders.length;
        made = { id, tracking_number: `SB${id}`, status: "created", merchant_order_reference: body.merchant_order_reference };
        state.orders.push(made);
        state.byKey.set(key, made);
      }
      if (state.mode === "lost") throw new TypeError("socket closed");
      return Response.json(made, { status: 201 });
    }
    if (path === "/delivery-orders/") {
      const reference = url.searchParams.get("merchant_order_reference")!;
      return Response.json({ results: state.orders.filter((o) => o.merchant_order_reference.includes(reference)) });
    }
    if (path === "/delivery-orders/request-pickup/") {
      const made = state.orders.find((o) => o.tracking_number === url.searchParams.get("tracking_numbers"));
      if (!made || !state.pickup) return Response.json([], { status: 201 });
      made.status = "pickup_requested";
      return Response.json([{ order: made.id }], { status: 201 });
    }
    if (path === "/tracking/") {
      const made = state.orders.find((o) => o.id === body[0].order)!;
      if (["created", "pickup_requested"].includes(made.status)) made.status = "cancelled";
      return Response.json([{}], { status: 201 });
    }
    if (path === "/orders/shipping-label/") return new Response("%PDF-1.4 labels");
    const one = /^\/delivery-orders\/(\d+)\/$/.exec(path);
    const made = one && state.orders.find((o) => o.id === Number(one[1]));
    return made ? Response.json(made) : Response.json({ detail: "Not found." }, { status: 404 });
  }) as unknown as typeof fetch;
  return { state, options: { fetchImpl } };
}

describe.skipIf(!TEST_DATABASE_URL)("ShipBlu (integration)", { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4 });
  const db = drizzle(client, { schema: DB_SCHEMA });
  const s = DB_SCHEMA;
  const buyer = randomUUID();
  const blu = fakeShipblu();
  const before = { url: process.env.DATABASE_URL, key: process.env.INTEGRATIONS_ENCRYPTION_KEY, backend: process.env.BACKEND_API_URL };
  let w: IsolationWorld;
  let ship: typeof import("./shipblu-ship.server");
  let account: typeof import("../integrations/shipblu.server");
  let productId = "";
  let addressId = "";

  async function order(values: Partial<typeof s.orders.$inferInsert> = {}) {
    const [row] = await db
      .insert(s.orders)
      .values({
        orderNumber: `SB-${randomUUID().slice(0, 12)}`,
        userId: buyer,
        subtotal: "250.00",
        shippingCost: "50.00",
        totalAmount: "300.00",
        status: "confirmed",
        paymentStatus: "pending",
        paymentMethod: "cash_on_delivery",
        storeId: w.a.a1,
        shippingAddressId: addressId,
        ...values,
      })
      .returning({ id: s.orders.id });
    await db.insert(s.orderItems).values({
      orderId: row!.id, productId, sellerId: w.a.sellerId, sku: "sb-sku", productName: "Mug", quantity: 2,
      price: "125.00", subtotal: "250.00", total: "250.00", commissionAmount: "0", commissionRate: 0, sellerEarning: "250.00", status: "confirmed",
    });
    return row!.id;
  }
  const shipment = async (orderId: string) => (await db.select().from(s.shipments).where(eq(s.shipments.orderId, orderId)))[0]!;
  const send = (orderId: string, zoneId: number | null = 111) =>
    ship.shipOrderWithShipblu(w.a.sellerId, w.a.a1, orderId, { zoneId }, blu.options);
  const saved = async () => (await account.getStoreShipbluAccount(w.a.a1))!;
  const remote = async (orderId: string) => {
    const row = await shipment(orderId);
    return blu.state.orders.find((o) => String(o.id) === row.externalId)!;
  };
  const message = async (orderId: string, status: string, token?: string) => {
    const { integrationId, webhookToken } = await saved();
    const row = await shipment(orderId);
    return ship.handleShipbluWebhook(
      integrationId,
      token ?? webhookToken,
      { tracking_number: row.trackingNumber, status, timestamp: "2026-12-14 13:45:10.512371+00:00", message: status === "delivery_attempted" ? "No answer" : "" },
      blu.options,
    );
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.INTEGRATIONS_ENCRYPTION_KEY ||= randomBytes(32).toString("hex");
    process.env.BACKEND_API_URL = "https://backend.example.test";
    ship = await import("./shipblu-ship.server");
    account = await import("../integrations/shipblu.server");
    const { createIsolationWorld } = await import("../stores/isolation.fixtures");
    w = await createIsolationWorld(db);
    const [category] = await db.select({ id: s.categories.id }).from(s.categories).limit(1);
    const [product] = await db
      .insert(s.products)
      .values({ sellerId: w.a.sellerId, categoryId: category!.id, status: "active", quantity: "100", sku: `sb-${buyer.slice(0, 8)}` })
      .returning({ id: s.products.id });
    productId = product!.id;
    await createAuthUsers(buyer);
    await db.insert(s.users).values({ id: buyer, isGuest: false, role: "customer" });
    const [address] = await db
      .insert(s.userAddresses)
      .values({ userId: buyer, fullName: "Mona Adel", phone: "01012345678", addressLine1: "12 Abbas El Akkad St", city: "مدينة نصر", state: "القاهرة", postalCode: "11765" })
      .returning({ id: s.userAddresses.id });
    addressId = address!.id;
  }, 120_000);

  afterAll(async () => {
    const ids = (await db.select({ id: s.orders.id }).from(s.orders).where(eq(s.orders.userId, buyer))).map((row) => row.id);
    if (ids.length) {
      await db.delete(s.shipments).where(inArray(s.shipments.orderId, ids));
      await db.delete(s.orderItems).where(inArray(s.orderItems.orderId, ids));
      await db.delete(s.orders).where(inArray(s.orders.id, ids));
    }
    if (productId) await db.delete(s.products).where(eq(s.products.id, productId));
    await db.delete(s.userAddresses).where(eq(s.userAddresses.userId, buyer));
    await db.delete(s.users).where(eq(s.users.id, buyer));
    await w?.cleanup();
    await client.end();
    process.env.DATABASE_URL = before.url;
    process.env.INTEGRATIONS_ENCRYPTION_KEY = before.key;
    if (before.backend === undefined) delete process.env.BACKEND_API_URL;
    else process.env.BACKEND_API_URL = before.backend;
  });

  it("saves only a key ShipBlu accepts, encrypted, with one webhook", async () => {
    const connect = (key: string, seller = w.a.sellerId) => account.saveShipbluKey(seller, seller, w.a.a1, key, blu.options);
    expect(await connect("a-wrong-key-000000")).toMatchObject({ success: false, error: "key_rejected" });
    expect(await connect(KEY, w.b.sellerId)).toMatchObject({ success: false, error: "not_found" });
    const result = await connect(KEY);
    expect(result).toMatchObject({ success: true, data: { settings: { keyHint: "0001", webhookId: 1 } } });
    expect(JSON.stringify(result)).not.toContain(KEY);
    const [row] = await db.select().from(s.storeIntegrations).where(eq(s.storeIntegrations.provider, "shipblu"));
    expect(row!.credentialsEncrypted).not.toContain(KEY);
    // Checking the saved key again makes no second webhook.
    expect((await connect("")).success).toBe(true);
    expect(blu.state.hooks).toHaveLength(1);
    expect(blu.state.hooks[0]!.endpoint).toBe(`https://backend.example.test/api/webhooks/shipblu/${row!.id}`);
  });

  it("reads the governorate and city from the address and leaves the area to the seller", async () => {
    const preview = await ship.previewShipbluShipment(w.a.sellerId, w.a.a1, await order(), "ar", blu.options);
    expect(preview).toMatchObject({
      ok: true,
      data: { cod: 300, blocker: null, picked: { governorateId: 1, cityId: 11, zoneId: null }, zones: [{ id: 111, label: "الحي الأول" }] },
    });
  });

  it("ships once, asks for pickup, and takes only its own store's orders", async () => {
    const orderId = await order();
    expect(await send(orderId, null)).toMatchObject({ ok: false, error: "zone_needed" });
    expect(await ship.shipOrderWithShipblu(w.b.sellerId, w.a.a1, orderId, { zoneId: 111 }, blu.options)).toMatchObject({ ok: false, error: "not_connected" });
    blu.state.mode = "slow";
    const creates = blu.state.creates;
    const results = await Promise.all([send(orderId), send(orderId)]);
    blu.state.mode = "ok";
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(blu.state.creates).toBe(creates + 1);
    expect(blu.state.bodies.at(-1)).toMatchObject({ cash_amount: 300, customer: { address: { zone: 111 } } });
    expect(await shipment(orderId)).toMatchObject({ carrier: "shipblu", status: "assigned", externalState: "pickup_requested", needsAttention: false });
    expect(await send(orderId)).toMatchObject({ ok: false, error: "already_shipped" });
  });

  it("finds the shipment again when the answer was lost", async () => {
    const orderId = await order();
    blu.state.mode = "lost";
    expect(await send(orderId)).toMatchObject({ ok: false, error: "network" });
    blu.state.mode = "ok";
    expect(await shipment(orderId)).toMatchObject({ needsAttention: true, externalId: null, status: "pending" });
    const made = blu.state.orders.length;
    expect((await send(orderId)).ok).toBe(true);
    expect(blu.state.orders).toHaveLength(made);
  });

  it("shows ShipBlu's reason when it refuses", async () => {
    const orderId = await order();
    blu.state.mode = "refused";
    expect(await send(orderId)).toMatchObject({ ok: false, error: "rejected", message: "zone: Not covered." });
    blu.state.mode = "ok";
    expect((await shipment(orderId)).lastError).toBe("rejected: zone: Not covered.");
  });

  it("believes only ShipBlu's own answer, and never moves back", async () => {
    const orderId = await order();
    await send(orderId);
    expect((await message(orderId, "delivered", "a-forged-token")).status).toBe(401);
    // The right token but a status ShipBlu itself doesn't confirm.
    await message(orderId, "delivered");
    expect((await shipment(orderId)).status).toBe("assigned");

    const there = await remote(orderId);
    there.status = "delivery_attempted";
    await message(orderId, "delivery_attempted");
    expect(await shipment(orderId)).toMatchObject({ status: "out_for_delivery", needsAttention: true, lastError: "exception: No answer" });
    there.status = "delivered";
    await message(orderId, "out_for_delivery");
    await message(orderId, "delivered");
    expect((await shipment(orderId)).status).toBe("delivered");
    there.status = "in_transit";
    await message(orderId, "in_transit");
    expect((await shipment(orderId)).status).toBe("delivered");
  });

  it("cancels before pickup only, then ships again as a new shipment", async () => {
    const orderId = await order();
    await send(orderId);
    const first = (await shipment(orderId)).trackingNumber;
    expect(await ship.cancelShipbluShipment(w.b.sellerId, w.a.a1, orderId, blu.options)).toMatchObject({ ok: false });
    expect(await ship.cancelShipbluShipment(w.a.sellerId, w.a.a1, orderId, blu.options)).toEqual({ ok: true });
    expect(await shipment(orderId)).toMatchObject({ status: "pending", externalId: null, trackingNumber: null });
    expect((await send(orderId)).ok).toBe(true);
    expect((await shipment(orderId)).trackingNumber).not.toBe(first);

    // Picked up meanwhile: ShipBlu keeps it, so we do too.
    (await remote(orderId)).status = "picked_up";
    expect(await ship.cancelShipbluShipment(w.a.sellerId, w.a.a1, orderId, blu.options)).toMatchObject({ ok: false, error: "rejected" });
    expect((await shipment(orderId)).externalId).not.toBeNull();
  });

  it("follows what no message told us, and prints labels", async () => {
    const orderId = await order();
    blu.state.pickup = false;
    expect(await send(orderId)).toMatchObject({ ok: true, pickup: false });
    blu.state.pickup = true;
    expect((await shipment(orderId)).externalState).toBe("created");
    expect(await ship.requestShipbluCollection(w.a.sellerId, w.a.a1, orderId, blu.options)).toEqual({ ok: true });
    (await remote(orderId)).status = "lost";
    await ship.syncShipbluShipments({ ...blu.options, staleMinutes: -1 });
    expect(await shipment(orderId)).toMatchObject({ status: "failed", needsAttention: true });
    expect(await ship.loadShipbluLabels(w.a.sellerId, w.a.a1, [orderId], blu.options)).toMatchObject({ ok: true });
    expect(await ship.loadShipbluLabels(w.b.sellerId, w.b.b1, [orderId], blu.options)).toMatchObject({ ok: false });
  });

  it("takes its webhook away when disconnected", async () => {
    expect((await account.disconnectShipblu(w.a.sellerId, w.a.a1, blu.options)).success).toBe(true);
    expect(blu.state.hooks).toHaveLength(0);
    expect(await account.getStoreShipbluAccount(w.a.a1)).toBeNull();
  });
});
