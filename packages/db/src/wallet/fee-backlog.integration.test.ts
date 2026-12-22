import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAuthUsers } from "../testing/auth-users";
import * as DB_SCHEMA from "../drizzle/schema";
import * as DB_RELATIONS from "../drizzle/relations";
import { chargeOrderPlacementFee, creditSellerOnDelivery } from "./credit-seller-on-delivery";
import { chargeFeeOnDeliveryBacklog } from "./fee-backlog";
import { FEE_ON_DELIVERY_SWITCH } from "./fee-switch";

const schema = { ...DB_SCHEMA, ...DB_RELATIONS };

/**
 * The fee-on-delivery backlog (owner, 2026-12-01; PLAN.md §13.3) against a
 * real Postgres (the staging copy). Skipped when TEST_DATABASE_URL is unset.
 * The switch row is only changed inside a transaction that is rolled back, and
 * every fee posted there rolls back with it. Test orders are dated in 2100, so
 * the window sees no real order.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

class Rollback extends Error {}

describe.skipIf(!TEST_DATABASE_URL)("fee-on-delivery backlog (integration)", { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4 });
  const db = drizzle(client, { schema });
  const s = DB_SCHEMA;
  type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
  const tag = randomUUID().slice(0, 8);
  const buyer = randomUUID();
  const sellerIds: string[] = [];
  const orderIds: string[] = [];
  let categoryId: string;

  const WINDOW = { from: "2100-01-01T00:00:00.000Z", to: "2100-01-10T00:00:00.000Z" };
  const INSIDE = "2100-01-05T00:00:00Z";

  async function newSeller() {
    const id = randomUUID();
    sellerIds.push(id);
    const sub = `fb-${tag}-${sellerIds.length}`;
    await createAuthUsers(id);
    await db.insert(s.users).values({ id, isGuest: false, role: "seller" });
    await db.insert(s.sellers).values({
      id,
      businessName: sub,
      displayName: sub,
      slug: sub,
      subdomain: sub,
      supportEmail: "fb@example.com",
      status: "approved",
    });
    await db
      .insert(s.sellerWallet)
      .values({ sellerId: id, balance: "0", currency: "EGP" })
      .onConflictDoUpdate({ target: s.sellerWallet.sellerId, set: { currency: "EGP" } });
    const [product] = await db
      .insert(s.products)
      .values({ sellerId: id, categoryId, status: "active", quantity: "10", sku: `fb-${tag}-${sellerIds.length}` })
      .returning({ id: s.products.id });
    return { id, productId: product!.id };
  }

  type Seller = Awaited<ReturnType<typeof newSeller>>;

  async function order(opts: {
    lines: Array<{ seller: Seller; status?: string; cents?: number }>;
    status?: string;
    createdAt?: string;
    metadata?: Record<string, unknown>;
    isTest?: boolean;
    paymentMethod?: string;
    paymentStatus?: string;
    paidAt?: string | null;
  }) {
    const [row] = await db
      .insert(s.orders)
      .values({
        orderNumber: `FB-${tag}-${orderIds.length}`,
        userId: buyer,
        subtotal: "0",
        totalAmount: "0",
        status: opts.status ?? "confirmed",
        paymentMethod: opts.paymentMethod ?? "cash_on_delivery",
        paymentStatus: opts.paymentStatus ?? "pending",
        paidAt: opts.paidAt ?? null,
        metadata: opts.metadata ?? null,
        isTest: opts.isTest ?? false,
        createdAt: opts.createdAt ?? INSIDE,
      } as typeof s.orders.$inferInsert)
      .returning({ id: s.orders.id });
    orderIds.push(row!.id);
    await db.insert(s.orderItems).values(
      opts.lines.map(({ seller, status, cents }) => ({
        orderId: row!.id,
        productId: seller.productId,
        sellerId: seller.id,
        sku: "sku",
        productName: "Item",
        price: "100.00",
        quantity: 1,
        subtotal: "100.00",
        total: "100.00",
        commissionAmount: "1.62",
        commissionRate: 0.0162,
        sellerEarning: "98.38",
        status: (status ?? opts.status ?? "confirmed") as "confirmed",
        metadata: { platformFee: { feeUsdCents: cents ?? 3, feePiastres: 162 } },
      }))
    );
    return row!.id;
  }

  const fees = (tx: Tx, sellerId: string, orderId?: string) =>
    tx
      .select({ amount: s.walletTransactions.amount, metadata: s.walletTransactions.metadata })
      .from(s.walletTransactions)
      .where(
        and(
          eq(s.walletTransactions.sellerId, sellerId),
          eq(s.walletTransactions.type, "fee"),
          ...(orderId ? [eq(s.walletTransactions.referenceId, orderId)] : [])
        )
      );

  /** Runs `fn` with the switch set as given, then rolls everything back. */
  async function withSwitch(on: boolean, fn: (tx: Tx) => Promise<void>) {
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`
          INSERT INTO platform_switches (key, enabled, changed_at)
          VALUES (${FEE_ON_DELIVERY_SWITCH}, ${on}, ${WINDOW.to}::timestamptz)
          ON CONFLICT (key) DO UPDATE SET enabled = excluded.enabled, changed_at = excluded.changed_at
        `);
        // The backlog's snapshots are legacy USD ones: charged in EGP at the conversion rate (3 cents x 50 = EGP 1.50).
        await tx.execute(sql`UPDATE billing_settings SET egp_conversion_rate = 50 WHERE id`);
        await fn(tx);
        throw new Rollback();
      })
    ).rejects.toBeInstanceOf(Rollback);
  }

  beforeAll(async () => {
    const [category] = await db.select({ id: s.categories.id }).from(s.categories).limit(1);
    categoryId = category!.id;
    await createAuthUsers(buyer);
    await db.insert(s.users).values({ id: buyer, isGuest: false, role: "customer" });
  });

  afterAll(async () => {
    if (orderIds.length) await db.delete(s.orderItems).where(inArray(s.orderItems.orderId, orderIds));
    if (sellerIds.length) {
      await db.delete(s.sellerSubdomainRedirects).where(inArray(s.sellerSubdomainRedirects.sellerId, sellerIds));
      await db.delete(s.users).where(inArray(s.users.id, sellerIds));
    }
    if (orderIds.length) await db.delete(s.orders).where(inArray(s.orders.id, orderIds));
    await db.delete(s.users).where(eq(s.users.id, buyer));
    await client.end();
  });

  it("charges every created order in the window once, whatever its status, and skips what placement wouldn't charge", async () => {
    const a = await newSeller();
    const b = await newSeller();
    const delivered = await order({ lines: [{ seller: a }], status: "delivered" });
    const cancelled = await order({ lines: [{ seller: a }], status: "cancelled" });
    const returned = await order({ lines: [{ seller: a, status: "returned" }], status: "returned" });
    const split = await order({ lines: [{ seller: a, status: "cancelled" }, { seller: b }] });
    const paidCardRefunded = await order({
      lines: [{ seller: a }],
      status: "refunded",
      paymentMethod: "online_payment",
      paymentStatus: "refunded",
      paidAt: INSIDE,
    });
    const heldPart = await order({ lines: [{ seller: a }, { seller: b }], metadata: { feeHolds: { [a.id]: ["junk_name"] } } });
    const testOrder = await order({ lines: [{ seller: a }], isTest: true });
    const unpaidCard = await order({ lines: [{ seller: a }], status: "cancelled", paymentMethod: "online_payment" });
    const stillPaying = await order({ lines: [{ seller: a }], status: "payment_processing", paymentMethod: "online_payment" });
    const link = await order({ lines: [{ seller: a }], status: "cancelled", metadata: { manualOrder: { awaitingCustomer: true } } });
    const pro = await order({ lines: [{ seller: b, cents: 0 }] });
    const before = await order({ lines: [{ seller: a }], createdAt: "2099-12-31T23:59:59Z" });
    const after = await order({ lines: [{ seller: a }], createdAt: WINDOW.to });

    await withSwitch(false, async (tx) => {
      // Already charged at delivery while the switch was on: never charged again.
      const deliveredB = await order({ lines: [{ seller: b, status: "delivered" }], status: "delivered" });
      await creditSellerOnDelivery(tx, deliveredB);

      const dry = await chargeFeeOnDeliveryBacklog(tx, { window: WINDOW });
      expect(dry.refusedSwitchOn).toBe(false);
      expect(dry.plan.total).toEqual({ orders: 6, entries: 7, usdCents: 21, inactiveWalletEntries: 0 });
      expect(dry.plan.byStatus.cancelled).toEqual({ orders: 1, entries: 1, usdCents: 3, inactiveWalletEntries: 0 });
      expect(dry.plan.byStatus.confirmed).toEqual({ orders: 2, entries: 3, usdCents: 9, inactiveWalletEntries: 0 });
      expect(await fees(tx, a.id)).toEqual([]); // the dry run writes nothing

      const applied = await chargeFeeOnDeliveryBacklog(tx, { window: WINDOW, dryRun: false });
      expect(applied).toMatchObject({ charged: 6, entries: 7, unchanged: 0, failed: 0 });
      for (const charged of [delivered, cancelled, returned, split, paidCardRefunded]) {
        expect(await fees(tx, a.id, charged)).toEqual([
          expect.objectContaining({ amount: "-1.50", metadata: { chargedAt: "backlog" } }),
        ]);
      }
      expect(await fees(tx, b.id, split)).toHaveLength(1);
      expect(await fees(tx, b.id, heldPart)).toHaveLength(1);
      for (const skipped of [heldPart, testOrder, unpaidCard, stillPaying, link, before, after]) {
        expect(await fees(tx, a.id, skipped)).toEqual([]);
      }
      expect(await fees(tx, b.id, pro)).toEqual([]);
      expect(await fees(tx, b.id, deliveredB)).toEqual([expect.objectContaining({ metadata: { chargedAt: "delivered" } })]);

      // Idempotent: a re-run finds and charges nothing.
      const again = await chargeFeeOnDeliveryBacklog(tx, { window: WINDOW, dryRun: false });
      expect(again.plan.total.orders).toBe(0);
      expect(again).toMatchObject({ charged: 0, entries: 0 });

      // Placement and delivery after the backlog never charge twice; the held part still pays on delivery.
      await chargeOrderPlacementFee(tx, delivered);
      await creditSellerOnDelivery(tx, delivered);
      expect(await fees(tx, a.id, delivered)).toHaveLength(1);
      await tx.update(s.orderItems).set({ status: "delivered" }).where(eq(s.orderItems.orderId, heldPart));
      await creditSellerOnDelivery(tx, heldPart);
      expect(await fees(tx, a.id, heldPart)).toEqual([expect.objectContaining({ metadata: { chargedAt: "delivered" } })]);
    });
  });

  it("refuses to run while the switch is still on", async () => {
    const a = await newSeller();
    const id = await order({ lines: [{ seller: a }], status: "cancelled" });
    await withSwitch(true, async (tx) => {
      const result = await chargeFeeOnDeliveryBacklog(tx, { window: WINDOW, dryRun: false });
      expect(result.refusedSwitchOn).toBe(true);
      expect(await fees(tx, a.id, id)).toEqual([]);
    });
  });

  it("switch off: placement charges new orders again", async () => {
    const a = await newSeller();
    const id = await order({ lines: [{ seller: a }], createdAt: "2100-02-01T00:00:00Z" });
    await withSwitch(false, async (tx) => {
      await chargeOrderPlacementFee(tx, id);
      expect(await fees(tx, a.id, id)).toEqual([expect.objectContaining({ metadata: { chargedAt: "placed" } })]);
    });
  });
});
