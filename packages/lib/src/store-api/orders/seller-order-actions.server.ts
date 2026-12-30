import { invalidateProductInventory, type CacheInvalidation } from "@workspace/cache/invalidate";
import {
  and,
  db,
  eq,
  inArray,
  isNull,
  orderItems,
  orders,
  productVariants,
  products,
  shipments,
  sql,
  userWalletTransactions,
} from "@workspace/db";
import { cancelPendingAffiliateCommission, reverseAffiliateCommission } from "@workspace/db/affiliates";
import {
  decrementStock,
  ensureStockAtLeast,
  InsufficientStockError,
  mergeStockLines,
  orderLineStockLines,
  orderStockLinesOf,
  restoreStock,
  stockResultSource,
  type StockLine,
  type StockResult,
} from "@workspace/db/inventory";
import { enqueueOutbox } from "@workspace/db/outbox";
import { WALLET_REFERENCE_TYPES } from "@workspace/db/wallet";
import { notifyOrderWhatsApp, sendOrderEventEmail } from "../../orders";
import { orderStatusJobs, orderWhatsAppJob } from "../../orders/follow-ups.lib";
import { parseBundleSnapshot } from "../../products/bundles.lib";
import { applySellerShipmentStatus } from "../../shipping/apply-seller-shipment.server";
import { autoShipOrderWithBosta } from "../../shipping/bosta-ship.server";
import { isShippingStatus, type ShippingStatus } from "../../shipping/shipment-status.lib";
import { isAtSupplier, loadSupplierStandings } from "../../suppliers/supplier-state.server";
import { TALLABY_PAY_REFUND_REASONS } from "../../tallaby-pay";
import { countOpenTallabyPaySales, requestTallabyPayOrderRefund } from "../../tallaby-pay/server";
import { ACTION_SHIPMENT_STATUS, isOrderMoneyIn, isSellerHandledLine, resolveSellerOrderFlow, type SellerOrderAction } from "./order-flow.lib";
import { canRestockReturn, isReturnRestocked, isStockOnShelf, RETURN_RESTOCKED_KEY, resolveStockMove } from "./order-stock.lib";

/**
 * The writes behind every order button (ROADMAP.md F-17b). Moved out of the
 * dashboard's orders.server.ts so the dashboard, the public API and the
 * assistants run one and the same code. Server only, no `next/*`: what depends
 * on the app (purging the cache, work after the response) comes in as `effects`.
 *
 * Every function takes the seller id from the session or the verified token and
 * checks in SQL that the order has a line of theirs; `storeId`, when given (the
 * API works in one store), must also be the order's store.
 */

/** What the calling app does itself. */
export type SellerOrderEffects = {
  /** Purges the caches of products whose stock moved. Awaited in place: emails follow it. */
  invalidate: (invalidation: CacheInvalidation) => void | Promise<void>;
  /** Runs a task once the answer is sent, so the seller never waits on Bosta or WhatsApp. */
  after: (task: () => Promise<unknown>) => void;
};

/** An order line there isn't enough stock for. */
export type StockShortage = { title: string; need: number; have: number };

/** The seller's stock choices on one order move (ROADMAP.md F-42a). */
export type StockOptions = {
  /** A return: the items go back on the shelf. */
  restock?: boolean;
  /** Not enough stock: raise it to what the order needs, then carry on. */
  addMissingStock?: boolean;
};

/** An error the seller should read; `key` lives in the dashboard's "orders.errors". */
export class SellerOrderActionError extends Error {
  constructor(readonly key: string) {
    super(key);
  }
}

/** Statuses an order can be cancelled from: nothing has left yet. */
const CANCELLABLE_ORDER_STATUSES = ["pending", "confirmed", "shipping_soon", "shipped"] as const;
const CANCELLABLE_SHIPMENT_STATUSES = ["pending", "assigned"] as const;
/** Stages a paid Tallaby Pay order can be cancelled and refunded from (nothing has left yet). */
const TALLABY_PAY_CANCEL_STAGES: readonly string[] = ["new", "to_ship"];

