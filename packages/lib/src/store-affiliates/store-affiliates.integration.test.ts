import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import type { IsolationWorld } from "../stores/isolation.fixtures";
import type { AffiliateInput } from "./store-affiliates.lib";

/**
 * Store affiliates (0237, ROADMAP.md F-199) with the real checkout, against a local Postgres.
 * Throwaway sellers; runs only when TEST_DATABASE_URL is set, never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const SECRET = "test-secret";
const PAID_UNTIL = () => new Date(Date.now() + 30 * 86_400_000).toISOString();

describe.skipIf(!TEST_DATABASE_URL)("store affiliates (integration)", { timeout: 120_000 }, () => {
  const load = async () => ({ ...(await import("@workspace/db")), ...(await import("./server")), ...(await import("../orders/place-order")) });
  const buyer = randomUUID();
  let w: IsolationWorld;
  let ref: { sellerId: string; storeId: string };
  let product = "";
  let address = "";

  const input = (change: Partial<AffiliateInput> = {}): AffiliateInput => ({
    name: "Sara",
    email: `aff-${randomUUID()}@example.test`,
    phone: null,
    commissionType: "percent",
    commissionValue: 10,
    cookieDays: 30,
    active: true,
    ...change,
  });

  async function affiliate(change: Partial<AffiliateInput> = {}, currency = "EGP") {
    const { addStoreAffiliate, listStoreAffiliates } = await load();
    const values = input(change);
    expect(await addStoreAffiliate(ref, values, currency)).toBeNull();
    return (await listStoreAffiliates(ref)).find((a) => a.email === values.email)!;
  }

  async function order(code: string | null, { at = Date.now(), test = false, quantity = 1 } = {}) {
    const { db, carts, cartItems, placeOrderFromCart } = await load();
    const [cart] = await db.insert(carts).values({ userId: buyer, currency: "EGP", storeId: ref.storeId, storeSellerId: ref.sellerId }).returning({ id: carts.id });
    await db.insert(cartItems).values({ cartId: cart!.id, productId: product, sellerId: ref.sellerId, price: "200.00", quantity });
    const result = await placeOrderFromCart({
      userId: buyer,
      cartId: cart!.id,
      shippingAddressId: address,
      paymentMethod: "cash_on_delivery",
      orderSource: "storefront",
      sendConfirmationEmail: false,
      testOrder: test,
      affiliateVisit: code ? { code, at } : null,
    });
    if (!result.success) throw new Error(result.error);
    return result.data.order;
  }

  const setOrder = async (id: string, values: Record<string, unknown>) => {
    const { db, eq, orders } = await load();
    await db.update(orders).set(values).where(eq(orders.id, id));
  };
  const statsOf = async (id: string) => (await (await load()).loadAffiliateStats([id])).get(id)!;
  const linked = async (orderId: string) => {
    const { db, eq, storeAffiliateOrders } = await load();
    return db.select().from(storeAffiliateOrders).where(eq(storeAffiliateOrders.orderId, orderId));
  };
  const setPlan = async (plan: string, planExpiresAt: string | null) => {
    const { db, eq, sellers } = await load();
    await db.update(sellers).set({ plan, planExpiresAt }).where(eq(sellers.id, ref.sellerId));
  };

  beforeAll(async () => {
    const { db, categories, products, users, userAddresses } = await load();
    const { createIsolationWorld } = await import("../stores/isolation.fixtures");
    w = await createIsolationWorld(db);
    ref = { sellerId: w.a.sellerId, storeId: w.a.a1 };
    const [category] = await db.select({ id: categories.id }).from(categories).limit(1);
    const [row] = await db.insert(products).values({ ...ref, categoryId: category!.id, status: "active", quantity: "1000", sku: `aff-${ref.storeId.slice(0, 8)}` }).returning({ id: products.id });
    product = row!.id;
    await createAuthUsers(buyer);
    await db.insert(users).values({ id: buyer, isGuest: false, role: "customer", email: `buyer-${buyer}@example.test` });
    const [saved] = await db
      .insert(userAddresses)
      .values({ userId: buyer, fullName: "Mona", phone: "01012345678", addressLine1: "1 Tahrir", city: "Cairo", state: "CAIRO", country: "Egypt", postalCode: "" })
      .returning({ id: userAddresses.id });
    address = saved!.id;
  }, 180_000);

  beforeEach(() => setPlan("basic", PAID_UNTIL()));

  afterAll(async () => {
    const { db, eq, inArray, orders, orderItems, carts, products, userAddresses, users } = await load();
    const ids = (await db.select({ id: orders.id }).from(orders).where(eq(orders.userId, buyer))).map((o) => o.id);
    if (ids.length) {
      await db.delete(orderItems).where(inArray(orderItems.orderId, ids));
      await db.delete(orders).where(inArray(orders.id, ids));
    }
    await db.delete(carts).where(eq(carts.userId, buyer));
    await db.delete(products).where(eq(products.id, product));
    await db.delete(userAddresses).where(eq(userAddresses.userId, buyer));
    await db.delete(users).where(eq(users.id, buyer));
    await w?.cleanup();
  });

  it("counts an order once it is delivered, and takes it back when it is returned", async () => {
    const a = await affiliate();
    const placed = await order(a.code, { quantity: 2 });
    expect(await statsOf(a.id)).toMatchObject({ orders: 1, money: [{ currency: "EGP", pending: 4000, earned: 0, owed: 0 }] });
    await setOrder(placed.id, { status: "delivered" });
    await setOrder(placed.id, { status: "delivered" });
    expect((await statsOf(a.id)).money).toEqual([{ currency: "EGP", pending: 0, earned: 4000, paid: 0, owed: 4000 }]);
    await setOrder(placed.id, { status: "returned" });
    expect(await statsOf(a.id)).toEqual({ clicks: 0, orders: 0, money: [] });
  });

  it("works on what the products cost after discounts, never on delivery, and follows an edited order", async () => {
    const a = await affiliate();
    const { id } = await order(a.code);
    const line = (type: string, amount: string) => ({ type, label: type, amount });
    await setOrder(id, { status: "delivered", subtotal: "300.00", shippingCost: "60.00", discounts: [line("coupon", "50.00"), line("quantity_offer", "50.00"), line("threshold_free_shipping", "60.00")] });
    expect((await statsOf(a.id)).money[0]!.earned).toBe(2000);
  });

  it("gives a fixed amount, but never more than the products cost", async () => {
    const a = await affiliate({ commissionType: "fixed", commissionValue: 25 });
    const { id } = await order(a.code);
    expect((await statsOf(a.id)).money[0]!.pending).toBe(2500);
    await setOrder(id, { subtotal: "10.00" });
    expect((await statsOf(a.id)).money[0]!.pending).toBe(1000);
    const foreign = await affiliate({ commissionType: "fixed", commissionValue: 25 }, "SAR");
    expect(await linked((await order(foreign.code)).id)).toEqual([]);
  });

  it("counts a digital order when it is paid, and a refunded payment not at all", async () => {
    const a = await affiliate();
    const { id } = await order(a.code);
    await setOrder(id, { isDigitalOnly: true, paymentStatus: "paid", status: "confirmed" });
    expect((await statsOf(a.id)).money[0]!.earned).toBe(2000);
    await setOrder(id, { paymentStatus: "refunded" });
    expect((await statsOf(a.id)).orders).toBe(0);
  });

  it("keeps the commission of the day the order was placed", async () => {
    const { updateStoreAffiliate } = await load();
    const values = input();
    const a = await affiliate(values);
    await order(a.code);
    expect(await updateStoreAffiliate(ref, a.id, { ...values, commissionValue: 50 }, "EGP")).toBeNull();
    expect((await statsOf(a.id)).money[0]!.pending).toBe(2000);
  });

  it("links nothing for a late, unknown, switched-off, test or own order, or without a paid plan", async () => {
    const a = await affiliate({ cookieDays: 7 });
    const off = await affiliate({ active: false });
    const samePhone = await affiliate({ phone: "+20 101 234 5678" });
    const sameEmail = await affiliate({ email: `buyer-${buyer}@example.test` });
    const orders = [
      await order(null),
      await order("nobody-1"),
      await order(a.code, { at: Date.now() - 8 * 86_400_000 }),
      await order(a.code, { test: true }),
      await order(off.code),
      await order(samePhone.code),
      await order(sameEmail.code),
    ];
    await setPlan("basic", new Date(Date.now() - 86_400_000).toISOString());
    orders.push(await order(a.code));
    for (const { id } of orders) expect(await linked(id)).toEqual([]);
  });

  it("counts a visit, only for an active affiliate of that store on a paid plan", async () => {
    const { openAffiliateLink } = await load();
    const a = await affiliate({ cookieDays: 14 });
    const open = (storeId: string, count = true) => openAffiliateLink({ storeId, code: a.code, count });
    expect(await open(ref.storeId)).toEqual({ cookieDays: 14 });
    await open(ref.storeId);
    await open(ref.storeId, false);
    expect(await open(w.b.b1)).toBeNull();
    await setPlan("free", null);
    expect(await open(ref.storeId)).toBeNull();
    expect((await statsOf(a.id)).clicks).toBe(2);
  });

  it("places the order even when the affiliate tables are broken", async () => {
    const { db, sql } = await load();
    const a = await affiliate();
    await db.execute(sql`ALTER TABLE store_affiliate_orders RENAME TO store_affiliate_orders_away`);
    try {
      expect((await order(a.code)).orderNumber).toBeTruthy();
    } finally {
      await db.execute(sql`ALTER TABLE store_affiliate_orders_away RENAME TO store_affiliate_orders`);
    }
  });

  it("notes a payment once, and only for the amount the seller saw", async () => {
    const { getStoreAffiliateActivity, markAffiliatePaid, undoAffiliatePayout } = await load();
    const a = await affiliate();
    const { id } = await order(a.code);
    const pay = (piastres: number, store = ref) => markAffiliatePaid(store, a.id, { currency: "EGP", piastres, actorUserId: ref.sellerId });
    expect(await pay(2000)).toBe("changed");
    await setOrder(id, { status: "delivered" });
    expect(await pay(1999)).toBe("changed");
    expect((await Promise.all([pay(2000), pay(2000)])).sort()).toEqual(["changed", null]);
    expect((await statsOf(a.id)).money[0]).toMatchObject({ paid: 2000, owed: 0 });

    // The order comes back after it was paid: the next commission covers it first.
    await setOrder(id, { status: "returned" });
    expect((await statsOf(a.id)).money[0]!.owed).toBe(-2000);

    const { payouts } = (await getStoreAffiliateActivity(ref, a.id))!;
    expect(await undoAffiliatePayout({ sellerId: w.b.sellerId, storeId: w.b.b1 }, a.id, payouts[0]!.id)).toBe(false);
    expect(await undoAffiliatePayout(ref, a.id, payouts[0]!.id)).toBe(true);
    expect((await statsOf(a.id)).money).toEqual([]);
  });

  it("keeps every store's affiliates to itself", async () => {
    const { addStoreAffiliate, deleteStoreAffiliate, getStoreAffiliateActivity, listStoreAffiliates, markAffiliatePaid, updateStoreAffiliate } = await load();
    const values = input();
    const a = await affiliate(values);
    for (const other of [
      { sellerId: w.b.sellerId, storeId: w.b.b1 },
      { sellerId: w.b.sellerId, storeId: ref.storeId },
      { sellerId: ref.sellerId, storeId: w.a.a2 },
    ]) {
      expect((await listStoreAffiliates(other)).some((x) => x.id === a.id)).toBe(false);
      expect(await getStoreAffiliateActivity(other, a.id)).toBeNull();
      expect(await updateStoreAffiliate(other, a.id, values, "EGP")).toBe("notFound");
      expect(await deleteStoreAffiliate(other, a.id)).toBe("notFound");
      expect(await markAffiliatePaid(other, a.id, { currency: "EGP", piastres: 1, actorUserId: other.sellerId })).toBe("notFound");
    }
    expect(await addStoreAffiliate({ sellerId: w.b.sellerId, storeId: ref.storeId }, input(), "EGP")).toBe("notFound");
    expect(await addStoreAffiliate(ref, values, "EGP")).toBe("emailTaken");
    // The same person can work with another store.
    expect(await addStoreAffiliate({ sellerId: ref.sellerId, storeId: w.a.a2 }, values, "EGP")).toBeNull();
  });

  it("deletes an affiliate only while they have no orders", async () => {
    const { deleteStoreAffiliate } = await load();
    const [fresh, busy] = [await affiliate(), await affiliate()];
    await order(busy.code);
    expect(await deleteStoreAffiliate(ref, busy.id)).toBe("hasOrders");
    expect(await deleteStoreAffiliate(ref, fresh.id)).toBeNull();
  });

  it("signs an affiliate in with the emailed code, once", async () => {
    const { affiliateSessionEmail, createAffiliateSignInCode, endAffiliateSession, signInAffiliate } = await load();
    const { email } = await affiliate();
    expect(await createAffiliateSignInCode("stranger@example.test", SECRET)).toBeNull();
    expect(await signInAffiliate(email, "123456", SECRET)).toBe("noCode");
    const sent = (await createAffiliateSignInCode(email, SECRET))!;
    expect(sent.code).toMatch(/^\d{6}$/);
    expect(await signInAffiliate(email, sent.code === "000000" ? "111111" : "000000", SECRET)).toBe("wrongCode");
    const signedIn = await signInAffiliate(email, sent.code, SECRET);
    if (typeof signedIn === "string") throw new Error(signedIn);
    expect(await affiliateSessionEmail(signedIn.token)).toBe(email);
    expect(await affiliateSessionEmail(`${signedIn.token}x`)).toBeNull();
    expect(await signInAffiliate(email, sent.code, SECRET)).toBe("noCode");
    await endAffiliateSession(signedIn.token);
    expect(await affiliateSessionEmail(signedIn.token)).toBeNull();
  });

  it("stops after five wrong codes, even sent together, and after five emails an hour", async () => {
    const { createAffiliateSignInCode, signInAffiliate } = await load();
    const { email } = await affiliate();
    const sent = (await createAffiliateSignInCode(email, SECRET))!;
    const wrong = sent.code === "000000" ? "111111" : "000000";
    const tries = await Promise.all(Array.from({ length: 8 }, () => signInAffiliate(email, wrong, SECRET)));
    expect(tries.filter((t) => t === "wrongCode")).toHaveLength(5);
    expect(await signInAffiliate(email, sent.code, SECRET)).toBe("noCode");
    for (let i = 0; i < 4; i += 1) expect(await createAffiliateSignInCode(email, SECRET)).not.toBeNull();
    expect(await createAffiliateSignInCode(email, SECRET)).toBeNull();
  });

  it("shows an affiliate their own stores and nothing about a customer", async () => {
    const { loadAffiliatePortal } = await load();
    const values = input();
    const a = await affiliate(values);
    const placed = await order(a.code);
    await affiliate();
    const portal = await loadAffiliatePortal(values.email);
    expect(portal.map((s) => s.id)).toEqual([a.id]);
    expect(portal[0]!.link).toContain(`${w.a.a1Sub}.`);
    expect(portal[0]!.recentOrders).toMatchObject([{ state: "pending", piastres: 2000, currency: "EGP" }]);
    const seen = JSON.stringify(portal);
    for (const secret of [placed.id, placed.orderNumber, buyer, "Mona", "01012345678"]) expect(seen).not.toContain(secret);
  });

  it("deletes everything with the store", async () => {
    const { db, eq, stores, storeAffiliates, markAffiliatePaid } = await load();
    const a = await affiliate();
    await setOrder((await order(a.code)).id, { status: "delivered" });
    expect(await markAffiliatePaid(ref, a.id, { currency: "EGP", piastres: 2000, actorUserId: ref.sellerId })).toBeNull();
    await db
      .transaction(async (tx) => {
        await tx.delete(storeAffiliates).where(eq(storeAffiliates.storeId, ref.storeId));
        expect(await tx.select().from(storeAffiliates).where(eq(storeAffiliates.id, a.id))).toEqual([]);
        expect(await tx.select({ id: stores.id }).from(stores).where(eq(stores.id, ref.storeId))).toHaveLength(1);
        throw new Error("rollback");
      })
      .catch((error: Error) => expect(error.message).toBe("rollback"));
  });
});
