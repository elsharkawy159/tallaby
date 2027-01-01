import { randomUUID } from "node:crypto";
import { PgDialect } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TODO_TYPES, todoTotal, type TodoType } from "@workspace/lib/admin";
import { createAuthUsers, createPartners } from "../../../../packages/db/src/testing/auth-users";
import type { OverviewPeriod } from "./overview.types";

/**
 * The SQL behind Home, Analytics, the Stores numbers, the menu badges, To do,
 * Account deletions and the search, run on a real Postgres (F-156d,
 * docs/ops/test-database.md). Only the session is stubbed. Numbers are compared
 * with a reading taken before the seed, so rows already there don't matter, but
 * nothing else may write meanwhile. Skipped without TEST_DATABASE_URL; deletes
 * its own rows.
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

const PERIODS = ["today", "30d", "year"] as const;

describe.skipIf(!TEST_DATABASE_URL)("admin loaders (integration)", { timeout: 60_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const admin = randomUUID();
  const buyer = randomUUID();
  const seller = randomUUID();
  /** Tallaby's own test account: seller@tallaby.com. */
  const internal = randomUUID();
  /** Asked for approval, and nothing else. */
  const newSeller = randomUUID();
  const salesMember = randomUUID();
  const categoryId = randomUUID();
  const productId = randomUUID();
  const phone = `1${String(parseInt(run.slice(0, 7), 16)).padStart(9, "0").slice(0, 9)}`;
  const orderIds = { paid: randomUUID(), unpaid: randomUUID(), cod: randomUUID(), test: randomUUID(), cancelled: randomUUID() };
  // Only a clean-up that failed is waiting there, and none does here (its own test: the emails of invites).
  const ids: Partial<Record<TodoType, string[]>> = { sales_cleanup: [] };
  let storeId: string;

  let d: typeof import("@workspace/db");
  let overview: typeof import("./overview.server");
  let money: typeof import("./overview-money.server");
  let analytics: typeof import("./analytics.server");
  let lib: typeof import("@workspace/lib/admin/server");
  let pay: typeof import("@workspace/lib/tallaby-pay/server");
  let todo: typeof import("@/app/(dashboard)/todo/todo.server");
  let search: typeof import("@/actions/search");
  let resolvePeriod: (key: (typeof PERIODS)[number]) => OverviewPeriod;

  const readPeriod = async (key: (typeof PERIODS)[number]) => {
    const period = resolvePeriod(key);
    return {
      trend: await overview.getOverviewTrend(period),
      mix: await overview.getOverviewMix(period),
      stores: await overview.getOverviewStores(period),
      providers: await money.getTopUpProviders(period),
      credits: await money.getAdminCredits(period),
      recentTopUps: await money.getRecentTopUps(period),
      newCustomers: await analytics.getNewCustomers(period),
      buyers: await analytics.getBuyerAnalytics(period),
      topProducts: await analytics.getTopProducts(period),
      topStores: await analytics.getTopStores(period),
      categories: await analytics.getCategorySales(period),
    };
  };
  const readNow = async () => ({
    snapshot: await overview.getOverviewSnapshot(),
    wallets: await money.getLargestWallets(),
    storeStats: await lib.getStoreDirectoryStats(),
    counts: await todo.getTodoCounts(),
  });
  type Reading = { now: Awaited<ReturnType<typeof readNow>>; periods: Record<string, Awaited<ReturnType<typeof readPeriod>>> };
  const readAll = async (): Promise<Reading> => {
    const periods: Reading["periods"] = {};
    for (const key of PERIODS) periods[key] = await readPeriod(key);
    return { now: await readNow(), periods };
  };
  let before: Reading;
  let after: Reading;

  const seed = async () => {
    await d.db.insert(d.users).values([
      { id: buyer, isGuest: false, role: "customer", fullName: `Buyer ${run}` },
      { id: seller, isGuest: false, role: "seller", email: `seller-${run}@example.test`, phone: `+20${phone}` },
      { id: internal, isGuest: false, role: "seller", email: "seller@tallaby.com" },
      { id: newSeller, isGuest: false, role: "seller", email: `new-${run}@example.test` },
    ]);
    await d.db.insert(d.sellers).values(
      [seller, internal, newSeller].map((id, index) => ({
        id,
        businessName: `Loader ${run} ${index}`,
        displayName: `Loader ${run} ${index}`,
        slug: `loader-${run}-${index}`,
        subdomain: `loader-${run}-${index}`,
        supportEmail: "loader@example.test",
        status: id === newSeller ? ("pending" as const) : ("approved" as const),
      })),
    );
    // The database makes each seller's first store itself (0050).
    const [store] = await d.db.select({ id: d.stores.id }).from(d.stores).where(d.eq(d.stores.sellerId, seller));
    storeId = store!.id;

    await d.db.insert(d.categories).values({ id: categoryId, name: `Loader ${run}`, slug: `loader-${run}`, level: 1 });
    const pendingProduct = randomUUID();
    const product = { categoryId, sellerId: seller, storeId, images: ["p/a.jpg"], quantity: "5", price: { base: 100, list: 100, final: 100 } };
    await d.db.insert(d.products).values([
      { ...product, id: productId, status: "active" as const },
      { ...product, id: pendingProduct, status: "pending" as const },
    ]);
    await d.db.insert(d.productTranslations).values({ productId: pendingProduct, locale: "en", title: "Blue mug", slug: `mug-${run}` });

    const order = (id: string, n: number, amount: string, values: Partial<typeof d.orders.$inferInsert>) => ({
      id,
      orderNumber: `ORD${run}${n}`.toUpperCase(),
      userId: buyer,
      storeId,
      subtotal: amount,
      totalAmount: amount,
      ...values,
    });
    await d.db.insert(d.orders).values([
      order(orderIds.paid, 1, "100.00", { status: "payment_processing", paymentStatus: "paid" }),
      order(orderIds.unpaid, 2, "1000.00", { status: "payment_processing", paymentStatus: "pending" }),
      order(orderIds.cod, 3, "50.00", { status: "pending", paymentStatus: "pending" }),
      order(orderIds.test, 4, "500.00", { status: "pending", isTest: true }),
      order(orderIds.cancelled, 5, "700.00", { status: "cancelled" }),
    ]);
    const amounts = { paid: "100.00", unpaid: "1000.00", cod: "50.00", test: "500.00", cancelled: "700.00" };
    await d.db.insert(d.orderItems).values(
      (Object.keys(orderIds) as (keyof typeof orderIds)[]).map((key) => ({
        orderId: orderIds[key],
        productId,
        sellerId: seller,
        sku: `L-${run}`,
        productName: "Red mug",
        price: amounts[key],
        subtotal: amounts[key],
        total: amounts[key],
        commissionAmount: "0",
        commissionRate: 0,
        sellerEarning: amounts[key],
      })),
    );

    const topUp = (sellerId: string, amount: string, status: "succeeded" | "pending", provider: string) => ({ sellerId, amount, status, provider });
    const topUps = await d.db
      .insert(d.sellerWalletTopUps)
      .values([
        topUp(seller, "200.00", "succeeded", "instapay"),
        topUp(internal, "900.00", "succeeded", "instapay"),
        topUp(seller, "300.00", "pending", "instapay"),
        // Started on the card page and never paid: nothing to review.
        topUp(seller, "400.00", "pending", "kashier"),
      ])
      .returning({ id: d.sellerWalletTopUps.id, amount: d.sellerWalletTopUps.amount });
    ids.top_up = topUps.filter((row) => row.amount === "300.00").map((row) => row.id);

    // One waiting row of every other type.
    const one = async (type: TodoType, rows: Promise<{ id: string }[]>) => {
      ids[type] = (await rows).map((row) => row.id);
    };
    const [wallet] = await d.db.insert(d.tallabyPayWallets).values({ storeId, sellerId: seller }).returning({ id: d.tallabyPayWallets.id });
    const walletId = wallet!.id;
    await one(
      "pay_payout",
      d.db
        .insert(d.tallabyPayPayouts)
        .values({ walletId, storeId, sellerId: seller, amount: "150.00", method: "instapay", destination: { handle: "secret@instapay" } })
        .returning({ id: d.tallabyPayPayouts.id }),
    );
    const refund = await d.db
      .insert(d.tallabyPaySales)
      .values({
        walletId,
        storeId,
        sellerId: seller,
        orderId: orderIds.cancelled,
        easykashRef: `ek-${run}`,
        gross: "100.00",
        fee: "3.00",
        net: "97.00",
        feeBps: 300,
        holdDays: 7,
        paidAt: new Date().toISOString(),
        refundState: "requested",
        refundRequestedAt: "2026-01-02T10:00:00Z",
      })
      .returning({ id: d.tallabyPaySales.id });
    const twice = await d.db
      .insert(d.payments)
      .values({
        orderId: orderIds.cod,
        amount: "50.00",
        method: "card",
        status: "pending",
        transactionId: `tallaby_pay:${run}`,
        paymentData: { review: "paid_twice" },
      })
      .returning({ id: d.payments.id });
    ids.pay_refund = [...refund, ...twice].map((row) => row.id);
    await d.db.insert(d.tallabyPayKyc).values({ sellerId: seller, legalName: "Loader Seller", idType: "national_id", idNumber: "29001010100011" });
    ids.pay_kyc = [seller];
    await createPartners(seller);
    await one(
      "referral_payout",
      d.db
        .insert(d.referralPayouts)
        .values({ referrerSellerId: seller, amount: "500.00", method: "vodafone_cash", destination: { phone: "01000000000" } })
        .returning({ id: d.referralPayouts.id }),
    );
    await d.db.insert(d.partnerIdentities).values({ partnerId: seller, legalName: "Loader Seller", idType: "passport", idNumber: "A1234567" });
    ids.partner_identity = [seller];
    // An employee of the sales team asks for a merchant.
    await d.db
      .insert(d.salesMembers)
      .values({ id: salesMember, email: `sales-${run}@example.test`, name: "Loader Employee", role: "specialist", status: "active", employmentType: "full_time", hoursPerDay: "8", joinedOn: "2026-01-01", referralCode: `E0${phone.slice(-5)}` });
    const [asked] = await d.db.insert(d.salesMerchantRequests).values({ memberId: salesMember, merchant: "Loader shop", reason: "Called them" }).returning({ id: d.salesMerchantRequests.id });
    ids.sales_case = [`request:${asked!.id}`];
    await one(
      "account_deletion",
      d.db
        .insert(d.sellerAccountDeletions)
        .values({ sellerId: seller, email: `seller-${run}@example.test`, requestedAt: "2026-01-01T10:00:00Z", purgeAfter: "2026-01-31T10:00:00Z" })
        .returning({ id: d.sellerAccountDeletions.id }),
    );
    await one("theme_request", d.db.insert(d.themeRequests).values({ sellerId: seller, storeId, description: "A dark theme" }).returning({ id: d.themeRequests.id }));
    await one("theme_review", d.db.insert(d.themeReviews).values({ sellerId: seller, storeId, themeKey: "tallaby-classic", rating: 5, body: "Easy to edit" }).returning({ id: d.themeReviews.id }));
    await one("app_request", d.db.insert(d.storeAppRequests).values({ sellerId: seller, storeId, appKey: "sms" }).returning({ id: d.storeAppRequests.id }));
    await d.db.insert(d.freelancers).values({ userId: buyer, displayName: "Mona Design" });
    await one(
      "freelancer_service",
      d.db
        .insert(d.freelancerServices)
        .values({ freelancerId: buyer, title: "Product photos", category: "product_photos", description: "Ten photos of your product on a white background." })
        .returning({ id: d.freelancerServices.id }),
    );
    await one(
      "freelancer_report",
      d.db.insert(d.freelancerReports).values({ sellerId: seller, freelancerId: buyer, reason: "Did not answer" }).returning({ id: d.freelancerReports.id }),
    );
    await d.db.insert(d.talentClients).values({ userId: buyer, displayName: "Mona" });
    const [job] = await d.db
      .insert(d.talentJobs)
      .values({ clientId: buyer, title: "Product photos", category: "product_photos", budgetType: "open", description: "Ten photos of my product on a white background.", status: "in_review", applyUntil: "2099-01-01" })
      .returning({ id: d.talentJobs.id });
    await one(
      "talent_review",
      d.db
        .insert(d.talentBlockedTexts)
        .values({ userId: buyer, jobId: job!.id, field: "description", kind: "word", match: "word", reviewRequestedAt: "2026-01-05T10:00:00Z" })
        .returning({ id: d.talentBlockedTexts.id }),
    );
    const pair = [buyer, seller].sort();
    const [chat] = await d.db.insert(d.talentConversations).values({ userLow: pair[0]!, userHigh: pair[1]! }).returning({ id: d.talentConversations.id });
    await one("talent_chat_report", d.db.insert(d.talentChatReports).values({ conversationId: chat!.id, reporterId: buyer, reason: "Rude messages" }).returning({ id: d.talentChatReports.id }));
    await one(
      "talent_review_report",
      d.db
        .insert(d.freelancerRatings)
        .values({ freelancerId: buyer, stars: 1, comment: "Late", reportedAt: "2026-01-06T10:00:00Z", reportReason: "Not my client" })
        .returning({ id: d.freelancerRatings.id }),
    );
    await one(
      "ad_request",
      d.db
        .insert(d.adCampaignRequests)
        .values({ sellerId: seller, productId, packageKey: "basic", amount: "250.00", payerPhone: "01000000000" })
        .returning({ id: d.adCampaignRequests.id }),
    );
    // Two services of one seller are one row.
    await d.db.insert(d.sellerFulfillmentServices).values(
      (["storage", "packaging"] as const).map((serviceType) => ({
        sellerId: seller,
        serviceType,
        requestedProvider: "tallaby" as const,
        activeProvider: "seller" as const,
        status: "requested" as const,
      })),
    );
    ids.fulfillment = [seller];
    await one(
      "domain",
      d.db
        .insert(d.sellerCustomDomains)
        .values({ sellerId: seller, storeId, domain: `loader-${run}.com`, status: "failed", lastCheckedAt: "2026-01-03T10:00:00Z" })
        .returning({ id: d.sellerCustomDomains.id }),
    );
    await one(
      "integration",
      d.db.insert(d.storeIntegrations).values({ sellerId: seller, storeId, provider: "meta_pixel", status: "error" }).returning({ id: d.storeIntegrations.id }),
    );
    ids.product = [pendingProduct];
    ids.seller = [newSeller];
  };

  beforeAll(async () => {
    d = await import("@workspace/db");
    overview = await import("./overview.server");
    money = await import("./overview-money.server");
    analytics = await import("./analytics.server");
    lib = await import("@workspace/lib/admin/server");
    pay = await import("@workspace/lib/tallaby-pay/server");
    todo = await import("@/app/(dashboard)/todo/todo.server");
    search = await import("@/actions/search");
    const { resolveOverviewPeriod } = await import("./overview.lib");
    resolvePeriod = (key) => resolveOverviewPeriod(key, new Date());

    await createAuthUsers(admin, buyer, seller, internal, newSeller);
    // As a real sign-up stores them: the database copies these back to the user at every sign-in (handle_user_update).
    const signUp = JSON.stringify({ phone: `+20${phone}` });
    await d.db.execute(d.sql`UPDATE auth.users SET raw_user_meta_data = ${signUp}::jsonb WHERE id = ${seller}`);
    session.id = admin;
    // The sales cases are counted only for admins who run the sales team.
    await d.db.insert(d.users).values({ id: admin, isGuest: false, role: "admin", isVerified: true });
    await d.db.insert(d.adminGrants).values({ userId: admin, permission: "sales.manage" });
    before = await readAll();
    await seed();
    after = await readAll();
    // Loading the loaders for real takes a while.
  }, 180_000);

  afterAll(async () => {
    if (!d) return;
    await d.db.delete(d.orders).where(d.eq(d.orders.userId, buyer));
    await d.db.delete(d.sellerAccountDeletions).where(d.eq(d.sellerAccountDeletions.sellerId, seller));
    // No foreign key to the seller, or the database is built without it.
    await d.db.delete(d.freelancers).where(d.eq(d.freelancers.userId, buyer));
    for (const id of [...(ids.account_deletion ?? []), ...(ids.freelancer_service ?? []), ...(ids.freelancer_report ?? []), buyer]) {
      await d.db.delete(d.adminNotifications).where(d.ilike(d.adminNotifications.dedupeKey, `%${id}%`));
    }
    await d.db.delete(d.salesMerchantRequests).where(d.eq(d.salesMerchantRequests.memberId, salesMember));
    await d.db.delete(d.salesMembers).where(d.eq(d.salesMembers.id, salesMember));
    await d.db.delete(d.users).where(d.eq(d.users.id, admin));
    await d.db.delete(d.tallabyPayWallets).where(d.eq(d.tallabyPayWallets.sellerId, seller));
    await d.db.delete(d.products).where(d.eq(d.products.sellerId, seller));
    await d.db.delete(d.categories).where(d.eq(d.categories.id, categoryId));
  }, 120_000);

  beforeEach(() => {
    Object.assign(session, { id: admin, role: "admin" });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  describe.each(PERIODS)("period %s", (key) => {
    const read = () => ({ was: before.periods[key]!, is: after.periods[key]! });

    it("counts the paid online order and the cash order; not the unpaid, test or cancelled one", () => {
      const { was, is } = read();
      expect(is.trend.orders.current - was.trend.orders.current).toBe(2);
      expect(is.trend.gmv.current - was.trend.gmv.current).toBeCloseTo(150);
      expect(is.trend.activeStores.current - was.trend.activeStores.current).toBe(1);
      const sum = (points: typeof is.trend.points, field: "gmv" | "orders") => points.reduce((total, point) => total + point[field], 0);
      expect(sum(is.trend.points, "gmv") - sum(was.trend.points, "gmv")).toBeCloseTo(150);
      expect(sum(is.trend.points, "orders") - sum(was.trend.points, "orders")).toBe(2);
    });

    it("agrees on the analytics tabs", () => {
      const { was, is } = read();
      expect(is.buyers.buyers.current - was.buyers.buyers.current).toBe(1);
      expect(is.buyers.newBuyers.current - was.buyers.newBuyers.current).toBe(1);
      expect(is.newCustomers.current - was.newCustomers.current).toBe(1);
      expect(is.topProducts.find((row) => row.id === productId)).toMatchObject({ revenue: 150, orders: 2, units: 2 });
      expect(is.topStores.find((row) => row.id === storeId)).toMatchObject({ gmv: { current: 150 }, orders: 2, averageOrder: 75 });
      expect(is.categories.find((row) => row.id === categoryId)).toMatchObject({ revenue: { current: 150 } });
      expect(is.stores.top.find((row) => row.id === storeId)).toMatchObject({ gmv: 150, orders: 2 });
    });

    it("outcomes still show every real order", () => {
      const { was, is } = read();
      const outcome = (mix: typeof is.mix, name: string) => mix.outcomes.find((row) => row.key === name)!.value;
      expect(outcome(is.mix, "open") - outcome(was.mix, "open")).toBe(3);
      expect(outcome(is.mix, "cancelled") - outcome(was.mix, "cancelled")).toBe(1);
      const counted = (mix: typeof is.mix) => mix.payments.reduce((total, row) => total + row.value, 0);
      expect(counted(is.mix) - counted(was.mix)).toBe(2);
    });

    it("leaves out the top-up of seller@tallaby.com", () => {
      const { was, is } = read();
      expect(is.trend.topUps.current - was.trend.topUps.current).toBe(1);
      expect(is.trend.topUpPaid.current - was.trend.topUpPaid.current).toBeCloseTo(200);
      expect(is.trend.topUpSellers - was.trend.topUpSellers).toBe(1);
      const instapay = (providers: typeof is.providers) => providers.find((row) => row.provider === "instapay") ?? { paid: 0, succeeded: 0 };
      expect(instapay(is.providers).paid - instapay(was.providers).paid).toBeCloseTo(200);
      expect(instapay(is.providers).succeeded - instapay(was.providers).succeeded).toBe(1);
      expect(is.recentTopUps.map((row) => row.sellerId)).toContain(seller);
      expect(is.recentTopUps.map((row) => row.sellerId)).not.toContain(internal);
    });
  });

  it("the product page counts the same sales: paid and cash orders, no unpaid, test or cancelled one", async () => {
    const { getProductSalesSummary } = await import("@/actions/products");
    expect(await getProductSalesSummary(productId)).toEqual({
      success: true,
      data: { totalSales: 2, revenue: 150, lastMonthSales: 2, lastMonthRevenue: 150 },
    });
  });

  it("right-now numbers and the Stores page follow the same rules", () => {
    const [was, is] = [before.now, after.now];
    expect(is.snapshot.sellers.paidTopUp - was.snapshot.sellers.paidTopUp).toBe(1);
    expect(is.snapshot.pendingTopUps.count - was.snapshot.pendingTopUps.count).toBe(1);
    expect(is.storeStats.orders30d - was.storeStats.orders30d).toBe(2);
    expect(is.storeStats.revenue30d - was.storeStats.revenue30d).toBeCloseTo(150);
    expect(is.storeStats.storesWithOrders30d - was.storeStats.storesWithOrders30d).toBe(1);
    expect(is.storeStats.failingDomains - was.storeStats.failingDomains).toBe(1);
  });

  describe("To do", () => {
    const added = (type: TodoType) => (after.now.counts[type] ?? 0) - (before.now.counts[type] ?? 0);

    it("counts each type once per waiting row, and its rows are the ones counted", async () => {
      for (const type of TODO_TYPES) {
        expect(added(type), type).toBe(ids[type]!.length);
        const rows = await lib.listTodoForAdmin(type, 1000);
        expect(rows.length, type).toBe(after.now.counts[type]);
        expect(rows.map((row) => row.id), type).toEqual(expect.arrayContaining(ids[type]!));
      }
    });

    it("agrees with the Tallaby Pay tabs", async () => {
      const queue = await pay.getTallabyPayQueueCounts();
      const { pay_payout, pay_refund, pay_kyc } = after.now.counts;
      expect({ openPayouts: pay_payout, refunds: pay_refund, kyc: pay_kyc }).toEqual(queue);
    });

    it("lists everything oldest first, with who it is about and no payout details", async () => {
      const page = await todo.getTodoPage(TODO_TYPES, 1);
      expect(page.total).toBe(todoTotal(after.now.counts));
      expect(page.failed).toEqual([]);
      const times = page.rows.map((row) => (row.since ? Date.parse(row.since) : 0));
      expect(times).toEqual([...times].sort((a, b) => a - b));
      const [payout] = await lib.listTodoForAdmin("pay_payout", 1000).then((rows) => rows.filter((row) => row.id === ids.pay_payout![0]));
      expect(payout).toMatchObject({ sellerId: seller, storeId, data: { amount: "150.00" } });
      expect(JSON.stringify(payout)).not.toContain("secret");
      const twice = (await lib.listTodoForAdmin("pay_refund", 1000)).find((row) => row.id === ids.pay_refund![1]);
      expect(twice).toMatchObject({ sellerId: seller, storeId, data: { paidTwice: true, amount: "50.00" } });
    });

    it("a page past the end shows the last one", async () => {
      const page = await todo.getTodoPage(["theme_request"], 999);
      expect(page.rows.map((row) => row.id)).toContain(ids.theme_request![0]);
    });

    it("one failing source loses only its own rows", async () => {
      const dialect = new PgDialect();
      const execute = d.db.execute.bind(d.db);
      const spy = vi.spyOn(d.db, "execute").mockImplementation(((query: Parameters<typeof execute>[0]) => {
        if (typeof query !== "string" && dialect.sqlToQuery(query.getSQL()).sql.includes("seller_custom_domains")) throw new Error("no such table");
        return execute(query);
      }) as typeof d.db.execute);
      try {
        const counts = await todo.getTodoCounts();
        expect(counts).toEqual({ ...after.now.counts, domain: null });
        const page = await todo.getTodoPage(TODO_TYPES, 1);
        expect(page.failed).toEqual(["domain"]);
        expect(page.rows.map((row) => row.type)).toContain("account_deletion");
      } finally {
        spy.mockRestore();
      }
    });

    it("a moderator gets no counts or rows of pages they can't open", async () => {
      session.role = "moderator";
      const counts = await todo.getTodoCounts();
      expect(counts).not.toHaveProperty("top_up");
      expect(counts).toHaveProperty("domain");
      const page = await todo.getTodoPage(TODO_TYPES, 1);
      expect(page.rows.map((row) => row.type)).not.toContain("pay_payout");
    });
  });

  it("account deletions: the request with its seller, stores and due date", async () => {
    const { rows, total } = await lib.listAccountDeletionsForAdmin(1);
    expect(total).toBeGreaterThanOrEqual(1);
    expect(rows.find((row) => row.id === ids.account_deletion![0])).toEqual({
      id: ids.account_deletion![0],
      sellerId: seller,
      sellerName: `Loader ${run} 0`,
      email: `seller-${run}@example.test`,
      requestedAt: "2026-01-01T10:00:00.000Z",
      purgeAfter: "2026-01-31T10:00:00.000Z",
      status: "pending",
      stores: [{ id: storeId, name: expect.any(String) }],
    });
  });

  describe("search", () => {
    it("finds a seller and their store by name, email, phone and address", async () => {
      for (const query of [`Loader ${run} 0`, `seller-${run}@example.test`, `0${phone}`, `+20 ${phone}`, `loader-${run}.com`, `https://loader-${run}-0.mytallaby.com/ar`]) {
        const found = await search.searchAdmin(query);
        expect(found.sellers.map((row) => row.id), query).toContain(seller);
        expect(found.stores.map((row) => row.id), query).toContain(storeId);
        expect(found.failed).toBe(false);
      }
    });

    it("finds orders by number, the exact one first, at most 8", async () => {
      const all = await search.searchAdmin(`#ord${run}`);
      expect(all.orders).toHaveLength(5);
      const exact = await search.searchAdmin(`ORD${run}2`.toUpperCase());
      expect(exact.orders.map((row) => row.id)).toEqual([orderIds.unpaid]);
    });

    it("takes % and _ as letters, and finds nothing for one character", async () => {
      for (const query of ["%%", "__", "%", "a", "", null, { text: "ab" }]) {
        expect(await search.searchAdmin(query), String(query)).toEqual({ sellers: [], stores: [], orders: [], failed: false });
      }
    });

    it("refuses someone who isn't an admin", async () => {
      session.role = "seller";
      await expect(search.searchAdmin("loader")).rejects.toThrow("Insufficient permissions");
    });
  });
});
