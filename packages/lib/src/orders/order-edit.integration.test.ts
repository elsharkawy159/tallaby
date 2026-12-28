import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { OrderEditRequest } from "./order-edit.lib";

/**
 * A seller edits an order (ROADMAP.md F-188b, F-188c) on a real database:
 * stock, amounts, deposit, history, tenant isolation, and that no wallet row
 * is written. Creates and deletes its own rows. Runs only when
 * TEST_DATABASE_URL is set; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("order edits (integration)", { timeout: 120_000 }, () => {
  const sellerId = randomUUID();
  const otherSeller = randomUUID();
  const tag = sellerId.slice(0, 8);
  let storeId = "";
  let otherStore = "";
  let shirt = "";
  let mug = "";
  let foreign = "";

  const load = async () => ({
    ...(await import("@workspace/db")),
    ...(await import("./manual-order.server")),
    ...(await import("./order-edit.server")),
    ...(await import("./order-edit.lib")),
    ...(await import("./cod-deposit.server")),
    ...(await import("../store-api/orders/seller-order-actions.server")),
  });

  async function addSeller(id: string, sub: string) {
    const { db, sql } = await load();
    await db.execute(sql`INSERT INTO auth.users (id) VALUES (${id})`);
    await db.execute(sql`UPDATE users SET is_guest = false, role = 'seller' WHERE id = ${id}`);
    await db.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, support_phone, status, fee_trial_eligible)
      VALUES (${id}, ${sub}, ${sub}, ${sub}, ${sub}, 'm@example.com', '01000000000', 'approved', false)`);
    const [store] = await db.execute(sql`SELECT id FROM stores WHERE seller_id = ${id} LIMIT 1`);
    return (store as { id: string }).id;
  }

  async function addProduct(owner: string, key: string, extra: Record<string, unknown> = {}) {
    const { db, products, categories } = await load();
    const [category] = await db.select({ id: categories.id }).from(categories).limit(1);
    const [row] = await db
      .insert(products)
      .values({ sellerId: owner, categoryId: category!.id, status: "active", quantity: "10", price: 100, images: [], sku: `e-${tag}-${key}`, ...extra })
      .returning({ id: products.id });
    return row!.id;
  }

  beforeAll(async () => {
    storeId = await addSeller(sellerId, `edt-${tag}`);
    otherStore = await addSeller(otherSeller, `edo-${tag}`);
    shirt = await addProduct(sellerId, "a");
    mug = await addProduct(sellerId, "b");
    foreign = await addProduct(otherSeller, "c");
  }, 120_000);

  beforeEach(async () => {
    const { db, products, inArray } = await load();
    await db.update(products).set({ quantity: "10" }).where(inArray(products.id, [shirt, mug]));
  });

  afterAll(async () => {
    const { db, sql } = await load();
    const rows = (await db.execute(sql`SELECT id, user_id FROM orders WHERE store_id IN (${storeId}, ${otherStore})`)) as unknown as { id: string; user_id: string }[];
    for (const row of rows) await db.execute(sql`DELETE FROM orders WHERE id = ${row.id}`);
    for (const row of rows) await db.execute(sql`DELETE FROM users WHERE id = ${row.user_id} AND is_guest = true`);
    await db.execute(sql`DELETE FROM auth.users WHERE id IN (${sellerId}, ${otherSeller})`);
  }, 120_000);

  const owner = { sellerId, actorId: sellerId, canRefund: true };
  const effects = { invalidate: () => undefined };

  /** A confirmed COD order of 2 shirts (100 each) with 20 off. */
  async function place(discountEgp = 20) {
    const { createManualOrder } = await load();
    const result = await createManualOrder({ sellerId, actorId: sellerId, storeId }, {
      requestId: randomUUID(),
      lines: [{ productId: shirt, quantity: 2 }],
      customer: { name: "QA Edit", phone: `010${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}` },
      address: { state: "CAIRO", city: "Nasr City", addressLine1: "12 Abbas St" },
      discountEgp,
      payment: "cod",
      sendLink: false,
    } as never);
    if (!result.success) throw new Error(result.error);
    return result.orderId;
  }

  async function form(orderId: string): Promise<OrderEditRequest> {
    const { loadOrderEdit } = await load();
    const result = await loadOrderEdit(owner, orderId);
    if (!result.success) throw new Error(result.error);
    const { data } = result;
    return {
      orderId,
      version: data.version,
      lines: data.lines.map((line) => ({ id: line.id, quantity: line.quantity, price: line.price / 100 })),
      shipping: data.shipping / 100,
      discount: data.discount / 100,
      total: null,
      deposit: data.deposit ? { amount: data.deposit.amount / 100, received: data.deposit.status === "paid" } : null,
    };
  }

  async function save(orderId: string, change: (input: OrderEditRequest) => Partial<OrderEditRequest>, actor: Parameters<Awaited<ReturnType<typeof load>>["saveOrderEdit"]>[0] = owner) {
    const { saveOrderEdit, orderEditSchema } = await load();
    const input = await form(orderId);
    return saveOrderEdit(actor, orderEditSchema.parse({ ...input, ...change(input) }), effects);
  }

  async function read(orderId: string) {
    const { db, orders, orderItems, eq } = await load();
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
    return { order: order!, lines };
  }
  const stock = async (id: string) => {
    const { db, products, eq } = await load();
    const [row] = await db.select({ q: products.quantity }).from(products).where(eq(products.id, id));
    return Number(row!.q);
  };
  const walletRows = async () => {
    const { db, sql } = await load();
    const [row] = (await db.execute(sql`
      SELECT (SELECT count(*) FROM wallet_transactions)::int + (SELECT count(*) FROM user_wallet_transactions)::int AS n,
             (SELECT coalesce(sum(balance), 0) FROM seller_wallet)::text AS balance`)) as unknown as { n: number; balance: string }[];
    return row;
  };
  /** Lines, discounts and totals always agree. */
  const expectConsistent = ({ order, lines }: Awaited<ReturnType<typeof read>>) => {
    const n = (value: unknown) => Math.round(Number(value) * 100);
    const add = (values: number[]) => values.reduce((a, b) => a + b, 0);
    expect(n(order.subtotal)).toBe(add(lines.map((line) => n(line.subtotal))));
    expect(n(order.discountAmount)).toBe(add(order.discounts.map((line) => n(line.amount))));
    for (const line of lines) {
      expect(n(line.subtotal)).toBe(n(line.price) * line.quantity);
      expect(n(line.total)).toBe(n(line.subtotal) - n(line.discountAmount));
    }
  };

  it("changes, adds and prices products; stock follows; the fee and wallets don't move", async () => {
    const orderId = await place();
    const before = await read(orderId);
    const wallets = await walletRows();
    expect(await stock(shirt)).toBe(8);

    const result = await save(orderId, (input) => ({
      lines: [{ ...input.lines[0]!, quantity: 1, price: 90 }, { productId: mug, quantity: 3, price: 40.5 }],
      shipping: 30,
    }));
    expect(result).toEqual({ success: true, total: "221.50" });

    const after = await read(orderId);
    expectConsistent(after);
    expect(after.order.totalAmount).toBe("221.50"); // 90 + 121.50 + 30 - 20
    expect(await stock(shirt)).toBe(9);
    expect(await stock(mug)).toBe(7);
    const fee = (rows: typeof after.lines) => rows.reduce((sum, line) => sum + Math.round(Number(line.commissionAmount) * 100), 0);
    expect(fee(before.lines)).toBeGreaterThan(0);
    expect(fee(after.lines)).toBe(fee(before.lines));
    expect(after.lines.every((line) => (line.metadata as { platformFee?: unknown })?.platformFee)).toBe(true);
    // The added line is where the order is.
    expect(new Set(after.lines.map((line) => line.status))).toEqual(new Set([before.lines[0]!.status]));
    expect(await walletRows()).toEqual(wallets);

    const [edit] = (after.order.metadata as { priceEdits: { previousTotal: string; newTotal: string; before: { lines: unknown[] } }[] }).priceEdits;
    expect(edit).toMatchObject({ previousTotal: before.order.totalAmount, newTotal: "221.50", by: sellerId });
    expect(edit!.before.lines).toHaveLength(1);

    // Removing the mug puts its three back.
    expect((await save(orderId, (input) => ({ lines: input.lines.filter((_, i) => i === 0) }))).success).toBe(true);
    expect(await stock(mug)).toBe(10);
  });

  it("then cancels with the edited quantities", async () => {
    const { runSellerOrderAction } = await load();
    const orderId = await place();
    await save(orderId, (input) => ({ lines: [{ ...input.lines[0]!, quantity: 5 }] }));
    expect(await stock(shirt)).toBe(5);
    await runSellerOrderAction(sellerId, orderId, "cancel", undefined, { ...effects, after: () => undefined });
    expect(await stock(shirt)).toBe(10);
    // Cancelled: its items are on the shelf, so an edit moves no stock.
    expect((await save(orderId, (input) => ({ lines: [{ ...input.lines[0]!, quantity: 1 }] }))).success).toBe(true);
    expect(await stock(shirt)).toBe(10);
  });

  it("takes a typed total, above or below the sum", async () => {
    const orderId = await place(0);
    expect(await save(orderId, () => ({ shipping: 50, total: 200 }))).toEqual({ success: true, total: "200.00" });
    let row = await read(orderId);
    expectConsistent(row);
    expect(row.order.discountAmount).toBe("50.00");
    expect(await save(orderId, () => ({ total: 230 }))).toEqual({ success: true, total: "230.00" });
    row = await read(orderId);
    expectConsistent(row);
    const { loadOrderEdit } = await load();
    const loaded = await loadOrderEdit(owner, orderId);
    expect(loaded.success && loaded.data.typedTotal).toBe(23_000);
    expect(loaded.success && loaded.data.edits).toHaveLength(2);
  });

  it("changes nothing when there isn't enough stock", async () => {
    const orderId = await place();
    const before = await read(orderId);
    const result = await save(orderId, (input) => ({ lines: [{ ...input.lines[0]!, quantity: 1 }, { productId: mug, quantity: 11, price: 1 }] }));
    expect(result).toMatchObject({ success: false, error: "insufficientStock" });
    expect(await stock(shirt)).toBe(8);
    expect(await stock(mug)).toBe(10);
    expect(await read(orderId)).toEqual(before);
  });

  it("adds, receives and removes a deposit", async () => {
    const orderId = await place();
    const wallets = await walletRows();
    expect((await save(orderId, () => ({ deposit: { amount: 50, received: false } }))).success).toBe(true);
    let { order } = await read(orderId);
    expect(order).toMatchObject({ depositAmount: "50.00", depositStatus: "awaiting", depositPercent: null });
    expect((order.metadata as { deposit?: { transfers: unknown[] } }).deposit?.transfers).toEqual([]);

    expect((await save(orderId, () => ({ deposit: { amount: 60, received: true } }))).success).toBe(true);
    ({ order } = await read(orderId));
    expect(order).toMatchObject({ depositAmount: "60.00", depositStatus: "paid" });
    expect(order.depositPaidAt).not.toBeNull();

    expect(await save(orderId, () => ({ deposit: { amount: 9_999, received: true } }))).toMatchObject({ error: "depositAboveTotal" });
    expect((await save(orderId, () => ({ deposit: null }))).success).toBe(true);
    ({ order } = await read(orderId));
    expect(order).toMatchObject({ depositAmount: null, depositStatus: null, depositPaidAt: null });
    expect(await walletRows()).toEqual(wallets);
  });

  it("gives a deposit asked for late its own 48 hours", async () => {
    const { db, orders, eq, expireUnpaidDeposits } = await load();
    const orderId = await place();
    await save(orderId, () => ({ deposit: { amount: 50, received: false } }));
    await db.update(orders).set({ createdAt: new Date(Date.now() - 100 * 3_600_000).toISOString() }).where(eq(orders.id, orderId));
    await expireUnpaidDeposits();
    expect((await read(orderId)).order.status).toBe("confirmed");
    await expireUnpaidDeposits(new Date(Date.now() + 49 * 3_600_000));
    expect((await read(orderId)).order.status).toBe("cancelled");
  });

  it("takes a variant's stock, needs a variant chosen, and leaves an uncounted one alone", async () => {
    const { db, productVariants, eq } = await load();
    const cap = await addProduct(sellerId, `v-${randomUUID().slice(0, 6)}`);
    const variants = await db
      .insert(productVariants)
      .values([
        { productId: cap, title: "Red", sku: `r-${cap.slice(0, 8)}`, price: 70, stock: 4 },
        { productId: cap, title: "Blue", sku: `b-${cap.slice(0, 8)}`, price: 70, stock: null },
      ] as never)
      .returning({ id: productVariants.id });
    const [red, blue] = variants.map((row) => row.id);
    const redStock = async () => (await db.select({ stock: productVariants.stock }).from(productVariants).where(eq(productVariants.id, red!)))[0]!.stock;
    const orderId = await place();
    expect(await save(orderId, (input) => ({ lines: [...input.lines, { productId: cap, quantity: 1, price: 70 }] }))).toMatchObject({ error: "productUnavailable" });
    expect(await save(orderId, (input) => ({ lines: [...input.lines, { productId: mug, variantId: red, quantity: 1, price: 70 }] }))).toMatchObject({ error: "productUnavailable" });
    const added = await save(orderId, (input) => ({
      lines: [...input.lines, { productId: cap, variantId: red, quantity: 3, price: 70 }, { productId: cap, variantId: blue, quantity: 2, price: 70 }],
    }));
    expect(added.success).toBe(true);
    expect(Number(await redStock())).toBe(1);
    expect((await save(orderId, (input) => ({ lines: [input.lines[0]!] }))).success).toBe(true);
    expect(Number(await redStock())).toBe(4);
  });

  it("keeps a returned line's quantity, but lets its price change", async () => {
    const { db, orderItems, eq } = await load();
    const orderId = await place();
    await db.update(orderItems).set({ isReturned: true }).where(eq(orderItems.orderId, orderId));
    expect(await save(orderId, (input) => ({ lines: [{ ...input.lines[0]!, quantity: 1 }] }))).toMatchObject({ error: "lineLocked" });
    expect(await save(orderId, () => ({ lines: [{ productId: mug, quantity: 1, price: 5 }] }))).toMatchObject({ error: "lineLocked" });
    expect((await save(orderId, (input) => ({ lines: [{ ...input.lines[0]!, price: 80 }] }))).success).toBe(true);
  });

  it("lets only one of two saves at the same moment through", async () => {
    const { saveOrderEdit, orderEditSchema } = await load();
    const orderId = await place();
    const input = orderEditSchema.parse({ ...(await form(orderId)), shipping: 15 });
    const results = await Promise.all([saveOrderEdit(owner, input, effects), saveOrderEdit(owner, input, effects)]);
    expect(results.filter((result) => result.success)).toHaveLength(1);
    expect(results.find((result) => !result.success)).toMatchObject({ error: "changed" });
  });

  it("refuses another seller, another store, foreign products and foreign lines", async () => {
    const { loadOrderEdit } = await load();
    const orderId = await place();
    const other = await place();
    const otherLine = (await read(other)).lines[0]!.id;
    const before = await read(orderId);
    const intruder = { sellerId: otherSeller, actorId: otherSeller, canRefund: true };
    expect(await loadOrderEdit(intruder, orderId)).toEqual({ success: false, error: "notFound" });
    expect(await save(orderId, () => ({ shipping: 1 }), intruder)).toEqual({ success: false, error: "notFound" });
    expect(await save(orderId, () => ({ shipping: 1 }), { ...owner, storeId: otherStore })).toEqual({ success: false, error: "notFound" });
    expect(await save(orderId, () => ({ lines: [{ productId: foreign, quantity: 1, price: 1 }] }))).toMatchObject({ error: "productUnavailable" });
    expect(await save(orderId, () => ({ lines: [{ id: otherLine, quantity: 1, price: 1 }] }))).toMatchObject({ error: "changed" });
    expect(await read(orderId)).toEqual(before);
  });

  it("refuses an old form, and staff who can't handle money", async () => {
    const { saveOrderEdit, orderEditSchema, db, orders, eq } = await load();
    const orderId = await place();
    const old = orderEditSchema.parse(await form(orderId));
    expect((await save(orderId, () => ({ shipping: 10 }))).success).toBe(true);
    expect(await saveOrderEdit(owner, old, effects)).toEqual({ success: false, error: "changed" });

    const staff = { ...owner, actorId: randomUUID(), storeId, canRefund: false };
    expect(await save(orderId, () => ({ deposit: { amount: 10, received: true } }), staff)).toEqual({ success: false, error: "forbidden" });
    expect((await save(orderId, () => ({ shipping: 20 }), staff)).success).toBe(true);
    await db.update(orders).set({ paymentStatus: "paid" }).where(eq(orders.id, orderId));
    expect(await save(orderId, () => ({ shipping: 30 }), staff)).toEqual({ success: false, error: "forbidden" });
    expect((await save(orderId, () => ({ shipping: 30 }))).success).toBe(true);
  });

  it("follows the customer-paid online fee until the order is paid", async () => {
    const { db, orders, eq } = await load();
    const orderId = await place(0);
    const { order } = await read(orderId);
    await db
      .update(orders)
      .set({
        paymentMethod: "online_payment",
        paymentFeeAmount: "6.00",
        totalAmount: (Number(order.totalAmount) + 6).toFixed(2),
        metadata: { ...(order.metadata as object), tallabyPay: { feeBps: 300, holdDays: 7, termsVersion: "t", feePayer: "customer", customerFeePiastres: 600 } },
      })
      .where(eq(orders.id, orderId));
    expect(await save(orderId, () => ({ shipping: 100 }))).toEqual({ success: true, total: "309.00" });
    let row = await read(orderId);
    expect(row.order.paymentFeeAmount).toBe("9.00");
    expect((row.order.metadata as { tallabyPay: { customerFeePiastres: number } }).tallabyPay.customerFeePiastres).toBe(900);
    await db.update(orders).set({ paymentStatus: "paid" }).where(eq(orders.id, orderId));
    expect(await save(orderId, () => ({ shipping: 0 }))).toEqual({ success: true, total: "209.00" });
    row = await read(orderId);
    expect(row.order.paymentFeeAmount).toBe("9.00");
  });
});