/** Loads the order with everything the flow needs, scoped to this seller (and store, when given). */
export async function loadSellerOrder(orderId: string, sellerId: string, storeId?: string) {
  const order = await db.query.orders.findFirst({
    where: and(
      eq(orders.id, orderId),
      storeId ? eq(orders.storeId, storeId) : undefined,
      inArray(
        orders.id,
        db.select({ id: orderItems.orderId }).from(orderItems).where(eq(orderItems.sellerId, sellerId)),
      ),
    ),
    columns: { id: true, status: true, paymentStatus: true, isDigitalOnly: true, storeId: true, metadata: true, isTest: true, depositStatus: true },
    with: {
      shipments: { columns: { id: true, status: true, sellerId: true, externalId: true } },
      orderItems: {
        columns: {
          id: true,
          sellerId: true,
          productId: true,
          variantId: true,
          quantity: true,
          fulfillmentType: true,
          bundleItems: true,
        },
        with: { product: { columns: { storeId: true, categoryId: true, brandId: true } } },
      },
    },
  });
  if (!order) throw new SellerOrderActionError("notFound");

  const [walletDebit] = await db
    .select({ id: userWalletTransactions.id })
    .from(userWalletTransactions)
    .where(
      and(
        eq(userWalletTransactions.referenceType, WALLET_REFERENCE_TYPES.order),
        eq(userWalletTransactions.referenceId, orderId),
        eq(userWalletTransactions.type, "order_payment"),
        eq(userWalletTransactions.status, "completed"),
      ),
    )
    .limit(1);

  const supplier = (await loadSupplierStandings(db, [orderId])).get(orderId) ?? "none";
  const shipment = order.shipments[0] ?? null;
  const flow = resolveSellerOrderFlow({
    orderStatus: order.status,
    paymentStatus: order.paymentStatus,
    isDigitalOnly: order.isDigitalOnly,
    allLinesOwned: order.orderItems.every((i) => i.sellerId === sellerId),
    sellerFulfilled: order.orderItems.some(
      (i) => i.sellerId === sellerId && isSellerHandledLine(i.fulfillmentType),
    ),
    shipment: shipment
      ? { status: shipment.status, ownedBySeller: shipment.sellerId === sellerId, carrierManaged: Boolean(shipment.externalId) }
      : null,
    walletPaid: Boolean(walletDebit),
    isTest: order.isTest,
    depositStatus: order.depositStatus,
    supplier,
  });

  return { order, shipment, flow, supplier };
}

export type LoadedOrder = Awaited<ReturnType<typeof loadSellerOrder>>;

/** Answers whether what follows (Bosta, the shopper's WhatsApp) was saved with the change (0219). */
async function confirmOrder({ order }: LoadedOrder, sellerId: string): Promise<boolean> {
  const now = new Date().toISOString();
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(orders)
      .set({ status: "confirmed", processedAt: now, updatedAt: now })
      .where(and(eq(orders.id, order.id), eq(orders.status, "pending")))
      .returning({ id: orders.id });
    if (updated.length === 0) throw new SellerOrderActionError("alreadyUpdated");

    await tx
      .update(orderItems)
      .set({ status: "confirmed", updatedAt: now })
      .where(
        and(
          eq(orderItems.orderId, order.id),
          eq(orderItems.sellerId, sellerId),
          eq(orderItems.status, "pending"),
        ),
      );

    const ref = { orderId: order.id, storeId: order.storeId, sellerId };
    return enqueueOutbox(tx, [
      // Stores set to "ship with Bosta when I confirm" (BS-09).
      ...(order.storeId ? [{ kind: "bosta-auto-ship" as const, refId: order.id, storeId: order.storeId, sellerId }] : []),
      orderWhatsAppJob(ref, "order_confirmed"),
    ]);
  });
}

/**
 * Cancels an order that hasn't left yet and wasn't paid in advance (the flow
 * hides cancel on prepaid orders; the guards here repeat it). Restocks the
 * lines and drops pending affiliate commission, like a customer cancel. No
 * money moves: nothing was collected.
 *
 * `tallabyPayRefund` (ROADMAP.md F-100d, design §5 "Cancel and refund"): the
 * order (or its deposit) was paid through Tallaby Pay, so the money is in
 * Tallaby's account. The order may be paid; in the same transaction its
 * pending sales get a refund request for Admin, so they never release. The
 * buyer's money goes back when an admin refunds it in EasyKash.
 */
