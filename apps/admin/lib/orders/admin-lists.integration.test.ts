import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../../packages/db/src/testing/auth-users";

/**
 * The SQL behind Admin's Orders, Pending carts, Coupons and Payments pages, run on
 * a real Postgres (F-156, docs/ops/test-database.md). Only the session is stubbed.
 * Totals are compared with a reading taken before the seed; lists are narrowed to
 * this run's rows. Skipped without TEST_DATABASE_URL; deletes its own rows.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const session = vi.hoisted(() => ({ id: "", role: "admin" }));
vi.mock("@/supabase/server", () => ({
  createClient: async () => {
    const profile = {
      select: () => profile,
      eq: () => profile,
      single: async () => ({ data: { ...session, isVerified: true }, error: null }),
    };
    return {
      auth: { getUser: async () => ({ data: { user: { id: session.id } }, error: null }) },
      from: () => profile,
    };
  },
}));

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

describe.skipIf(!TEST_DATABASE_URL)("admin lists (integration)", { timeout: 60_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const admin = randomUUID();
  const buyer = randomUUID();
  const guest = randomUUID();
  const seller = randomUUID();
  /** Tallaby's own test account: seller@tallaby.com. */
  const internal = randomUUID();
  const users = [admin, buyer, guest, seller, internal];
  const guestPhone = `010${String(parseInt(run.slice(0, 7), 16)).padStart(8, "0").slice(0, 8)}`;
  const guestEmail = `guest_${guest}@temp.local`;
  const categoryId = randomUUID();
  const productId = randomUUID();
  const number = (key: string) => `LST${run}${key}`.toUpperCase();
  let storeId: string;

  let d: typeof import("@workspace/db");
  let list: typeof import("@/actions/orders-list");
  let orderActions: typeof import("@/actions/orders");
  let cartActions: typeof import("@/actions/pending-carts");
  let couponActions: typeof import("@/actions/coupons");
  let customerList: typeof import("@/actions/customers-list");
  let lib: typeof import("@workspace/lib/admin/server");
  let parse: typeof import("@/app/(dashboard)/orders/orders.params").parseOrdersParams;

  const readTotals = async () => {
    const stats = await orderActions.getOrderStats();
    const carts = await cartActions.getPendingCartStats();
    const coupons = await couponActions.getAdminCoupons();
    const customers = await customerList.getCustomerListStats();
    if (!stats.success || !carts.success || !carts.data || !coupons.success || !customers.success) throw new Error("a total failed");
    return { orders: stats.data, carts: carts.data, coupons: coupons.stats, customers: customers.data, topUps: (await lib.getPaymentsOverviewForAdmin()).topUps };
  };
  let before: Awaited<ReturnType<typeof readTotals>>;
  let after: Awaited<ReturnType<typeof readTotals>>;

  /** The order keys (A, B…) a URL shows, in order. Always narrowed to this run. */
  const ordersOf = async (params: Record<string, string> = {}) => {
    const result = await list.getAdminOrders(parse({ search: `LST${run}`, ...params }));
    if (!result.success) throw new Error(result.error);
    return { ...result, keys: result.data.map((row) => row.orderNumber.at(-1)!) };
  };
  const sorted = async (params: Record<string, string>) => (await ordersOf(params)).keys.sort().join("");

  const seed = async () => {
    await d.db.insert(d.users).values([
      { id: admin, isGuest: false, role: "admin", isVerified: true },
      { id: buyer, isGuest: false, role: "customer", fullName: `Buyer ${run}`, email: `buyer-${run}@example.test`, phone: "+201200000000" },
      { id: guest, isGuest: true, role: "customer", fullName: "Guest User", email: guestEmail },
      { id: seller, isGuest: false, role: "seller", email: `lists-${run}@example.test` },
      { id: internal, isGuest: false, role: "seller", email: "seller@tallaby.com" },
    ]);
    await d.db.insert(d.sellers).values(
      [seller, internal].map((id, index) => ({
        id,
        businessName: `Lists ${run} ${index}`,
        displayName: `Lists ${run} ${index}`,
        slug: `lists-${run}-${index}`,
        subdomain: `lists-${run}-${index}`,
        supportEmail: "lists@example.test",
        status: "approved" as const,
      })),
    );
    // The database makes each seller's first store itself (0050).
    const [store] = await d.db.select({ id: d.stores.id }).from(d.stores).where(d.eq(d.stores.sellerId, seller));
    storeId = store!.id;
    await d.db.insert(d.categories).values({ id: categoryId, name: `Lists ${run}`, slug: `lists-${run}`, level: 1 });
    await d.db.insert(d.products).values({
      id: productId, categoryId, sellerId: seller, storeId, status: "active", images: ["p/a.jpg"], quantity: "50",
      price: { base: 100, list: 100, final: 100 },
    });
    await d.db.insert(d.productTranslations).values({ productId, locale: "en", title: "Red mug", slug: `red-mug-${run}` });

    const [address] = await d.db
      .insert(d.userAddresses)
      .values({ userId: guest, fullName: `منى ${run}`, phone: guestPhone, addressLine1: "1 Street", city: "Cairo", state: "Cairo", postalCode: "11511" })
      .returning({ id: d.userAddresses.id });

    const order = (key: string, amount: string, values: Partial<typeof d.orders.$inferInsert>) => ({
      orderNumber: number(key), userId: buyer, subtotal: amount, totalAmount: amount, ...values,
    });
    const placed = await d.db
      .insert(d.orders)
      .values([
        // A guest's cash order in the store: counts.
        order("A", "50.00", { userId: guest, storeId, shippingAddressId: address!.id, orderSource: "storefront", paymentMethod: "cash_on_delivery", status: "pending", createdAt: "2026-01-10T10:00:00Z" }),
        // Online, paid: counts. Online, unpaid: doesn't.
        order("B", "100.00", { storeId, orderSource: "storefront", paymentMethod: "online_payment", status: "payment_processing", paymentStatus: "paid", createdAt: "2026-01-11T10:00:00Z" }),
        order("C", "1000.00", { storeId, orderSource: "storefront", paymentMethod: "online_payment", status: "payment_processing", createdAt: "2026-01-12T10:00:00Z" }),
        order("D", "700.00", { paymentMethod: "instapay", status: "cancelled", paymentStatus: "failed", createdAt: "2026-01-13T10:00:00Z" }),
        order("E", "500.00", { storeId, paymentMethod: "instapay", status: "delivered", isTest: true, createdAt: "2026-01-14T10:00:00Z" }),
        order("F", "300.00", { paymentMethod: "vodafone_cash", status: "refunded", paymentStatus: "refunded", createdAt: "2026-01-15T10:00:00Z" }),
        order("G", "400.00", { paymentMethod: "vodafone_cash", status: "returned", createdAt: "2026-01-16T10:00:00Z" }),
        // Counts as an order, not as EGP.
        order("H", "90.00", { currency: "SAR", paymentMethod: "cash", orderSource: "external", status: "confirmed", createdAt: "2026-01-17T10:00:00Z" }),
      ])
      .returning({ id: d.orders.id, orderNumber: d.orders.orderNumber });
    const line = (key: string, quantity: number) => ({
      orderId: placed.find((row) => row.orderNumber === number(key))!.id,
      productId, sellerId: seller, sku: `L-${run}`, productName: "Red mug", quantity, price: "10.00", subtotal: "10.00", total: "10.00",
      commissionAmount: "0", commissionRate: 0, sellerEarning: "10.00",
    });
    await d.db.insert(d.orderItems).values([line("A", 2), line("A", 3), line("H", 1)]);

    // An old store cart with items, a reminded one, and an empty marketplace cart.
    const carts = await d.db
      .insert(d.carts)
      .values([
        { userId: guest, storeId, status: "active" as const, lastActivity: daysAgo(10), createdAt: daysAgo(12) },
        { userId: buyer, storeId, status: "active" as const, lastActivity: daysAgo(1), createdAt: daysAgo(11), reminderSentAt: daysAgo(1), reminderSentBy: admin },
        { userId: buyer, status: "active" as const, lastActivity: daysAgo(20), createdAt: daysAgo(20) },
      ])
      .returning({ id: d.carts.id });
    await d.db.insert(d.cartItems).values([
      { cartId: carts[0]!.id, productId, sellerId: seller, quantity: 3, price: "20.50" },
      { cartId: carts[1]!.id, productId, sellerId: seller, quantity: 1, price: "10.00" },
    ]);

    const coupon = (key: string, values: Partial<typeof d.coupons.$inferInsert> = {}) => ({
      code: `${key}${run}`.toUpperCase(), name: `Coupon ${run}`, discountType: "percentage" as const, discountValue: "10.00",
      startsAt: daysAgo(5), expiresAt: daysAgo(-5), isActive: true, ...values,
    });
    const coupons = await d.db
      .insert(d.coupons)
      .values([
        coupon("ON", { usageCount: 4 }),
        coupon("SOON", { startsAt: daysAgo(-2), discountType: "free_shipping", discountValue: "0" }),
        coupon("OLD", { expiresAt: daysAgo(1), discountType: "fixed_amount", discountValue: "25.00" }),
        coupon("OFF", { isActive: false }),
        coupon("SELL", { sellerId: seller, usageCount: 2 }),
        coupon("AFF"),
      ])
      .returning({ id: d.coupons.id, code: d.coupons.code });
    const couponId = (key: string) => coupons.find((row) => row.code.startsWith(key))!.id;
    await d.db.insert(d.affiliates).values({ userId: buyer, couponId: couponId("AFF") });
    await d.db.insert(d.couponUsage).values({ couponId: couponId("SELL"), userId: buyer, orderId: placed[0]!.id, discountAmount: "12.50" });

    const topUp = (sellerId: string, amount: string, provider: string) => ({ sellerId, amount, provider, status: "succeeded" as const });
    await d.db.insert(d.sellerWalletTopUps).values([topUp(seller, "200.00", "paymob"), topUp(internal, "900.00", "paymob")]);
  };

  beforeAll(async () => {
    d = await import("@workspace/db");
    list = await import("@/actions/orders-list");
    orderActions = await import("@/actions/orders");
    cartActions = await import("@/actions/pending-carts");
    couponActions = await import("@/actions/coupons");
    customerList = await import("@/actions/customers-list");
    lib = await import("@workspace/lib/admin/server");
    ({ parseOrdersParams: parse } = await import("@/app/(dashboard)/orders/orders.params"));

    // Supabase has this column; the local stand-in may not.
    await d.db.execute(d.sql`ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS last_sign_in_at timestamptz`);
    await createAuthUsers(...users);
    // As a real sign-up stores them: the database copies these back to the user at every sign-in (handle_user_update).
    const signUp = JSON.stringify({ full_name: `Buyer ${run}`, phone: "+201200000000" });
    await d.db.execute(d.sql`UPDATE auth.users SET raw_user_meta_data = ${signUp}::jsonb WHERE id = ${buyer}`);
    session.id = admin;
    before = await readTotals();
    await seed();
    after = await readTotals();
    // Loading the actions for real takes a while.
  }, 180_000);

  afterAll(async () => {
    if (!d) return;
    await d.db.delete(d.orders).where(d.inArray(d.orders.userId, [buyer, guest]));
    await d.db.delete(d.carts).where(d.inArray(d.carts.userId, [buyer, guest]));
    await d.db.delete(d.affiliates).where(d.eq(d.affiliates.userId, buyer));
    await d.db.delete(d.coupons).where(d.eq(d.coupons.name, `Coupon ${run}`));
    await d.db.delete(d.products).where(d.eq(d.products.sellerId, seller));
    await d.db.delete(d.categories).where(d.eq(d.categories.id, categoryId));
  }, 120_000);

  beforeEach(() => {
    session.role = "admin";
  });

  describe("orders", () => {
    it("filters by status, payment, method, source and day", async () => {
      expect(await sorted({})).toBe("ABCDEFGH");
      expect(await sorted({ status: "pending,payment_processing" })).toBe("ABC");
      expect(await sorted({ status: "refund_requested,refunded,returned" })).toBe("FG");
      expect(await sorted({ paymentStatus: "paid,failed" })).toBe("BD");
      expect(await sorted({ paymentMethod: "instapay" })).toBe("DE");
      expect(await sorted({ source: "external" })).toBe("H");
      expect(await sorted({ source: "storefront" })).toBe("ABC");
      expect(await sorted({ createdFrom: "2026-01-11", createdTo: "2026-01-12" })).toBe("BC");
      expect(await sorted({ status: "payment_processing", paymentStatus: "pending" })).toBe("C");
    });

    it("filters by seller, store and customer", async () => {
      expect(await sorted({ seller })).toBe("AH");
      expect(await sorted({ store: storeId })).toBe("ABCE");
      expect(await sorted({ customer: guest })).toBe("A");
      expect(await sorted({ customer: "not-an-id" })).toBe("ABCDEFGH");
    });

    it("finds a guest by the phone and name on the address, and a customer by the account", async () => {
      for (const search of [guestPhone, guestPhone.slice(3), `منى ${run}`]) expect((await ordersOf({ search })).keys, search).toEqual(["A"]);
      expect((await ordersOf({ search: `buyer-${run}@example.test` })).totalCount).toBe(7);
      const { data } = await ordersOf({ status: "cancelled" });
      expect((await ordersOf({ search: data[0]!.id })).keys).toEqual(["D"]);
    });

    it("returns what the row shows", async () => {
      const [row] = (await ordersOf({ status: "pending" })).data;
      expect(row).toMatchObject({
        totalAmount: 50, itemsCount: 5, isTest: false, store: { id: storeId },
        user: { id: guest, isGuest: true, email: guestEmail }, address: { fullName: `منى ${run}`, phone: guestPhone },
      });
      const [marketplace] = (await ordersOf({ status: "cancelled" })).data;
      expect(marketplace).toMatchObject({ store: undefined, address: undefined, itemsCount: 0 });
    });

    it("sorts and pages", async () => {
      const keys = async (params: Record<string, string>) => (await ordersOf(params)).keys.join("");
      expect(await keys({})).toBe("HGFEDCBA");
      expect(await keys({ sort: "createdAt.asc" })).toBe("ABCDEFGH");
      expect(await keys({ sort: "totalAmount.desc" })).toBe("CDEGFBHA");
      expect(await keys({ sort: "orderNumber.asc" })).toBe("ABCDEFGH");
      const second = await ordersOf({ sort: "orderNumber.asc", pageSize: "3", page: "2" });
      expect(second.keys.join("")).toBe("DEF");
      expect(second.totalCount).toBe(8);
    });

    it("counts every order, and adds up only the EGP ones that are sales", () => {
      const count = (stats: typeof after.orders, status?: string) =>
        stats.byStatus.filter((row) => !status || row.status === status).reduce((sum, row) => sum + row.count, 0);
      expect(count(after.orders) - count(before.orders)).toBe(8);
      expect(count(after.orders, "payment_processing") - count(before.orders, "payment_processing")).toBe(2);
      expect(after.orders.revenue - before.orders.revenue).toBeCloseTo(150);
    });

    it("lists the payment methods in use", async () => {
      const { data } = await list.getOrderPaymentMethods();
      expect(data).toEqual(expect.arrayContaining(["cash", "cash_on_delivery", "instapay", "online_payment", "vodafone_cash"]));
    });

    it("exports every order, without a guest's made-up email in the file", async () => {
      const { ordersCsv } = await import("@/app/(dashboard)/orders/orders.lib");
      const result = await orderActions.exportOrders("csv");
      const rows = (result.data ?? []).filter((row) => row["Order Number"].startsWith(number("")));
      expect(rows).toHaveLength(8);
      expect(rows.find((row) => row["Order Number"] === number("A"))).toMatchObject({ "Total Amount": "50.00", "Items Count": 5 });
      const csv = ordersCsv(rows);
      expect(csv).toContain(`buyer-${run}@example.test`);
      expect(csv).not.toContain("@temp.local");
    });
  });

  it("order page: reads the money and the admin changes of that order only, for an admin", async () => {
    const { getOrderAudit, getOrderMoney } = await import("@/app/(dashboard)/orders/[id]/order-detail.server");
    const { data } = await ordersOf();
    const idOf = (key: string) => data.find((row) => row.orderNumber === number(key))!.id;
    await d.db.insert(d.refunds).values({ orderId: idOf("F"), amount: "300.00", reason: "Broken", refundMethod: "wallet" });
    expect(await getOrderMoney(idOf("F"))).toMatchObject({ wallet: [], sales: [], refunds: [{ amount: "300.00", reason: "Broken" }] });
    expect(await getOrderMoney(idOf("A"))).toEqual({ wallet: [], sales: [], refunds: [] });
    expect(await getOrderAudit(idOf("A"))).toEqual([]);
    session.role = "customer";
    await expect(getOrderMoney(idOf("F"))).rejects.toThrow("Insufficient permissions");
    await expect(getOrderAudit(idOf("F"))).rejects.toThrow("Insufficient permissions");
  });

  describe("what a customer spent", () => {
    const listed = async (id: string, query: Parameters<typeof customerList.getAdminCustomers>[0] = {}) => {
      const result = await customerList.getAdminCustomers({ limit: 100, account: "all", ...query });
      if (!result.success) throw new Error(result.error);
      return result.data.find((row) => row.id === id);
    };

    it("is the same on the list and the customer page: sales only, though every order is counted", async () => {
      const { getCustomerById } = await import("@/actions/customers");
      // The buyer also has unpaid online, cancelled, refunded, test and foreign orders, over 1,000 EGP together.
      for (const [id, orders, spent] of [[buyer, 7, 100], [guest, 1, 50]] as const) {
        expect(await listed(id)).toMatchObject({ totalOrders: orders, totalSpent: spent, averageOrder: spent });
        expect((await getCustomerById(id)).data?.stats).toEqual({ totalOrders: orders, totalSpent: spent, averageOrderValue: spent });
      }
      const nobody = await getCustomerById(admin);
      expect(nobody.data?.stats).toEqual({ totalOrders: 0, totalSpent: 0, averageOrderValue: 0 });
    });

    it("decides who is high value, in the view, its count and the cards", async () => {
      expect(await listed(buyer, { view: "high-value" })).toBeUndefined();
      expect(after.customers.counts.all.highValue).toBe(before.customers.counts.all.highValue);
      const { averageSpendPerCustomer: average, spenders } = after.customers;
      expect(spenders - before.customers.spenders).toBe(2);
      expect(average * spenders - before.customers.averageSpendPerCustomer * before.customers.spenders).toBeCloseTo(150);

      const [paid] = await d.db.select({ id: d.orders.id }).from(d.orders).where(d.eq(d.orders.orderNumber, number("C")));
      await d.db.update(d.orders).set({ paymentStatus: "paid" }).where(d.eq(d.orders.id, paid!.id));
      expect(await listed(buyer, { view: "high-value" })).toMatchObject({ totalSpent: 1100, averageOrder: 550 });
      const now = await customerList.getCustomerListStats();
      expect(now.success && now.data.counts.all.highValue).toBe(before.customers.counts.all.highValue + 1);
      await d.db.update(d.orders).set({ paymentStatus: "pending" }).where(d.eq(d.orders.id, paid!.id));
    });
  });

  it("customers: the last sign-in is Supabase Auth's, on the list and the customer page", async () => {
    const at = "2026-12-01T10:00:00.000Z";
    await d.db.execute(d.sql`UPDATE auth.users SET last_sign_in_at = ${at} WHERE id = ${buyer}`);
    // The old column is ignored.
    await d.db.execute(d.sql`UPDATE users SET last_login_at = '2020-01-01' WHERE id = ${buyer}`);
    const list = async (desc: boolean) => {
      const result = await customerList.getAdminCustomers({ limit: 100, account: "all", search: run, sort: { id: "lastLoginAt", desc } });
      if (!result.success) throw new Error(result.error);
      return result.data;
    };
    expect((await list(true)).find((row) => row.id === buyer)?.lastSignIn).toEqual({ state: "known", at });
    expect((await list(true)).find((row) => row.id === guest)?.lastSignIn ?? { state: "never" }).toEqual({ state: "never" });
    expect((await list(true))[0]!.id).toBe(buyer);
    const { getLastSignIn } = await import("@/app/(dashboard)/sellers/[id]/seller-facts.server");
    expect(await getLastSignIn(buyer)).toEqual({ state: "known", at });
    expect(await getLastSignIn(guest)).toEqual({ state: "never" });
  });

  it("seller page: money, buyers and best sellers follow the shared rule for sales", async () => {
    const { getSellerDetail } = await import("@/app/(dashboard)/sellers/sellers.server");
    const { data } = await ordersOf();
    const line = (key: string, values: Partial<typeof d.orderItems.$inferInsert> = {}) => ({
      orderId: data.find((row) => row.orderNumber === number(key))!.id,
      productId, sellerId: seller, sku: `L-${run}`, productName: "Red mug", quantity: 1, price: "10.00", subtotal: "10.00", total: "10.00",
      commissionAmount: "1.00", commissionRate: 0.1, sellerEarning: "9.00", ...values,
    });
    // Paid online counts; unpaid online, cancelled, test, refunded, returned, and one cancelled item don't.
    const added = await d.db
      .insert(d.orderItems)
      .values([line("B"), line("C"), line("D"), line("E"), line("F"), line("G"), line("B", { status: "cancelled" })])
      .returning({ id: d.orderItems.id });
    const { data: detail } = await getSellerDetail(seller);
    await d.db.delete(d.orderItems).where(d.inArray(d.orderItems.id, added.map((row) => row.id)));

    // A (2 + 3 items) and B in EGP, H in SAR.
    expect(detail?.sales).toMatchObject({
      orders: 8, salesOrders: 3, customers: 2, itemsSold: 7, grossSales: 30, averageOrderValue: 15, commission: 1, earnings: 29,
    });
    expect(detail?.topCustomers).toMatchObject([{ id: guest, orders: 1, totalSpent: 20 }, { id: buyer, orders: 1, totalSpent: 10 }]);
    expect(detail?.topProducts).toMatchObject([{ productId, unitsSold: 6, revenue: 30 }]);
  });

  describe("pending carts", () => {
    const carts = async (query: Parameters<typeof cartActions.getPendingCarts>[0] = {}) => {
      const result = await cartActions.getPendingCarts({ limit: 100, ...query });
      if (!result.success) throw new Error(result.error);
      return (result.data ?? []).filter((cart) => cart.userId === buyer || cart.userId === guest);
    };

    it("filters by view, store, reminder, customer and search", async () => {
      expect(await carts()).toHaveLength(3);
      expect(await carts({ view: "with-items" })).toHaveLength(2);
      expect((await carts({ view: "abandoned" })).map((cart) => cart.userId)).toEqual([guest]);
      expect(await carts({ source: ["marketplace"] })).toHaveLength(1);
      expect(await carts({ source: ["store"] })).toHaveLength(2);
      expect(await carts({ reminder: ["reminded"] })).toHaveLength(1);
      expect((await carts({ customer: ["guest"] })).map((cart) => cart.userId)).toEqual([guest]);
      expect(await carts({ marketing: ["opted-in"] })).toHaveLength((await carts()).filter((cart) => cart.user?.receiveMarketingEmails).length);
      expect(await carts({ search: `Buyer ${run}` })).toHaveLength(2);
    });

    it("names a guest from the cart's checkout, else the address, and finds them by it", async () => {
      const { getCustomerName, getCartContactPhone, getContactEmail } = await import("@/app/(dashboard)/pending-carts/pending-carts.lib");
      const [cart] = await carts({ customer: ["guest"] });
      const shown = (row: typeof cart) => [getCustomerName(row!), getCartContactPhone(row!), getContactEmail(row!)];
      expect(shown(cart)).toEqual([`منى ${run}`, guestPhone, null]);
      expect((await carts({ search: `منى ${run}` })).map((row) => row.id)).toEqual([cart!.id]);

      await d.db.insert(d.storeCheckoutLeads).values({ storeId, sellerId: seller, cartId: cart!.id, fullName: `هدى ${run}`, phone: "01099999999" });
      const [again] = await carts({ customer: ["guest"] });
      expect(shown(again)).toEqual([`هدى ${run}`, "01099999999", null]);
      expect((await cartActions.getPendingCartById(cart!.id)).data).toMatchObject({ fallbackName: `هدى ${run}`, fallbackPhone: "01099999999" });
      await d.db.delete(d.storeCheckoutLeads).where(d.eq(d.storeCheckoutLeads.cartId, cart!.id));

      const nobody = { ...cart!, fallbackName: null, fallbackPhone: null };
      expect(shown(nobody)).toEqual(["Guest", null, null]);
    });

    it("sorts by value and activity, and opens one cart with its items", async () => {
      const byValue = await carts({ sort: { id: "totalValue", desc: true } });
      expect(byValue.map((cart) => cart.totalValue)).toEqual([61.5, 10, 0]);
      expect(byValue[0]).toMatchObject({ itemCount: 3, isAbandoned: true, store: { id: storeId } });
      expect((await carts({ sort: { id: "lastActivity", desc: false } })).map((cart) => cart.itemCount)).toEqual([0, 3, 1]);
      const detail = await cartActions.getPendingCartById(byValue[0]!.id);
      expect(detail.data).toMatchObject({ fallbackPhone: guestPhone, totalValue: 61.5, items: [{ productTitle: "Red mug", quantity: 3 }] });
    });

    it("counts them", () => {
      const added = (key: keyof typeof after.carts) => after.carts[key] - before.carts[key];
      expect([added("activeCarts"), added("withItems"), added("abandoned"), added("reminded")]).toEqual([3, 2, 1, 1]);
      expect(added("cartValue")).toBeCloseTo(71.5);
    });
  });

  describe("coupons", () => {
    const codes = async (query: Parameters<typeof couponActions.getAdminCoupons>[0] = {}) => {
      const result = await couponActions.getAdminCoupons({ search: run, ...query });
      if (!result.success) throw new Error(result.error);
      return result.data.map((row) => row.code.replace(run.toUpperCase(), ""));
    };

    it("lists only platform coupons, by state and type", async () => {
      expect((await codes()).sort()).toEqual(["OFF", "OLD", "ON", "SOON"]);
      for (const [state, code] of [["active", "ON"], ["scheduled", "SOON"], ["expired", "OLD"], ["inactive", "OFF"]] as const) {
        expect(await codes({ state: [state] }), state).toEqual([code]);
      }
      expect(await codes({ type: ["fixed_amount"] })).toEqual(["OLD"]);
      expect(await codes({ sort: { id: "code", desc: false } })).toEqual(["OFF", "OLD", "ON", "SOON"]);
      const added = (key: keyof typeof after.coupons) => after.coupons[key] - before.coupons[key];
      expect([added("active"), added("scheduled"), added("expired"), added("redemptions")]).toEqual([1, 1, 1, 4]);
    });

    it("lists seller coupons flat and by seller, and affiliate coupons", async () => {
      const input = { q: run, state: null, sellerId: null, page: 1 };
      const flat = await lib.listCouponsForAdmin({ ...input, scope: "seller" });
      expect(flat.rows).toMatchObject([{ sellerId: seller, discountGiven: "12.50", usageCount: 2 }]);
      expect(flat.total).toBe(1);
      // On the seller's page the numbers count that seller; on the Coupons page, everyone.
      const own = await lib.listCouponsForAdmin({ ...input, scope: "seller", sellerId: seller, sellerStats: true });
      expect(own.stats).toEqual({ total: 1, active: 1, sellers: 1, redemptions: 2 });
      const everyone = await lib.listCouponsForAdmin({ ...input, scope: "seller", sellerId: seller });
      expect(everyone.stats).toEqual(flat.stats);
      const none = await lib.listCouponsForAdmin({ ...input, scope: "seller", sellerId: internal, sellerStats: true });
      expect(none.stats).toEqual({ total: 0, active: 0, sellers: 0, redemptions: 0 });
      const grouped = await lib.listSellerCouponGroupsForAdmin({ q: run, state: "active", page: 1 });
      expect(grouped.groups).toMatchObject([{ sellerId: seller, couponCount: 1, activeCount: 1, stores: [{ id: storeId }], coupons: [{ discountGiven: "12.50" }] }]);
      const affiliate = await lib.listCouponsForAdmin({ ...input, scope: "affiliate" });
      expect(affiliate.rows).toMatchObject([{ affiliateEmail: `buyer-${run}@example.test`, sellerId: null }]);
    });
  });

  it("payments: the top-ups leave out seller@tallaby.com", () => {
    const paymob = (rows: typeof after.topUps) => rows.find((row) => row.provider === "paymob" && row.status === "succeeded") ?? { count: 0, amount: 0 };
    expect(paymob(after.topUps).count - paymob(before.topUps).count).toBe(1);
    expect(paymob(after.topUps).amount - paymob(before.topUps).amount).toBeCloseTo(200);
  });

  it("refuses someone who isn't an admin", async () => {
    session.role = "customer";
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const read of [list.getAdminOrders, orderActions.getOrderStats, cartActions.getPendingCarts, couponActions.getAdminCoupons]) {
      expect(await read()).toMatchObject({ success: false, error: "Insufficient permissions" });
    }
    vi.restoreAllMocks();
  });
});
