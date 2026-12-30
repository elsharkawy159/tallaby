/**
 * Test-only fixtures for the supplier suites (F-99): the isolation world, the
 * `supplier_apps` switch on, a buyer in Cairo, and quick products and orders.
 * `cleanup()` deletes what it made and puts the switch back.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, inArray } from "drizzle-orm";
import postgres from "postgres";
import * as s from "@workspace/db/schema";
import { createAuthUsers } from "../../../../db/src/testing/auth-users";
import type { db as Db } from "@workspace/db";
import type { IsolationWorld } from "../../stores/isolation.fixtures";
import { createFakeSupplier, FAKE_PASSWORD } from "./fake-supplier";

export type WorldLine = {
  productId: string;
  variantId?: string | null;
  quantity?: number;
  /** For the whole line, in pounds. */
  total?: number;
  bundleItems?: unknown;
};

export async function createSupplierWorld(url: string) {
  process.env.DATABASE_URL = url;
  process.env.INTEGRATIONS_ENCRYPTION_KEY ||= randomBytes(32).toString("hex");
  const client = postgres(url, { prepare: false, max: 4 });
  const db = drizzle(client, { schema: s }) as unknown as typeof Db;
  // Imported after DATABASE_URL is set: they load the shared @workspace/db client.
  const { createIsolationWorld } = await import("../../stores/isolation.fixtures");
  const { connectSupplier } = await import("../supplier-connection.server");
  const w: IsolationWorld = await createIsolationWorld(db);
  const fake = createFakeSupplier();
  const deps = { adapter: fake.adapter };

  const [before] = await db.select().from(s.platformSwitches).where(eq(s.platformSwitches.key, "supplier_apps"));
  const setSwitch = (enabled: boolean) =>
    db.insert(s.platformSwitches).values({ key: "supplier_apps", enabled }).onConflictDoUpdate({ target: s.platformSwitches.key, set: { enabled } });
  await setSwitch(true);

  const [category] = await db.select({ id: s.categories.id }).from(s.categories).where(eq(s.categories.productKind, "physical")).limit(1);
  const buyer = randomUUID();
  await createAuthUsers(buyer);
  await db.insert(s.users).values({ id: buyer, isGuest: false, role: "customer" });
  const [address] = await db
    .insert(s.userAddresses)
    .values({ userId: buyer, fullName: "Mona Adel", phone: "01012345678", addressLine1: "12 Abbas El Akkad St", city: "Nasr City", state: "Cairo", postalCode: "11765" })
    .returning({ id: s.userAddresses.id });

  const sellerOf = (storeId: string) => (storeId === w.b.b1 ? w.b.sellerId : w.a.sellerId);
  const ctx = (storeId: string) => ({ sellerId: sellerOf(storeId), actorId: sellerOf(storeId), storeId });

  async function product(storeId: string, values: Partial<typeof s.products.$inferInsert> = {}) {
    const tag = randomUUID().slice(0, 12);
    const [row] = await db
      .insert(s.products)
      .values({
        sellerId: sellerOf(storeId),
        storeId,
        categoryId: category!.id,
        status: "active",
        sku: `mug-${tag}`,
        quantity: "100",
        price: { base: 450, list: 450, final: 450, discountType: null, discountValue: null },
        ...values,
      })
      .returning({ id: s.products.id });
    return row!.id;
  }

  async function linkProduct(storeId: string, productId: string, values: Partial<typeof s.supplierProducts.$inferInsert> = {}) {
    const supplierProductId = values.supplierProductId ?? `S-${randomUUID().slice(0, 8)}`;
    await db.insert(s.supplierProducts).values({
      storeId,
      sellerId: sellerOf(storeId),
      provider: "taager",
      productId,
      cost: "360.00",
      minPrice: "450.00",
      currency: "EGP",
      ...values,
      supplierProductId,
    });
    return supplierProductId;
  }

  /** A product with a supplier link, in the store. */
  async function linkedProduct(storeId: string, values: Partial<typeof s.supplierProducts.$inferInsert> = {}) {
    const productId = await product(storeId);
    return { productId, supplierProductId: await linkProduct(storeId, productId, values) };
  }

  /** A confirmed cash order; delivery is 50 pounds on top of the lines. */
  async function order(storeId: string, lines: WorldLine[], values: Partial<typeof s.orders.$inferInsert> = {}) {
    const priced = lines.map((line) => ({ quantity: 1, total: 450, variantId: null, bundleItems: null, ...line }));
    const goods = priced.reduce((sum, line) => sum + line.total, 0);
    const [row] = await db
      .insert(s.orders)
      .values({
        orderNumber: `SUP-${randomUUID().slice(0, 12)}`,
        userId: buyer,
        subtotal: goods.toFixed(2),
        shippingCost: "50.00",
        totalAmount: (goods + 50).toFixed(2),
        status: "confirmed",
        paymentStatus: "pending",
        paymentMethod: "cash_on_delivery",
        storeId,
        shippingAddressId: address!.id,
        ...values,
      })
      .returning({ id: s.orders.id });
    await db.insert(s.orderItems).values(
      priced.map((line) => ({
        orderId: row!.id,
        productId: line.productId,
        variantId: line.variantId,
        sellerId: sellerOf(storeId),
        sku: "sup-sku",
        productName: "Lamp",
        quantity: line.quantity,
        price: (line.total / line.quantity).toFixed(2),
        subtotal: line.total.toFixed(2),
        total: line.total.toFixed(2),
        commissionAmount: "0",
        commissionRate: 0,
        sellerEarning: line.total.toFixed(2),
        status: "confirmed" as const,
        bundleItems: line.bundleItems as never,
      })),
    );
    return row!.id;
  }

  const connect = async (storeId: string) => {
    const result = await connectSupplier(ctx(storeId), "taager", { username: "mona", password: FAKE_PASSWORD }, deps);
    if (!result.success) throw new Error(`fixture connect failed: ${result.error}`);
  };

  return {
    db,
    client,
    w,
    fake,
    deps,
    ctx,
    buyer,
    categoryId: category!.id,
    setSwitch,
    connect,
    product,
    linkProduct,
    linkedProduct,
    order,
    orderRow: async (id: string) => (await db.select().from(s.orders).where(eq(s.orders.id, id)))[0]!,
    shipmentOf: async (orderId: string) => (await db.select().from(s.shipments).where(eq(s.shipments.orderId, orderId)))[0],
    bells: (sellerId: string, type: string) =>
      db.select().from(s.sellerNotifications).where(eq(s.sellerNotifications.sellerId, sellerId)).then((rows) => rows.filter((row) => row.type === type)),
    async cleanup() {
      const ids = (await db.select({ id: s.orders.id }).from(s.orders).where(eq(s.orders.userId, buyer))).map((row) => row.id);
      if (ids.length > 0) {
        await db.delete(s.shipments).where(inArray(s.shipments.orderId, ids));
        await db.delete(s.orderItems).where(inArray(s.orderItems.orderId, ids));
        await db.delete(s.orders).where(inArray(s.orders.id, ids));
      }
      await db.delete(s.products).where(inArray(s.products.sellerId, [w.a.sellerId, w.b.sellerId]));
      await db.delete(s.userAddresses).where(eq(s.userAddresses.userId, buyer));
      await db.delete(s.users).where(eq(s.users.id, buyer));
      if (before) await setSwitch(before.enabled);
      else await db.delete(s.platformSwitches).where(eq(s.platformSwitches.key, "supplier_apps"));
      await w.cleanup();
      await client.end();
    },
  };
}

export type SupplierWorld = Awaited<ReturnType<typeof createSupplierWorld>>;