async function cancelOrder(
  { order, shipment }: LoadedOrder,
  sellerId: string,
  effects: SellerOrderEffects,
  {
    tallabyPayRefund = false,
    refusePaidCancel = false,
    actorId = sellerId,
  }: { tallabyPayRefund?: boolean; refusePaidCancel?: boolean; actorId?: string } = {},
) {
  const now = new Date().toISOString();
  const stockLines = orderStockLines(order);

  const { stockResults, messagesSaved } = await db.transaction(async (tx) => {
    const updated = await tx
      .update(orders)
      .set({ status: "cancelled", cancelledAt: now, updatedAt: now })
      .where(
        and(
          eq(orders.id, order.id),
          inArray(orders.status, [...CANCELLABLE_ORDER_STATUSES]),
          tallabyPayRefund
            ? undefined
            : sql`coalesce(${orders.paymentStatus}::text, 'pending') not in ('paid', 'collected')`,
          // A deposit paid since the order was read: the API never cancels it.
          refusePaidCancel ? sql`${orders.depositStatus} IS DISTINCT FROM 'paid'` : undefined,
        ),
      )
      .returning({ id: orders.id });
    if (updated.length === 0) throw new SellerOrderActionError("alreadyUpdated");
    // Sent to its supplier since it was read (F-99): the send wins.
    if (await isAtSupplier(tx, order.id)) throw new SellerOrderActionError("atSupplier");

    await tx
      .update(orderItems)
      .set({ status: "cancelled", cancelledAt: now, updatedAt: now })
      .where(and(eq(orderItems.orderId, order.id), eq(orderItems.sellerId, sellerId)));

    if (shipment) {
      const cancelled = await tx
        .update(shipments)
        .set({ status: "cancelled", updatedAt: now })
        .where(
          and(
            eq(shipments.id, shipment.id),
            eq(shipments.sellerId, sellerId),
            inArray(shipments.status, [...CANCELLABLE_SHIPMENT_STATUSES]),
          ),
        )
        .returning({ id: shipments.id });
      if (cancelled.length === 0) throw new SellerOrderActionError("alreadyUpdated");
    }

    if (tallabyPayRefund) {
      const requested = await requestTallabyPayOrderRefund(tx, {
        orderId: order.id,
        sellerId,
        requestedBy: actorId,
        reason: TALLABY_PAY_REFUND_REASONS.sellerCancelled,
      });
      if (requested.length === 0) throw new SellerOrderActionError("alreadyUpdated");
    }

    const results = await restoreStock(tx, stockLines, { reason: "cancel", orderId: order.id, actorId });
    await cancelPendingAffiliateCommission(tx, order.id);
    const saved = await enqueueOutbox(
      tx,
      orderStatusJobs(
        { orderId: order.id, storeId: order.storeId, sellerId },
        { email: "cancelled", cancelledBy: "seller", whatsApp: "order_cancelled" },
      ),
    );
    return { stockResults: results, messagesSaved: saved };
  });

  await invalidateOrderStock(order, stockResults, effects);
  if (messagesSaved) return;
  await sendOrderEventEmail(order.id, "cancelled", "seller");
  // The shopper's WhatsApp update (F-109); a no-op while WhatsApp is off, never throws.
  await notifyOrderWhatsApp(order.id, "order_cancelled");
}

/** A bundle line (0188, F-07f) moves the items of its snapshot; any other line its own row. */
function orderStockLines(order: LoadedOrder["order"]): StockLine[] {
  return orderStockLinesOf(order.orderItems);
}

