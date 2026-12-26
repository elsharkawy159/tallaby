import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../../packages/db/src/testing/auth-users";

/**
 * The admin's audited changes against a real Postgres (F-156, docs/ops/test-database.md).
 * Only the session and the Next cache are stubbed; fetch answers 200, so nothing leaves this
 * computer. Skipped without TEST_DATABASE_URL. Deletes its own rows, except the audit rows
 * without a seller: the log is append-only.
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
vi.mock("next/cache", () => ({
  revalidatePath: () => {},
  revalidateTag: () => {},
  updateTag: () => {},
  unstable_cache: (fn: unknown) => fn,
}));
// packages/cache loads its own copy of next/cache, which only works inside a Next request.
vi.mock("@workspace/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/cache")>()),
  applyInvalidation: async () => {},
}));
vi.stubGlobal("fetch", async () => new Response("{}", { status: 200 }));

describe.skipIf(!TEST_DATABASE_URL)("audited admin actions (integration)", { timeout: 60_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const admin = randomUUID();
  const moderator = randomUUID();
  /** An admin whose audit rows the database refuses. */
  const unauditable = randomUUID();
  const sellers = [randomUUID(), randomUUID()] as const;
  const stores: string[] = [];
  const buyer = randomUUID();
  const categoryId = randomUUID();
  const failTrigger = `test_fail_audit_${run}`;

  let d: typeof import("@workspace/db");
  let orderActions: typeof import("@/actions/orders");
  let productActions: typeof import("@/actions/products");
  let categoryActions: typeof import("@/actions/categories");
  let couponActions: typeof import("@/actions/coupons");
  let affiliateActions: typeof import("@/actions/affiliates");

  const actAs = (id: string, role = "admin") => Object.assign(session, { id, role });

  const auditOf = (targetId: string) =>
    d.db
      .select({
        action: d.adminAuditLog.action,
        actorId: d.adminAuditLog.actorId,
        sellerId: d.adminAuditLog.sellerId,
        storeId: d.adminAuditLog.storeId,
        before: d.adminAuditLog.before,
        after: d.adminAuditLog.after,
      })
      .from(d.adminAuditLog)
      .where(d.eq(d.adminAuditLog.targetId, targetId));

  let orderCount = 0;
  const makeOrder = async (values: Partial<typeof d.orders.$inferInsert> = {}) => {
    const [order] = await d.db
      .insert(d.orders)
      .values({
        orderNumber: `T-${run}-${++orderCount}`,
        userId: buyer,
        storeId: stores[0],
        subtotal: "100.00",
        totalAmount: "100.00",
        status: "cancelled",
        ...values,
      })
      .returning({ id: d.orders.id, orderNumber: d.orders.orderNumber });
    return order!;
  };
  const existing = async (...ids: string[]) =>
    (await d.db.select({ id: d.orders.id }).from(d.orders).where(d.inArray(d.orders.id, ids))).map((row) => row.id).sort();

  const couponInput = (code: string) => ({
    code,
    name: "Test coupon",
    description: null,
    discountType: "percentage" as const,
    discountValue: 10,
    minimumPurchase: null,
    maximumDiscount: null,
    usageLimit: null,
    perUserLimit: null,
    isOneTimeUse: false,
    isActive: true,
    startsAt: "2026-12-01T00:00:00.000Z",
    expiresAt: "2027-12-01T00:00:00.000Z",
  });

  beforeAll(async () => {
    d = await import("@workspace/db");
    orderActions = await import("@/actions/orders");
    productActions = await import("@/actions/products");
    categoryActions = await import("@/actions/categories");
    couponActions = await import("@/actions/coupons");
    affiliateActions = await import("@/actions/affiliates");

    await createAuthUsers(admin, moderator, unauditable, ...sellers, buyer);
    await d.db.insert(d.users).values([
      { id: admin, isGuest: false, role: "admin", isVerified: true },
      // The user_role enum has no "moderator": only the stubbed session can say it.
      { id: moderator, isGuest: false, role: "support", isVerified: true },
      { id: unauditable, isGuest: false, role: "admin", isVerified: true },
      { id: buyer, isGuest: false, role: "customer" },
      ...sellers.map((id) => ({ id, isGuest: false, role: "seller" as const })),
    ]);
    await d.db.insert(d.sellers).values(
      sellers.map((id, index) => ({
        id,
        businessName: `Audit ${run} ${index}`,
        displayName: `Audit ${run} ${index}`,
        slug: `audit-${run}-${index}`,
        subdomain: `audit-${run}-${index}`,
        supportEmail: "audit@example.test",
        status: "approved" as const,
      })),
    );
    // The database makes each seller's first store itself (0050).
    for (const sellerId of sellers) {
      const [store] = await d.db.select({ id: d.stores.id }).from(d.stores).where(d.eq(d.stores.sellerId, sellerId));
      stores.push(store!.id);
    }
    await d.db.insert(d.categories).values({ id: categoryId, name: `Audit ${run}`, slug: `audit-${run}`, level: 1 });

    await d.db.execute(d.sql.raw(`
      CREATE FUNCTION public.${failTrigger}() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'audit refused'; END $$`));
    await d.db.execute(d.sql.raw(`
      CREATE TRIGGER ${failTrigger} BEFORE INSERT ON public.admin_audit_log
        FOR EACH ROW WHEN (NEW.actor_id = '${unauditable}') EXECUTE FUNCTION public.${failTrigger}()`));
    // Loading the actions for real takes a while.
  }, 120_000);

  afterAll(async () => {
    if (d) {
      await d.db.execute(d.sql.raw(`DROP FUNCTION IF EXISTS public.${failTrigger}() CASCADE`));
      await d.db.delete(d.orders).where(d.eq(d.orders.userId, buyer));
      await d.db.delete(d.products).where(d.inArray(d.products.sellerId, [...sellers]));
      await d.db.delete(d.affiliates).where(d.eq(d.affiliates.userId, buyer));
      await d.db.delete(d.coupons).where(d.ilike(d.coupons.code, `%${run}`));
      await d.db.delete(d.categories).where(d.ilike(d.categories.slug, `%${run}`));
    }
  }, 120_000);

  beforeEach(() => {
    actAs(admin);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  describe("deleteOrders", () => {
    it("deletes cancelled and test orders, each with one audit row", async () => {
      const cancelled = await makeOrder();
      const test = await makeOrder({ status: "confirmed", isTest: true });
      expect(await orderActions.deleteOrders([cancelled.id, test.id, cancelled.id])).toEqual({ success: true, data: { count: 2 } });
      expect(await existing(cancelled.id, test.id)).toEqual([]);
      expect(await auditOf(cancelled.id)).toEqual([
        {
          action: "delete_order",
          actorId: admin,
          sellerId: sellers[0],
          storeId: stores[0],
          before: { orderNumber: cancelled.orderNumber, status: "cancelled", totalAmount: "100.00", currency: "EGP", storeId: stores[0] },
          after: {},
        },
      ]);
      expect(await auditOf(test.id)).toHaveLength(1);
    });

    it("refuses an order with a payment or a wallet entry, and keeps both", async () => {
      const paid = await makeOrder();
      await d.db.insert(d.payments).values({ orderId: paid.id, amount: "100.00", method: "card", status: "pending" });
      const charged = await makeOrder();
      await d.db.insert(d.walletTransactions).values({
        sellerId: sellers[0],
        type: "fee",
        amount: "-1.00",
        orderId: charged.id,
        storeId: stores[0],
        referenceType: "test",
        referenceId: charged.id,
      });
      for (const order of [paid, charged]) {
        expect(await orderActions.deleteOrders([order.id])).toMatchObject({
          success: false,
          blocked: [{ orderNumber: order.orderNumber, blocker: "money" }],
        });
        expect(await auditOf(order.id)).toEqual([]);
      }
      expect(await existing(paid.id, charged.id)).toEqual([paid.id, charged.id].sort());
      const kept = await d.db.select({ id: d.payments.id }).from(d.payments).where(d.eq(d.payments.orderId, paid.id));
      expect(kept).toHaveLength(1);
      const [entry] = await d.db
        .select({ orderId: d.walletTransactions.orderId })
        .from(d.walletTransactions)
        .where(d.eq(d.walletTransactions.referenceId, charged.id));
      expect(entry?.orderId).toBe(charged.id);
    });

    it("deletes nothing from a mixed selection and names the blocked order", async () => {
      const cancelled = await makeOrder();
      const active = await makeOrder({ status: "confirmed" });
      const result = await orderActions.deleteOrders([cancelled.id, active.id]);
      expect(result).toMatchObject({ success: false, blocked: [{ orderNumber: active.orderNumber, blocker: "active" }] });
      expect(await existing(cancelled.id, active.id)).toEqual([cancelled.id, active.id].sort());
      expect(await auditOf(cancelled.id)).toEqual([]);
    });

    it("refuses a moderator", async () => {
      const order = await makeOrder();
      actAs(moderator, "moderator");
      expect(await orderActions.deleteOrders([order.id])).toMatchObject({
        success: false,
        error: expect.stringContaining("Insufficient permissions"),
      });
      expect(await existing(order.id)).toEqual([order.id]);
    });
  });

  it("updateOrderStatus: a moderator's change is audited once, the same status again is not", async () => {
    const order = await makeOrder({ status: "pending" });
    actAs(moderator, "moderator");
    expect(await orderActions.updateOrderStatus(order.id, "confirmed")).toMatchObject({ success: true, data: { status: "confirmed" } });
    expect(await orderActions.updateOrderStatus(order.id, "confirmed")).toMatchObject({ success: true });
    expect(await auditOf(order.id)).toEqual([
      {
        action: "set_order_status",
        actorId: moderator,
        sellerId: sellers[0],
        storeId: stores[0],
        before: { status: "pending" },
        after: { status: "confirmed" },
      },
    ]);
  });

  it("updateSellerStatus: audited once, not for the same status, and refused for a moderator", async () => {
    const { updateSellerStatus } = await import("@/app/(dashboard)/sellers/sellers.server");
    actAs(moderator, "moderator");
    expect(await updateSellerStatus(sellers[1], "suspended")).toMatchObject({ success: false });
    expect(await auditOf(sellers[1])).toEqual([]);

    actAs(admin);
    expect(await updateSellerStatus(sellers[1], "suspended")).toMatchObject({ success: true });
    expect(await updateSellerStatus(sellers[1], "suspended")).toMatchObject({ success: true });
    expect(await auditOf(sellers[1])).toMatchObject([
      { action: "set_seller_status", actorId: admin, sellerId: sellers[1], before: { status: "approved" }, after: { status: "suspended" } },
    ]);

    // No audit row, no change.
    actAs(unauditable);
    expect(await updateSellerStatus(sellers[1], "approved")).toMatchObject({ success: false });
    const [row] = await d.db.select({ status: d.sellers.status }).from(d.sellers).where(d.eq(d.sellers.id, sellers[1]));
    expect(row?.status).toBe("suspended");
  });

  it("fulfillment: a service change and its audit row land together, once, and a moderator is refused", async () => {
    const { activateService, updateServiceStatus, togglePlanActive } = await import("@/app/(dashboard)/fulfillment/fulfillment.server");
    const sellerId = sellers[0];
    const [service] = await d.db
      .insert(d.sellerFulfillmentServices)
      .values({ sellerId, serviceType: "storage", requestedProvider: "tallaby", activeProvider: "seller", status: "requested" })
      .returning({ id: d.sellerFulfillmentServices.id });
    const now = async () =>
      (
        await d.db
          .select({ status: d.sellerFulfillmentServices.status, provider: d.sellerFulfillmentServices.activeProvider })
          .from(d.sellerFulfillmentServices)
          .where(d.eq(d.sellerFulfillmentServices.id, service!.id))
      )[0];
    const input = { sellerId, serviceType: "storage" };

    actAs(moderator, "moderator");
    const refused = { success: false, error: "You don't have permission to change fulfillment." };
    expect(await activateService(input)).toEqual(refused);
    expect(await togglePlanActive(randomUUID(), false)).toEqual(refused);

    actAs(unauditable);
    expect(await activateService(input)).toMatchObject({ success: false });
    expect(await now()).toEqual({ status: "requested", provider: "seller" });

    actAs(admin);
    expect(await updateServiceStatus({ ...input, status: "under_review", notes: "Call 01012345678" })).toMatchObject({ success: true });
    expect(await updateServiceStatus({ ...input, status: "under_review" })).toMatchObject({ success: true });
    expect(await activateService(input)).toMatchObject({ success: true });
    expect(await now()).toEqual({ status: "active", provider: "tallaby" });
    expect(await auditOf(service!.id)).toMatchObject([
      { action: "set_fulfillment_service_status", sellerId, before: { status: "requested" }, after: { status: "under_review", service: "storage", notes: "changed" } },
      { action: "activate_fulfillment_service", before: { status: "under_review", activeProvider: "seller" }, after: { status: "active", activeProvider: "tallaby" } },
    ]);
  });

  it("fulfillment: plans, the review and agreements are audited once per change, and roll back with their row", async () => {
    const f = await import("@/app/(dashboard)/fulfillment/fulfillment.server");
    const sellerId = sellers[0];
    const code = `audit_${randomUUID().slice(0, 8)}`;
    const plan = {
      code, serviceType: "storage", nameEn: "Shelf", nameAr: "رف", descriptionEn: "", descriptionAr: "", features: [], limits: "",
      pricingAmount: "100", pricingModel: "monthly", pricingUnit: "", pricingNoteEn: "", pricingNoteAr: "", shippingSpeed: null,
      availabilityGovernorates: [], isActive: true, sortOrder: 1,
    };
    const planRow = async () => (await d.db.select().from(d.fulfillmentPlans).where(d.eq(d.fulfillmentPlans.code, code)))[0];

    actAs(unauditable);
    expect(await f.savePlan(plan)).toMatchObject({ success: false });
    expect(await planRow()).toBeUndefined();

    actAs(admin);
    expect(await f.savePlan(plan)).toMatchObject({ success: true });
    const planId = (await planRow())!.id;
    expect(await f.savePlan({ ...plan, nameEn: "Big shelf" }, planId)).toMatchObject({ success: true });
    expect(await f.togglePlanActive(planId, false)).toMatchObject({ success: true });
    expect(await f.togglePlanActive(planId, false)).toMatchObject({ success: true });
    expect(await auditOf(planId)).toMatchObject([
      { action: "create_fulfillment_plan", sellerId: null, after: { code, nameEn: "Shelf" } },
      { action: "update_fulfillment_plan", before: { nameEn: "Shelf" }, after: { nameEn: "Big shelf" } },
      { action: "update_fulfillment_plan", before: { isActive: true }, after: { isActive: false } },
    ]);

    await d.db.insert(d.sellerFulfillmentProfiles).values({ sellerId, model: "seller_managed" }).onConflictDoNothing();
    const review = { sellerId, reviewStatus: "contacted", adminNotes: "Call 01012345678" };
    expect(await f.updateReview(review)).toMatchObject({ success: true });
    expect(await f.updateReview(review)).toMatchObject({ success: true });
    const reviews = (await auditOf(sellerId)).filter((row) => row.action === "set_fulfillment_review");
    expect(reviews).toMatchObject([{ sellerId, after: { reviewStatus: "contacted", notes: "changed" } }]);
    expect(JSON.stringify(reviews)).not.toContain("01012345678");

    const agreement = { sellerId, serviceType: "storage", planId: null, rates: [], effectiveFrom: "2026-12-01", effectiveTo: null, status: "draft", notes: "" };
    const saved = await f.saveAgreement(agreement);
    expect(saved).toMatchObject({ success: true });
    const id = (saved as { data: { id: string } }).data.id;
    expect(await f.saveAgreement({ ...agreement, id, effectiveTo: "2027-12-01" })).toMatchObject({ success: true });
    expect(await auditOf(id)).toMatchObject([
      { action: "save_fulfillment_agreement", sellerId, after: { status: "draft" } },
      { action: "save_fulfillment_agreement", before: { effectiveTo: null }, after: { effectiveTo: "2027-12-01" } },
    ]);
    await d.db.delete(d.sellerFulfillmentAgreements).where(d.eq(d.sellerFulfillmentAgreements.id, id));
    await d.db.delete(d.fulfillmentPlans).where(d.eq(d.fulfillmentPlans.id, planId));
  });

  it("customer wallet decisions: a moderator is refused in plain words, before anything is read", async () => {
    const wallets = await import("@/app/(dashboard)/wallets/wallets.server");
    actAs(moderator, "moderator");
    const refused = { success: false, error: "You don't have permission to do this." };
    const input = { payoutRequestId: randomUUID(), topUpId: randomUUID(), reason: "x", reference: "x" } as never;
    for (const name of ["approvePayoutRequest", "markPayoutProcessing", "rejectPayoutRequest", "completePayoutRequest", "confirmTopUpRequest", "rejectTopUpRequest"] as const) {
      expect(await wallets[name](input), name).toEqual(refused);
    }
    // Reading stays open to every admin.
    expect(await wallets.getWalletStats()).toMatchObject({ success: true });
  });

  it("updateOrderPaymentStatus: one audit row on a change, none for the same value", async () => {
    const order = await makeOrder({ status: "pending", paymentMethod: "vodafone_cash" });
    expect(await orderActions.updateOrderPaymentStatus(order.id, "paid")).toMatchObject({ success: true, data: { paymentStatus: "paid" } });
    expect(await orderActions.updateOrderPaymentStatus(order.id, "paid")).toMatchObject({ success: true });
    expect(await auditOf(order.id)).toMatchObject([
      { action: "set_order_payment_status", before: { paymentStatus: "pending" }, after: { paymentStatus: "paid" } },
    ]);
  });

  it("updateOrderPricing: keeps the amounts that changed, and never the notes' text", async () => {
    const order = await makeOrder({ status: "pending", notes: "Call 01000000000" });
    const pricing = { items: [], shippingCost: 20, tax: 0, discountAmount: 0, totalAmount: 120, notes: "Call 01111111111" };
    expect(await orderActions.updateOrderPricing(order.id, pricing)).toMatchObject({ success: true, data: { totalAmount: "120.00" } });
    expect(await orderActions.updateOrderPricing(order.id, pricing)).toMatchObject({ success: true });
    expect(await auditOf(order.id)).toMatchObject([
      {
        action: "update_order_pricing",
        before: { subtotal: "100.00", shippingCost: "0.00", totalAmount: "100.00" },
        after: { subtotal: "0.00", shippingCost: "20.00", totalAmount: "120.00", notes: "changed" },
      },
    ]);
    expect(JSON.stringify(await auditOf(order.id))).not.toContain("Call 01");
  });

  it("updateProduct: one audit row for the product, its text and its variants, none when saved unchanged", async () => {
    const id = randomUUID();
    const variantId = randomUUID();
    await d.db.insert(d.products).values({
      id,
      categoryId,
      sellerId: sellers[0],
      storeId: stores[0],
      images: ["p/a.jpg"],
      quantity: "1",
      price: { base: 100, list: 100, final: 100 },
      status: "active",
    });
    await d.db.insert(d.productTranslations).values({ productId: id, locale: "en", title: "Old title", slug: `audit-p-${run}` });
    await d.db.insert(d.productVariants).values({ id: variantId, productId: id, title: "S", sku: `S-${run}`, price: { base: 100, list: 100, final: 100 }, stock: 1 });

    const edit = {
      title: "New title",
      isFeatured: true,
      quantity: 1,
      variants: [{ id: variantId, title: "S", sku: `S-${run}`, price: 100, stock: 5 }],
    };
    expect(await productActions.updateProduct(id, edit)).toMatchObject({ success: true });
    expect(await productActions.updateProduct(id, edit)).toMatchObject({ success: true });

    const audit = await auditOf(id);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      action: "update_product",
      sellerId: sellers[0],
      storeId: stores[0],
      before: { title: "Old title", [`variant ${variantId}`]: { stock: 1 } },
      after: { title: "New title", isFeatured: true, [`variant ${variantId}`]: { stock: 5 } },
    });
    expect(audit[0]!.after).not.toHaveProperty("quantity");
  });

  it("approveAllPendingProducts: approves only pending products, one audit row per store", async () => {
    const base = { categoryId, images: ["p/a.jpg"], quantity: "1", price: { base: 100, final: 100 } };
    const product = (index: 0 | 1, status: "pending" | "draft" | "rejected") => ({
      ...base,
      id: randomUUID(),
      sellerId: sellers[index],
      storeId: stores[index],
      status,
    });
    const pending = [product(0, "pending"), product(0, "pending"), product(1, "pending")];
    const others = [product(0, "draft"), product(1, "rejected")];
    await d.db.insert(d.products).values([...pending, ...others]);

    const result = await productActions.approveAllPendingProducts();
    expect(result.success).toBe(true);
    expect(result.data!.count).toBeGreaterThanOrEqual(3);

    const rows = await d.db
      .select({ id: d.products.id, status: d.products.status })
      .from(d.products)
      .where(d.inArray(d.products.sellerId, [...sellers]));
    const status = new Map(rows.map((row) => [row.id, row.status]));
    expect(pending.map((row) => status.get(row.id))).toEqual(["active", "active", "active"]);
    expect(others.map((row) => status.get(row.id))).toEqual(["draft", "rejected"]);

    const audit = await d.db
      .select({ storeId: d.adminAuditLog.storeId, after: d.adminAuditLog.after })
      .from(d.adminAuditLog)
      .where(d.and(d.eq(d.adminAuditLog.action, "approve_products"), d.inArray(d.adminAuditLog.storeId, [...stores])));
    expect(audit).toHaveLength(2);
    expect(audit.find((row) => row.storeId === stores[0])?.after).toMatchObject({ status: "active", products: 2 });
    expect(audit.find((row) => row.storeId === stores[1])?.after).toMatchObject({ products: 1, productIds: [pending[2]!.id] });
  });

  it("category: the edit and its audit row land together, or neither does", async () => {
    const id = randomUUID();
    await d.db.insert(d.categories).values({ id, name: "Before", slug: `cat-${run}`, level: 1 });
    const name = async () => (await d.db.select({ name: d.categories.name }).from(d.categories).where(d.eq(d.categories.id, id)))[0]?.name;

    actAs(unauditable);
    expect(await categoryActions.updateCategory(id, { name: "Lost" })).toMatchObject({ success: false });
    expect(await name()).toBe("Before");

    actAs(admin);
    expect(await categoryActions.updateCategory(id, { name: "After" })).toMatchObject({ success: true });
    expect(await categoryActions.updateCategory(id, { name: "After" })).toMatchObject({ success: true });
    expect(await name()).toBe("After");
    expect(await auditOf(id)).toEqual([
      { action: "update_category", actorId: admin, sellerId: null, storeId: null, before: { name: "Before" }, after: { name: "After" } },
    ]);
  });

  it("coupon: created, edited and deleted with its audit rows, or not at all", async () => {
    const lost = `LOST-${run}`.toUpperCase();
    actAs(unauditable);
    expect(await couponActions.createCoupon(couponInput(lost))).toMatchObject({ success: false });
    expect(await d.db.select({ id: d.coupons.id }).from(d.coupons).where(d.eq(d.coupons.code, lost))).toEqual([]);

    actAs(admin);
    const input = couponInput(`KEPT-${run}`);
    const created = await couponActions.createCoupon(input);
    if (!created.success) throw new Error(created.error);
    const id = created.data.id;
    // Saving the form again unchanged writes no audit row.
    expect(await couponActions.updateCoupon(id, input)).toMatchObject({ success: true });
    expect(await couponActions.updateCoupon(id, { ...input, discountValue: 15 })).toMatchObject({ success: true });
    expect(await couponActions.setCouponActive(id, false)).toMatchObject({ success: true });

    actAs(unauditable);
    expect(await couponActions.deleteCoupon(id)).toMatchObject({ success: false });
    actAs(admin);
    expect(await couponActions.deleteCoupon(id)).toMatchObject({ success: true });

    const audit = await auditOf(id);
    expect(audit.map((row) => row.action).sort()).toEqual(["create_coupon", "deactivate_coupon", "delete_coupon", "update_coupon"]);
    expect(audit.find((row) => row.action === "update_coupon")).toMatchObject({
      before: { discountValue: "10.00" },
      after: { discountValue: "15.00" },
    });
  });

  it("affiliate: the status, its coupon and the audit row change together, or none do", async () => {
    const [coupon] = await d.db
      .insert(d.coupons)
      .values({ ...couponInput(`AFF-${run}`), discountValue: "10" })
      .returning({ id: d.coupons.id });
    const [affiliate] = await d.db
      .insert(d.affiliates)
      .values({ userId: buyer, couponId: coupon!.id })
      .returning({ id: d.affiliates.id });
    const state = async () => {
      const [row] = await d.db
        .select({ status: d.affiliates.status, couponActive: d.coupons.isActive })
        .from(d.affiliates)
        .innerJoin(d.coupons, d.eq(d.coupons.id, d.affiliates.couponId))
        .where(d.eq(d.affiliates.id, affiliate!.id));
      return row;
    };
    const change = { affiliateId: affiliate!.id, status: "inactive" as const };

    actAs(unauditable);
    expect(await affiliateActions.setAffiliateStatus(change)).toMatchObject({ success: false });
    expect(await state()).toEqual({ status: "active", couponActive: true });

    actAs(admin);
    expect(await affiliateActions.setAffiliateStatus(change)).toMatchObject({ success: true });
    expect(await affiliateActions.setAffiliateStatus(change)).toMatchObject({ success: true });
    expect(await state()).toEqual({ status: "inactive", couponActive: false });
    expect(await auditOf(affiliate!.id)).toMatchObject([
      {
        action: "set_affiliate_status",
        before: { status: "active", couponActive: true },
        after: { status: "inactive", couponActive: false },
      },
    ]);
  });
});
