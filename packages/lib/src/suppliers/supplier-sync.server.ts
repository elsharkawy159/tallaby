import { invalidateProductInventory } from "@workspace/cache/invalidate";
import { broadcastInvalidation } from "@workspace/cache/broadcast";
import {
  and,
  db,
  eq,
  inArray,
  isNotNull,
  isNull,
  orderItems,
  products,
  productTranslations,
  productVariants,
  sellerNotifications,
  shipmentCarrierEvents,
  shipments,
  sql,
  storeIntegrations,
  stores,
  orders,
  supplierProducts,
} from "@workspace/db";
import { orderStockLinesOf, restoreStock, setStockContext, stockResultSource, type StockResult } from "@workspace/db/inventory";
import { logServerError } from "@workspace/db/log";
import { SUPPLIER_PROVIDERS, type SupplierProvider } from "../integrations/registry";
import { formatDecimal, pickProductTitle } from "../orders/place-order.lib";
import { toPiastres } from "../orders/platform-fee.lib";
import { applySellerShipmentStatus } from "../shipping/apply-seller-shipment.server";
import { bostaStatusPath } from "../shipping/bosta/bosta-states.lib";
import { isShippingStatus, type ShippingStatus } from "../shipping/shipment-status.lib";
import {
  callSupplier,
  getSupplierAccount,
  openSupplier,
  recordSupplierCall,
  type SupplierAccount,
  type SupplierDeps,
} from "./supplier-connection.server";
import { writeSupplierCost } from "./supplier-import.server";
import { SUPPLIER_CREATING, SUPPLIER_UNKNOWN } from "./supplier-order.lib";
import { stockTarget, supplierCost } from "./supplier-products.lib";
import { SUPPLIER_CLAIM_STALE_SECONDS } from "./supplier-send.server";
import type { SupplierAdapter, SupplierOrderState, SupplierProduct } from "./supplier.types";

/**
 * Follows orders and products at the suppliers (ROADMAP.md F-99, design §5).
 * Both run from a cron: the oldest first, one store after another, until the
 * deadline. A store whose supplier doesn't answer never stops the next one.
 */

/** The parcel isn't with a courier, so a supplier that cancels ends the order. */
const CANCELLABLE: readonly ShippingStatus[] = ["pending", "assigned", "failed"];
const FINAL = sql`('delivered', 'returned', 'cancelled')`;
/** Products asked about in one call. */
const PRODUCT_BATCH = 50;

export type SupplierSyncOptions = SupplierDeps & { limit?: number; staleMinutes?: number; deadlineMs?: number };

const staleFor = (minutes: number, column: typeof shipments.lastSyncedAt | typeof supplierProducts.lastSyncedAt) =>
  sql`(${column} IS NULL OR ${column} <= now() - make_interval(mins => ${minutes}))`;

export type SupplierShipmentRef = {
  id: string;
  orderId: string;
  sellerId: string;
  status: string;
  externalStateCode: number | null;
  externalState: string | null;
  carrier: string;
};

function isAlreadyUpdated(error: unknown): boolean {
  return error instanceof Error && error.message.startsWith("Shipment was already updated");
}

/** The legal steps from `current` to `target`; empty when the target isn't ahead. */
function stepsTo(current: ShippingStatus, target: ShippingStatus): ShippingStatus[] {
  if (target === "cancelled") return CANCELLABLE.includes(current) ? ["cancelled"] : [];
  // Couriers try again after a failed attempt, which the shared path (made for Bosta's final "failed") doesn't allow.
  if (current === "failed" && target === "out_for_delivery") return ["out_for_delivery"];
  if (current === "failed" && target === "delivered") return ["out_for_delivery", "delivered"];
  return bostaStatusPath(current, target);
}