async function invalidateOrderStock(order: LoadedOrder["order"], stockResults: StockResult[], effects: SellerOrderEffects) {
  if (stockResults.length === 0) return;
  await effects.invalidate(
    invalidateProductInventory(
      stockResults.flatMap((r) => {
        const source = stockResultSource(order.orderItems, r.id);
        if (!source) return [];
        const item = source.line;
        return [
          {
            snapshot: {
              id: source.productId,
              sellerId: item.sellerId,
              // The product's own store, else the order's (F-87c); the seller tag still covers every store until the split.
              storeId: item.product?.storeId ?? order.storeId ?? null,
              // A bundle item's own category and brand aren't loaded: its product and store tags cover it.
              categoryId: source.bundleItem ? null : (item.product?.categoryId ?? null),
              brandId: source.bundleItem ? null : (item.product?.brandId ?? null),
            },
            stockBoundaryCrossed: r.stockBoundaryCrossed,
          },
        ];
      }),
    ),
  );
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * A cancelled order's stock went back on the shelf, so moving it back on its
 * way takes the stock again. Untracked (null-stock) variants are skipped, as
 * restoreStock skips them. Not enough stock stops the move.
 */
async function takeStockAgain(
  tx: Tx,
  order: LoadedOrder["order"],
  actorId: string,
  addMissingStock = false,
): Promise<StockResult[]> {
  const lines = orderStockLines(order);
  const variantIds = lines.filter((l) => l.kind === "variant").map((l) => l.id);
  const untracked = new Set<string>();
  if (variantIds.length > 0) {
    const rows = await tx
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(and(inArray(productVariants.id, variantIds), isNull(productVariants.stock)));
    for (const r of rows) untracked.add(r.id);
  }
  const tracked = lines.filter((l) => !(l.kind === "variant" && untracked.has(l.id)));
  try {
    if (addMissingStock) {
      await ensureStockAtLeast(tx, tracked, { reason: "edit", orderId: order.id, actorId });
    }
    return await decrementStock(tx, tracked, { reason: "order", orderId: order.id, actorId });
  } catch (error) {
    if (error instanceof InsufficientStockError) throw new SellerOrderActionError("outOfStock");
    throw error;
  }
}

/** Saves whether a returned order's items went back on the shelf. */
async function setReturnRestocked(tx: Tx, orderId: string, restocked: boolean, now: string) {
  await tx
    .update(orders)
    .set({
      metadata: restocked
        ? sql`coalesce(${orders.metadata}, '{}'::jsonb) || ${JSON.stringify({ [RETURN_RESTOCKED_KEY]: now })}::jsonb`
        : sql`coalesce(${orders.metadata}, '{}'::jsonb) - ${RETURN_RESTOCKED_KEY}`,
    })
    .where(eq(orders.id, orderId));
}

/**
 * What this move does to the stock (order-stock.lib.ts), in the move's own
 * transaction, so the stock and the status can't disagree.
 */
async function applyStockMove(
  tx: Tx,
  { order, flow }: LoadedOrder,
  /** Who moved the stock (stock_movements.actor_user_id): the signed-in user, the owner by default. */
  actorId: string,
  action: SellerOrderAction,
  { restock, addMissingStock }: StockOptions,
): Promise<StockResult[]> {
  // "Put back in stock" may have run since the order was read: look again, with the row held until this move commits.
  const [current] = await tx.select({ metadata: orders.metadata }).from(orders).where(eq(orders.id, order.id)).for("no key update");
  if (!current) throw new SellerOrderActionError("alreadyUpdated");
  const move = resolveStockMove({
    stockOnShelf: isStockOnShelf(flow.stage, current.metadata),
    action,
    restock,
  });
  let results: StockResult[] = [];
  if (move === "take") {
    results = await takeStockAgain(tx, order, actorId, addMissingStock);
  } else if (move === "restore") {
    results = await restoreStock(tx, orderStockLines(order), {
      reason: action === "return" ? "return" : "cancel",
      orderId: order.id,
      actorId,
    });
  }
  const restocked = action === "return" && Boolean(restock);
  if (restocked !== isReturnRestocked(current.metadata)) {
    await setReturnRestocked(tx, order.id, restocked, new Date().toISOString());
  }
  return results;
}

/** Shipment status each status change on a closed order lands on ("reopen" has its own write). */
const CORRECTION_SHIPMENT_STATUS: Partial<Record<SellerOrderAction, ShippingStatus>> = {
  ...ACTION_SHIPMENT_STATUS,
  cancel: "cancelled",
};

/**
 * Moves a closed order (delivered, returned, cancelled) to another status
 * (owner, 2026-10-31). Stock follows whether the items are on the shelf
 * (order-stock.lib.ts). No money moves here: leaving "delivered" keeps the delivery fee entry, and
 * delivering again never posts it twice (its claim is per order).
 */
async function correctClosedOrder(
  loaded: LoadedOrder,
  sellerId: string,
  action: SellerOrderAction,
  reason: string | undefined,
  stockOptions: StockOptions,
  effects: SellerOrderEffects,
  actorId: string = sellerId,
) {
  const { order } = loaded;
  let stockResults: StockResult[] = [];

  if (action === "reopen") {
    stockResults = await reopenOrder(loaded, sellerId, stockOptions, actorId);
  } else {
    const status = CORRECTION_SHIPMENT_STATUS[action];
    if (!status) throw new SellerOrderActionError("notAllowed");
    await moveShipment(loaded, sellerId, status, reason, async (tx) => {
      stockResults = await applyStockMove(tx, loaded, actorId, action, stockOptions);
      // A delivered order's commission may already be scheduled, not just pending.
      if (status === "cancelled") await reverseAffiliateCommission(tx, order.id);
    });
  }

  await invalidateOrderStock(order, stockResults, effects);
}

/** Back to "ready to ship": order and lines confirmed, shipment pending. */
async function reopenOrder(
  loaded: LoadedOrder,
  sellerId: string,
  stockOptions: StockOptions,
  actorId: string = sellerId,
): Promise<StockResult[]> {
  const { order, shipment } = loaded;
  const now = new Date().toISOString();
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(orders)
      .set({ status: "confirmed", updatedAt: now })
      .where(and(eq(orders.id, order.id), eq(orders.status, order.status ?? "pending")))
      .returning({ id: orders.id });
    if (updated.length === 0) throw new SellerOrderActionError("alreadyUpdated");

    await tx
      .update(orderItems)
      .set({ status: "confirmed", updatedAt: now })
      .where(and(eq(orderItems.orderId, order.id), eq(orderItems.sellerId, sellerId)));

    if (shipment) {
      const moved = await tx
        .update(shipments)
        .set({ status: "pending", failureReason: null, updatedAt: now })
        .where(
          and(
            eq(shipments.id, shipment.id),
            eq(shipments.sellerId, sellerId),
            eq(shipments.status, shipment.status),
          ),
        )
        .returning({ id: shipments.id });
      if (moved.length === 0) throw new SellerOrderActionError("alreadyUpdated");
    }

    return applyStockMove(tx, loaded, actorId, "reopen", stockOptions);
  });
}