/** The supplier called the order off before it left: the order is cancelled and its stock goes back, together. */
async function cancelBySupplier(shipment: SupplierShipmentRef, from: ShippingStatus): Promise<void> {
  const lines = await db.query.orderItems.findMany({
    where: eq(orderItems.orderId, shipment.orderId),
    with: { product: { columns: { storeId: true, categoryId: true, brandId: true } } },
  });
  let restored: StockResult[] = [];
  await applySellerShipmentStatus({
    orderId: shipment.orderId,
    sellerId: shipment.sellerId,
    shipmentId: shipment.id,
    status: "cancelled",
    expectedFromStatus: from,
    inTransaction: async (tx) => {
      restored = await restoreStock(tx, orderStockLinesOf(lines), { reason: "cancel", orderId: shipment.orderId });
    },
  });
  if (restored.length === 0) return;
  await broadcastInvalidation(
    invalidateProductInventory(
      restored.flatMap((result) => {
        const source = stockResultSource(lines, result.id);
        if (!source) return [];
        const { sellerId, product } = source.line;
        const snapshot = {
          id: source.productId,
          sellerId,
          storeId: product?.storeId ?? null,
          // A bundle item's own category and brand aren't loaded: its product and store tags cover it.
          categoryId: source.bundleItem ? null : (product?.categoryId ?? null),
          brandId: source.bundleItem ? null : (product?.brandId ?? null),
        };
        return [{ snapshot, stockBoundaryCrossed: result.stockBoundaryCrossed }];
      }),
    ),
    "backend",
  );
}

/**
 * Records where an order stands at its supplier and moves the shipment
 * forward, one legal step at a time and never back, through the same function
 * every carrier uses. A state we don't know is kept as text and moves nothing.
 */
export async function applySupplierState(
  shipment: SupplierShipmentRef,
  state: SupplierOrderState,
): Promise<{ status: string; moved: ShippingStatus[] }> {
  const current: ShippingStatus = isShippingStatus(shipment.status) ? shipment.status : "pending";
  const text = state.text.slice(0, 200);
  const changed = state.code !== shipment.externalStateCode || text !== shipment.externalState;
  const lateCancel = state.status === "cancelled" && current !== "cancelled" && !CANCELLABLE.includes(current);
  const attention = lateCancel || state.status === "failed";

  await db
    .update(shipments)
    .set({
      externalStateCode: state.code,
      externalState: text,
      needsAttention: attention,
      lastError: attention ? (state.reason?.trim() || text).slice(0, 500) : null,
      lastSyncedAt: sql`now()`,
      updatedAt: sql`now()`,
    })
    .where(eq(shipments.id, shipment.id));
  if (changed) {
    await db
      .insert(shipmentCarrierEvents)
      .values({
        shipmentId: shipment.id,
        carrier: shipment.carrier,
        stateCode: state.code,
        stateText: text,
        exceptionReason: state.reason?.slice(0, 500) ?? null,
        occurredAt: new Date().toISOString(),
        payload: { source: "sync" },
      })
      .onConflictDoNothing();
    if (!state.status) logServerError("integration", "unknown supplier state", { provider: shipment.carrier, state: text });
  }

  // Tried on every look, so a move that failed half way is finished by the next one.
  if (!state.status || lateCancel || state.status === current) return { status: current, moved: [] };
  const moved: ShippingStatus[] = [];
  let from = current;
  try {
    for (const step of stepsTo(current, state.status)) {
      if (step === "cancelled") await cancelBySupplier(shipment, from);
      else {
        await applySellerShipmentStatus({
          orderId: shipment.orderId,
          sellerId: shipment.sellerId,
          shipmentId: shipment.id,
          status: step,
          expectedFromStatus: from,
          failureReason: step === "failed" ? (state.reason ?? text) : undefined,
        });
      }
      moved.push(step);
      from = step;
    }
  } catch (error) {
    // Moved by someone else meanwhile; the next look goes on from there.
    if (!isAlreadyUpdated(error)) throw error;
  }
  return { status: from, moved };
}

type StoreKey = { storeId: string; sellerId: string; provider: string };