async function moveShipment(
  { order, shipment }: LoadedOrder,
  sellerId: string,
  status: ShippingStatus,
  reason: string | undefined,
  inTransaction?: (tx: Tx) => Promise<void>,
) {
  if (status === "failed" && !reason) throw new SellerOrderActionError("reasonRequired");
  const from: ShippingStatus =
    shipment && isShippingStatus(shipment.status) ? shipment.status : "pending";

  try {
    await applySellerShipmentStatus({
      orderId: order.id,
      sellerId,
      shipmentId: shipment?.id ?? null,
      status,
      expectedFromStatus: from,
      expectedOrderStatus: order.status,
      failureReason: reason,
      inTransaction,
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Shipment was already updated")) {
      throw new SellerOrderActionError("alreadyUpdated");
    }
    throw error;
  }
}

/**
 * The one write behind every order button on /orders. The seller id comes
 * from the session; the order must have a line of theirs, and the move must
 * be one resolveSellerOrderFlow allows for the order as stored right now.
 * Status changes on a closed order run one order at a time only, so a bulk
 * move never reopens delivered or cancelled orders. With `refusePaidCancel` (the API
 * and assistants) an order with money in is never cancelled: that stays in the
 * dashboard.
 */
export async function runSellerOrderAction(
  sellerId: string,
  orderId: string,
  action: SellerOrderAction,
  reason: string | undefined,
  effects: SellerOrderEffects,
  {
    allowCorrections = false,
    refusePaidCancel = false,
    storeId: inStore,
    actorId = sellerId,
    ...stockOptions
  }: {
    allowCorrections?: boolean;
    refusePaidCancel?: boolean;
    storeId?: string;
    /** The signed-in user who acts (a staff member, F-09d), for actor columns; the owner by default. Never moves money. */
    actorId?: string;
  } & StockOptions = {},
): Promise<{ tallabyPayRefundRequested?: true } | void> {
  const loaded = await loadSellerOrder(orderId, sellerId, inStore);

  if (loaded.flow.readOnly) throw new SellerOrderActionError(`readOnly.${loaded.flow.readOnly}`);
  if (loaded.supplier === "held") throw new SellerOrderActionError("atSupplier");
  if (loaded.supplier === "unsent" && (action === "ship" || action === "deliver")) throw new SellerOrderActionError("supplierOrder");

  if (action === "cancel" && refusePaidCancel && isOrderMoneyIn(loaded.order, loaded.flow.prepaid)) {
    throw new SellerOrderActionError("paidCancel");
  }

  // Money paid through Tallaby Pay and not yet released: cancelling opens a
  // refund request for Admin instead of a silent cancel (F-100d). One order
  // at a time only, so a bulk cancel never sends refund requests.
  if (action === "cancel" && (await countOpenTallabyPaySales(db, orderId, sellerId)) > 0) {
    if (refusePaidCancel) throw new SellerOrderActionError("paidCancel");
    const { stage, carrierManaged } = loaded.flow;
    if (!allowCorrections || carrierManaged || !TALLABY_PAY_CANCEL_STAGES.includes(stage)) {
      throw new SellerOrderActionError("notAllowed");
    }
    await cancelOrder(loaded, sellerId, effects, { tallabyPayRefund: true, actorId });
    return { tallabyPayRefundRequested: true };
  }
  if (!loaded.flow.actions.includes(action)) {
    if (allowCorrections && loaded.flow.corrections.includes(action)) {
      await correctClosedOrder(loaded, sellerId, action, reason, stockOptions, effects, actorId);
      return;
    }
    throw new SellerOrderActionError("notAllowed");
  }

  if (action === "confirm") {
    if (await confirmOrder(loaded, sellerId)) return;
    // Stores set to "ship with Bosta when I confirm" (BS-09): after the response, so the seller never waits on Bosta.
    const storeId = loaded.order.storeId;
    if (storeId) {
      effects.after(() => autoShipOrderWithBosta(storeId, orderId, sellerId));
    }
    // The shopper's WhatsApp update (F-109), after the response; a no-op while WhatsApp is off.
    effects.after(() => notifyOrderWhatsApp(orderId, "order_confirmed"));
  }
  else if (action === "cancel") await cancelOrder(loaded, sellerId, effects, { refusePaidCancel, actorId });
  else {
    const status = ACTION_SHIPMENT_STATUS[action];
    if (!status) throw new SellerOrderActionError("notAllowed");
    let stockResults: StockResult[] = [];
    await moveShipment(
      loaded,
      sellerId,
      status,
      reason,
      action === "return"
        ? async (tx) => {
            stockResults = await applyStockMove(tx, loaded, actorId, action, stockOptions);
          }
        : undefined,
    );
    await invalidateOrderStock(loaded.order, stockResults, effects);
  }
}

/** Which items an order is short of, for the dialog that offers to add them. */
export async function loadStockShortage(orderId: string, sellerId: string): Promise<StockShortage[]> {
  const lines = await db
    .select({
      title: orderItems.productName,
      variantName: orderItems.variantName,
      need: orderItems.quantity,
      variantId: orderItems.variantId,
      productStock: products.quantity,
      trackStock: products.trackStock,
      variantStock: productVariants.stock,
      productId: orderItems.productId,
      bundleItems: orderItems.bundleItems,
    })
    .from(orderItems)
    .leftJoin(products, eq(products.id, orderItems.productId))
    .leftJoin(productVariants, eq(productVariants.id, orderItems.variantId))
    .where(and(eq(orderItems.orderId, orderId), eq(orderItems.sellerId, sellerId)));

  // A bundle line (0188, F-07f) takes its items' stock: list those, from the order's snapshot.
  if (lines.some((line) => parseBundleSnapshot(line.bundleItems))) return loadBundleStockShortage(lines, sellerId);

  return lines.flatMap((line) => {
    // An unlimited product (0138, F-51) is never short.
    if (line.trackStock === false) return [];
    const have = line.variantId ? line.variantStock : Number(line.productStock ?? 0);
    // An untracked (null-stock) variant is never short.
    if (have === null || have >= line.need) return [];
    return [
      {
        title: line.variantName ? `${line.title} (${line.variantName})` : line.title,
        need: line.need,
        have: Math.max(0, have),
      },
    ];
  });
}

/**
 * The shortage of an order with a bundle line: every line expanded into the
 * stock rows it takes (a bundle's snapshot items × the line's quantity), equal
 * rows merged as `decrementStock` sees them, read in one query per table for
 * the session seller's products only.
 */
async function loadBundleStockShortage(
  lines: { productId: string; variantId: string | null; need: number; title: string; variantName: string | null; bundleItems: unknown }[],
  sellerId: string,
): Promise<StockShortage[]> {
  const titles = new Map<string, string>();
  const keyOf = (productId: string, variantId: string | null) => `${productId}:${variantId ?? ""}`;
  for (const line of lines) {
    const snapshot = parseBundleSnapshot(line.bundleItems);
    if (snapshot) {
      for (const item of snapshot) {
        const key = keyOf(item.productId, item.variantId);
        if (!titles.has(key)) titles.set(key, item.variantName ? `${item.name} (${item.variantName})` : item.name);
      }
    } else {
      const key = keyOf(line.productId, line.variantId);
      if (!titles.has(key)) titles.set(key, line.variantName ? `${line.title} (${line.variantName})` : line.title);
    }
  }
  const rows = mergeStockLines(
    lines.flatMap((line) => orderLineStockLines({ productId: line.productId, variantId: line.variantId, quantity: line.need, bundleItems: line.bundleItems })),
  );
  const productIds = [...new Set(rows.map((row) => row.productId))];
  const variantIds = [...new Set(rows.flatMap((row) => (row.variantId ? [row.variantId] : [])))];
  const [productStock, variantStock] = await Promise.all([
    db
      .select({ id: products.id, quantity: products.quantity, trackStock: products.trackStock })
      .from(products)
      .where(and(inArray(products.id, productIds), eq(products.sellerId, sellerId))),
    variantIds.length
      ? db
          .select({ id: productVariants.id, productId: productVariants.productId, stock: productVariants.stock })
          .from(productVariants)
          .where(inArray(productVariants.id, variantIds))
      : Promise.resolve([]),
  ]);
  return rows.flatMap((row) => {
    const product = productStock.find((p) => p.id === row.productId);
    // Not this seller's product, or unlimited (0138, F-51): never short.
    if (!product || product.trackStock === false) return [];
    const variant = row.variantId ? variantStock.find((v) => v.id === row.variantId && v.productId === row.productId) : null;
    if (row.variantId && !variant) return [];
    const have = variant ? variant.stock : Number(product.quantity ?? 0);
    // An untracked (null-stock) variant is never short.
    if (have === null || have >= row.quantity) return [];
    return [{ title: titles.get(keyOf(row.productId, row.variantId)) ?? "", need: row.quantity, have: Math.max(0, have) }];
  });
}

/**
 * "Put back in stock" on a returned order: for a carrier return, or when the
 * seller left the box off and later finds the items are fine. The claim on the
 * order makes it work once, however many times it's pressed.
 */
export async function restockSellerReturn(
  sellerId: string,
  orderId: string,
  effects: SellerOrderEffects,
  storeId?: string,
  /** The signed-in user who acts (a staff member, F-09d); the owner by default. */
  actorId: string = sellerId,
): Promise<void> {
  const loaded = await loadSellerOrder(orderId, sellerId, storeId);
  const { order, flow } = loaded;
  if (flow.readOnly) throw new SellerOrderActionError(`readOnly.${flow.readOnly}`);
  if (!canRestockReturn(flow.stage, order.metadata, false)) throw new SellerOrderActionError("alreadyUpdated");

  const now = new Date().toISOString();
  const stockResults = await db.transaction(async (tx) => {
    const claimed = await tx
      .update(orders)
      .set({
        metadata: sql`coalesce(${orders.metadata}, '{}'::jsonb) || ${JSON.stringify({ [RETURN_RESTOCKED_KEY]: now })}::jsonb`,
        updatedAt: now,
      })
      // Still the return that was read: an order reopened meanwhile needs its items, so they don't go back.
      .where(and(eq(orders.id, order.id), eq(orders.status, order.status ?? "pending"), sql`${orders.metadata}->>${RETURN_RESTOCKED_KEY} IS NULL`))
      .returning({ id: orders.id });
    if (claimed.length === 0) throw new SellerOrderActionError("alreadyUpdated");
    return restoreStock(tx, orderStockLines(order), { reason: "return", orderId: order.id, actorId });
  });

  await invalidateOrderStock(order, stockResults, effects);
}