/** Rows of one store and supplier together, in the order they came. */
function byStore<T extends StoreKey>(rows: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = `${row.storeId}:${row.provider}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.values()];
}

/** The store's working account and its adapter, or null when nothing may be asked. */
async function openStore({ storeId, sellerId, provider }: StoreKey, deps: SupplierDeps): Promise<{ adapter: SupplierAdapter; account: SupplierAccount } | null> {
  const adapter = await openSupplier(provider as SupplierProvider, deps);
  const account = adapter && (await getSupplierAccount(sellerId, storeId, provider as SupplierProvider));
  return adapter && account?.status === "connected" ? { adapter, account } : null;
}

/** Sends that died in the middle: the seller has to look at the supplier. */
async function markStoppedSends(): Promise<void> {
  await db
    .update(shipments)
    .set({ externalState: SUPPLIER_UNKNOWN, needsAttention: true, updatedAt: sql`now()` })
    .where(
      and(
        inArray(shipments.carrier, [...SUPPLIER_PROVIDERS]),
        eq(shipments.externalState, SUPPLIER_CREATING),
        isNull(shipments.externalId),
        sql`${shipments.updatedAt} < now() - make_interval(secs => ${SUPPLIER_CLAIM_STALE_SECONDS})`,
      ),
    );
}

/** Asks the suppliers where the open orders are, and moves them. */
export async function syncSupplierOrders(options: SupplierSyncOptions = {}): Promise<{ checked: number; moved: number; failed: number }> {
  const { limit = 200, staleMinutes = 15, deadlineMs = 120_000, ...deps } = options;
  const deadline = Date.now() + deadlineMs;
  const totals = { checked: 0, moved: 0, failed: 0 };
  await markStoppedSends();

  // By store and supplier, not by the integration row: connecting again makes a new one.
  const rows = await db
    .select({
      id: shipments.id,
      orderId: shipments.orderId,
      sellerId: storeIntegrations.sellerId,
      status: shipments.status,
      externalId: shipments.externalId,
      externalStateCode: shipments.externalStateCode,
      externalState: shipments.externalState,
      carrier: storeIntegrations.provider,
      provider: storeIntegrations.provider,
      storeId: storeIntegrations.storeId,
    })
    .from(shipments)
    .innerJoin(orders, eq(orders.id, shipments.orderId))
    .innerJoin(
      storeIntegrations,
      and(
        eq(storeIntegrations.storeId, orders.storeId),
        eq(storeIntegrations.provider, shipments.carrier),
        eq(storeIntegrations.sellerId, shipments.sellerId),
        eq(storeIntegrations.status, "connected"),
      ),
    )
    .innerJoin(stores, and(eq(stores.id, storeIntegrations.storeId), isNull(stores.deletedAt)))
    .where(
      and(
        inArray(shipments.carrier, [...SUPPLIER_PROVIDERS]),
        isNotNull(shipments.externalId),
        sql`${shipments.status} NOT IN ${FINAL}`,
        staleFor(staleMinutes, shipments.lastSyncedAt),
      ),
    )
    .orderBy(sql`${shipments.lastSyncedAt} ASC NULLS FIRST`)
    .limit(limit);

  for (const list of byStore(rows)) {
    if (Date.now() >= deadline) break;
    const open = await openStore(list[0]!, deps);
    if (!open) {
      // Behind the others, or a store that can't be asked would come first on every run.
      await db.update(shipments).set({ lastSyncedAt: sql`now()` }).where(inArray(shipments.id, list.map((row) => row.id)));
      continue;
    }
    for (const row of list) {
      if (Date.now() >= deadline) break;
      totals.checked += 1;
      const looked = () => db.update(shipments).set({ lastSyncedAt: sql`now()` }).where(eq(shipments.id, row.id));
      try {
        const answer = await callSupplier(() => open.adapter.getOrder(open.account.secret, row.externalId!));
        await recordSupplierCall(open.account, answer.ok ? "ok" : answer.error);
        if (!answer.ok) {
          totals.failed += 1;
          // The others of this store wait for the next run, which starts with them.
          await looked();
          break;
        }
        if (!answer.data) {
          await db
            .update(shipments)
            .set({ needsAttention: true, lastError: "supplier_order_missing", lastSyncedAt: sql`now()`, updatedAt: sql`now()` })
            .where(eq(shipments.id, row.id));
          continue;
        }
        const result = await applySupplierState(row, answer.data);
        if (result.moved.length > 0) totals.moved += 1;
      } catch (error) {
        totals.failed += 1;
        logServerError("integration", "supplier order not updated", { orderId: row.orderId, provider: row.provider }, error);
        await looked();
      }
    }
  }
  return totals;
}

type LinkRow = StoreKey & {
  id: string;
  supplierProductId: string;
  productId: string;
  variantId: string | null;
  cost: string;
  minPrice: string;
  available: boolean;
  quantity: string | null;
  trackStock: boolean;
  price: unknown;
  variantStock: number | null;
  variantPrice: unknown;
  categoryId: string | null;
  brandId: string | null;
};

/** The price a shopper pays for one, in piastres; null when it can't be read. */
function sellingPrice(row: LinkRow): number | null {
  for (const price of [row.variantPrice, row.price]) {
    const final = (price as { final?: unknown } | null)?.final;
    if (typeof final === "number" || typeof final === "string") return toPiastres(final);
  }
  return null;
}

/** One bell per product and minimum. */
async function tellPriceLow(row: LinkRow, minPiastres: number, currency: string): Promise<void> {
  const titles = await db
    .select({ locale: productTranslations.locale, title: productTranslations.title })
    .from(productTranslations)
    .where(eq(productTranslations.productId, row.productId));
  await db
    .insert(sellerNotifications)
    .values({
      sellerId: row.sellerId,
      storeId: row.storeId,
      type: "supplier_price_low",
      data: {
        productId: row.productId,
        storeId: row.storeId,
        name: pickProductTitle(titles, "ar", null, row.supplierProductId),
        amount: formatDecimal(minPiastres / 100),
        currency,
      },
      dedupeKey: `supplier_price_low:${row.productId}:${minPiastres}`,
    })
    .onConflictDoNothing();
}

/** Writes what the supplier says about one product or option. Never touches the seller's price. */
async function applyProduct(row: LinkRow, offer: SupplierProduct | null): Promise<boolean> {
  const available = offer?.available ?? false;
  const cost = offer ? formatDecimal(supplierCost(offer) / 100) : row.cost;
  const minPrice = offer ? formatDecimal(offer.minPricePiastres / 100) : row.minPrice;
  const costChanged = cost !== row.cost;
  const current = row.variantId ? row.variantStock : Number(row.quantity ?? 0);
  // Untracked stock stays the seller's choice.
  const target = row.trackStock && current !== null ? stockTarget(available, current) : null;
  const changed = costChanged || minPrice !== row.minPrice || available !== row.available || target !== null;

  const stockMoved = await db.transaction(async (tx) => {
    await tx
      .update(supplierProducts)
      .set({ cost, minPrice, available, lastSyncedAt: sql`now()`, ...(changed ? { updatedAt: sql`now()` } : {}) })
      .where(eq(supplierProducts.id, row.id));
    if (costChanged && offer) {
      // A product has one cost: its dearest option's, as when it was added.
      const [dearest] = await tx
        .select({ cost: sql<string>`max(${supplierProducts.cost})` })
        .from(supplierProducts)
        .where(and(eq(supplierProducts.productId, row.productId), isNull(supplierProducts.unlinkedAt)));
      await writeSupplierCost(tx, row.productId, toPiastres(dearest?.cost), offer.currency);
    }
    if (target === null) return false;
    // Only over the number that was read: a sale at the same moment is kept, and the next run looks again.
    await setStockContext(tx, { reason: "import", storeId: row.storeId });
    const written = row.variantId
      ? await tx
          .update(productVariants)
          .set({ stock: target, updatedAt: sql`now()` })
          .where(and(eq(productVariants.id, row.variantId), eq(productVariants.stock, current!)))
          .returning({ id: productVariants.id })
      : await tx
          .update(products)
          .set({ quantity: String(target), updatedAt: sql`now()` })
          .where(and(eq(products.id, row.productId), sql`${products.quantity} = ${current}::numeric`))
          .returning({ id: products.id });
    return written.length > 0;
  });

  if (stockMoved) {
    const snapshot = { id: row.productId, sellerId: row.sellerId, storeId: row.storeId, categoryId: row.categoryId, brandId: row.brandId };
    await broadcastInvalidation(invalidateProductInventory([{ snapshot, stockBoundaryCrossed: target === 0 || current === 0 }]), "backend");
  }
  const price = sellingPrice(row);
  if (offer && price !== null && price < offer.minPricePiastres) await tellPriceLow(row, offer.minPricePiastres, offer.currency);
  return changed;
}

/** Keeps stock, cost and lowest price of the linked products as the supplier has them. */
export async function syncSupplierProducts(options: SupplierSyncOptions = {}): Promise<{ checked: number; changed: number; failed: number }> {
  const { limit = 500, staleMinutes = 240, deadlineMs = 120_000, ...deps } = options;
  const deadline = Date.now() + deadlineMs;
  const totals = { checked: 0, changed: 0, failed: 0 };

  const rows: LinkRow[] = await db
    .select({
      id: supplierProducts.id,
      storeId: supplierProducts.storeId,
      sellerId: supplierProducts.sellerId,
      provider: supplierProducts.provider,
      supplierProductId: supplierProducts.supplierProductId,
      productId: supplierProducts.productId,
      variantId: supplierProducts.variantId,
      cost: supplierProducts.cost,
      minPrice: supplierProducts.minPrice,
      available: supplierProducts.available,
      quantity: products.quantity,
      trackStock: products.trackStock,
      price: products.price,
      variantStock: productVariants.stock,
      variantPrice: productVariants.price,
      categoryId: products.categoryId,
      brandId: products.brandId,
    })
    .from(supplierProducts)
    .innerJoin(products, eq(products.id, supplierProducts.productId))
    .leftJoin(productVariants, eq(productVariants.id, supplierProducts.variantId))
    .innerJoin(
      storeIntegrations,
      and(
        eq(storeIntegrations.storeId, supplierProducts.storeId),
        eq(storeIntegrations.provider, supplierProducts.provider),
        eq(storeIntegrations.sellerId, supplierProducts.sellerId),
        eq(storeIntegrations.status, "connected"),
      ),
    )
    .innerJoin(stores, and(eq(stores.id, storeIntegrations.storeId), isNull(stores.deletedAt)))
    .where(
      and(
        isNull(supplierProducts.unlinkedAt),
        isNull(products.deletedAt),
        isNull(products.purgedAt),
        staleFor(staleMinutes, supplierProducts.lastSyncedAt),
      ),
    )
    .orderBy(sql`${supplierProducts.lastSyncedAt} ASC NULLS FIRST`)
    .limit(limit);

  for (const list of byStore(rows)) {
    if (Date.now() >= deadline) break;
    const open = await openStore(list[0]!, deps);
    if (!open) {
      await db.update(supplierProducts).set({ lastSyncedAt: sql`now()` }).where(inArray(supplierProducts.id, list.map((row) => row.id)));
      continue;
    }
    for (let start = 0; start < list.length && Date.now() < deadline; start += PRODUCT_BATCH) {
      const batch = list.slice(start, start + PRODUCT_BATCH);
      const answer = await callSupplier(() => open.adapter.getProducts(open.account.secret, batch.map((row) => row.supplierProductId)));
      await recordSupplierCall(open.account, answer.ok ? "ok" : answer.error);
      if (!answer.ok) {
        totals.failed += batch.length;
        // Looked at, nothing changed: other stores go first on the next run.
        await db.update(supplierProducts).set({ lastSyncedAt: sql`now()` }).where(inArray(supplierProducts.id, batch.map((row) => row.id)));
        break;
      }
      // A price in another currency can't be compared or sold here, so it counts as gone.
      const offers = new Map(answer.data.filter((offer) => offer.currency === open.account.currency).map((offer) => [offer.id, offer]));
      for (const row of batch) {
        totals.checked += 1;
        try {
          if (await applyProduct(row, offers.get(row.supplierProductId) ?? null)) totals.changed += 1;
        } catch (error) {
          totals.failed += 1;
          logServerError("integration", "supplier product not updated", { productId: row.productId, provider: row.provider }, error);
        }
      }
    }
  }
  return totals;
}
