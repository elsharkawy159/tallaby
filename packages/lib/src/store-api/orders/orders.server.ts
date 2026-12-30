import type { z } from "zod";
import { and, asc, db, desc, eq, gte, ilike, inArray, isNotNull, orders, shipments, sql, userWalletTransactions } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { WALLET_REFERENCE_TYPES } from "@workspace/db/wallet";
import { canReadCustomers, collectEffects, loadApiStore, requireScope, type StoreApiContext, type StoreApiOutcome, type StoreApiRunOptions } from "../context.server";
import { decodeCursor, encodeCursor, pageOf } from "../cursor.lib";
import { cairoDayEnd, cairoMidnight } from "../days.server";
import { parseStoreApiInput, StoreApiError } from "../errors.lib";
import { likePattern, orderSearchCondition, ownOrders, stagesCondition } from "./order-sql.server";
import {
  getOrderInputSchema,
  listOrdersInputSchema,
  runOrderActionInputSchema,
  runOrderActionsInputSchema,
  type allowedOrderActionsSchema,
  type ApiOrder,
  type listOrdersOutputSchema,
  type ListOrdersInput,
  type runOrderActionOutputSchema,
  type RunOrderActionInput,
  type RunOrderActionsInput,
  type runOrderActionsOutputSchema,
} from "./orders.dto";
import { apiOrderActions, orderActionError, orderFlowOf, toOrder, toOrderSummary, viewOnlyReason, type OrderRow } from "./orders.lib";
import type { SupplierStanding } from "../../suppliers/supplier-order.lib";
import { loadSupplierStandings } from "../../suppliers/supplier-state.server";
import { loadStockShortage, restockSellerReturn, runSellerOrderAction, SellerOrderActionError } from "./seller-order-actions.server";

/**
 * Orders of one store for the API and the assistants (ROADMAP.md F-17b). Every
 * query names the store and requires a line of the seller; a malformed, foreign
 * or other store's order is `not_found`. The moves are the dashboard's own.
 */

const inThisStore = (ctx: StoreApiContext) => and(eq(orders.storeId, ctx.storeId), ownOrders(ctx.sellerId));

/** When the order or its delivery last changed: a failed attempt only touches the shipment. */
const changedAtSql = sql`GREATEST(${orders.updatedAt}, (SELECT sh.updated_at FROM ${shipments} sh WHERE sh.order_id = ${orders.id}))`;

async function loadWalletPaid(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await db
    .select({ orderId: userWalletTransactions.referenceId })
    .from(userWalletTransactions)
    .where(
      and(
        eq(userWalletTransactions.referenceType, WALLET_REFERENCE_TYPES.order),
        eq(userWalletTransactions.type, "order_payment"),
        eq(userWalletTransactions.status, "completed"),
        inArray(userWalletTransactions.referenceId, ids),
      ),
    );
  return new Set(rows.flatMap((row) => (row.orderId ? [row.orderId] : [])));
}

type LoadedRows = { rows: OrderRow[]; walletPaid: Set<string>; suppliers: Map<string, SupplierStanding> };

/** Orders with everything the API shows, in the order of `ids`: a few queries whatever their number. */
async function loadOrderRows(ctx: StoreApiContext, ids: string[]): Promise<LoadedRows> {
  if (ids.length === 0) return { rows: [], walletPaid: new Set(), suppliers: new Map() };
  const [found, walletPaid, suppliers] = await Promise.all([
    db.query.orders.findMany({
      where: and(inArray(orders.id, ids), inThisStore(ctx)),
      columns: {
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true,
        paymentMethod: true,
        subtotal: true,
        shippingCost: true,
        discountAmount: true,
        totalAmount: true,
        paymentFeeAmount: true,
        couponCode: true,
        depositAmount: true,
        depositPercent: true,
        depositStatus: true,
        currency: true,
        notes: true,
        isDigitalOnly: true,
        isTest: true,
        metadata: true,
        orderSource: true,
        createdAt: true,
        updatedAt: true,
        shippedAt: true,
        deliveredAt: true,
        cancelledAt: true,
      },
      with: {
        user: { columns: { email: true, fullName: true, phone: true, isGuest: true } },
        userAddress_shippingAddressId: {
          columns: {
            fullName: true,
            phone: true,
            addressLine1: true,
            addressLine2: true,
            city: true,
            state: true,
            country: true,
            deliveryInstructions: true,
          },
        },
        shipments: {
          columns: { status: true, sellerId: true, externalId: true, carrier: true, trackingNumber: true, failureReason: true, updatedAt: true },
        },
        // Every line, so an order shared with another seller is recognised; toItems keeps only ours.
        orderItems: {
          columns: {
            id: true,
            sellerId: true,
            productId: true,
            variantId: true,
            productName: true,
            variantName: true,
            sku: true,
            quantity: true,
            price: true,
            total: true,
            fulfillmentType: true,
            customerInputs: true,
            preorderShipsAt: true,
            bundleItems: true,
          },
        },
      },
    }),
    loadWalletPaid(ids),
    loadSupplierStandings(db, ids),
  ]);
  const byId = new Map(found.map((row) => [row.id, row]));
  return { rows: ids.flatMap((id) => byId.get(id) ?? []), walletPaid, suppliers };
}

const viewOf = (ctx: StoreApiContext, { walletPaid, suppliers }: LoadedRows, orderId: string) => ({
  sellerId: ctx.sellerId,
  locale: ctx.locale,
  canReadCustomers: canReadCustomers(ctx),
  walletPaid: walletPaid.has(orderId),
  supplier: suppliers.get(orderId),
});

/** The store's orders: newest first, or oldest change first with `updatedSince`. Scope: store.read. */
export async function listOrders(ctx: StoreApiContext, input: ListOrdersInput): Promise<z.infer<typeof listOrdersOutputSchema>> {
  requireScope(ctx, "store.read");
  const v = parseStoreApiInput(listOrdersInputSchema, input);
  const bySync = v.updatedSince !== undefined;
  const list = bySync ? "orders.changed" : "orders.created";
  const after = decodeCursor(list, ["timestamp", "uuid"], v.cursor);
  await loadApiStore(ctx);

  const key = bySync ? changedAtSql : sql`${orders.createdAt}`;
  const position = after ? sql`(${key}, ${orders.id}) ${bySync ? sql`>` : sql`<`} (${after[0]}::timestamptz, ${after[1]}::uuid)` : undefined;
  // Without customers.read a name or phone search would tell who ordered.
  const search = !v.search
    ? undefined
    : canReadCustomers(ctx)
      ? orderSearchCondition(v.search)
      : ilike(orders.orderNumber, likePattern(v.search.replace(/^#/, "")));

  const found = await db
    // Nested: a one-table select strips the table name from a field's top-level columns.
    .select({ id: orders.id, key: sql<string>`${sql`${key}`}::text` })
    .from(orders)
    .where(
      and(
        inThisStore(ctx),
        isNotNull(orders.createdAt),
        v.includeTest ? undefined : eq(orders.isTest, false),
        v.status ? stagesCondition([v.status]) : undefined,
        v.paymentStatus ? eq(sql`coalesce(${orders.paymentStatus}::text, 'pending')`, v.paymentStatus) : undefined,
        v.from ? sql`${orders.createdAt} >= ${cairoMidnight(v.from)}` : undefined,
        v.to ? sql`${orders.createdAt} < ${cairoDayEnd(v.to)}` : undefined,
        v.updatedSince ? gte(changedAtSql, v.updatedSince) : undefined,
        search,
        position,
      ),
    )
    .orderBy(...(bySync ? [asc(key), asc(orders.id)] : [desc(orders.createdAt), desc(orders.id)]))
    .limit(v.limit + 1);

  const { page, nextCursor } = pageOf(found, v.limit, (row) => encodeCursor(list, [row.key, row.id]));
  const loaded = await loadOrderRows(ctx, page.map((row) => row.id));
  return { data: loaded.rows.map((row) => toOrderSummary(row, viewOf(ctx, loaded, row.id), { items: v.includeItems })), nextCursor };
}

async function readOrder(ctx: StoreApiContext, orderId: string): Promise<ApiOrder> {
  const loaded = await loadOrderRows(ctx, [orderId]);
  if (!loaded.rows[0]) throw orderActionError("notFound");
  return toOrder(loaded.rows[0], viewOf(ctx, loaded, orderId));
}

/** One order with this store's items. Scope: store.read. */
export async function getOrder(ctx: StoreApiContext, input: z.input<typeof getOrderInputSchema>): Promise<ApiOrder> {
  requireScope(ctx, "store.read");
  const { orderId } = parseStoreApiInput(getOrderInputSchema, input);
  await loadApiStore(ctx);
  return readOrder(ctx, orderId.toLowerCase());
}

/** What can be done with an order now, and why not when nothing can. Scope: store.read. */
export async function getAllowedOrderActions(
  ctx: StoreApiContext,
  input: z.input<typeof getOrderInputSchema>,
): Promise<z.infer<typeof allowedOrderActionsSchema>> {
  requireScope(ctx, "store.read");
  const orderId = parseStoreApiInput(getOrderInputSchema, input).orderId.toLowerCase();
  await loadApiStore(ctx);
  const { rows, walletPaid, suppliers } = await loadOrderRows(ctx, [orderId]);
  if (!rows[0]) throw orderActionError("notFound");
  const flow = orderFlowOf(rows[0], ctx.sellerId, walletPaid.has(orderId), suppliers.get(orderId));
  return { orderId, status: flow.stage, viewOnly: viewOnlyReason(flow), ...apiOrderActions(flow, rows[0]) };
}

/** Known refusals as API errors; a shortage also says what is missing. */
async function toApiError(ctx: StoreApiContext, orderId: string, error: unknown): Promise<unknown> {
  if (!(error instanceof SellerOrderActionError)) return error;
  const mapped = orderActionError(error.key);
  if (error.key !== "outOfStock") return mapped;
  return new StoreApiError(mapped.code, mapped.message, { shortage: await loadStockShortage(orderId, ctx.sellerId) });
}

/**
 * Runs one of the order's allowed actions, with the dashboard's checks, stock
 * moves, wallet entries, emails, WhatsApp and Bosta. Refuses to cancel an order
 * with money in. Scope: orders.write.
 */
export async function runOrderAction(
  ctx: StoreApiContext,
  input: RunOrderActionInput,
  options: StoreApiRunOptions = {},
): Promise<StoreApiOutcome<z.infer<typeof runOrderActionOutputSchema>>> {
  requireScope(ctx, "orders.write");
  const v = parseStoreApiInput(runOrderActionInputSchema, input);
  const orderId = v.orderId.toLowerCase();
  await loadApiStore(ctx);

  const { effects, finish } = collectEffects(options);
  try {
    if (v.action === "restock") {
      await restockSellerReturn(ctx.sellerId, orderId, effects, ctx.storeId);
    } else {
      await runSellerOrderAction(ctx.sellerId, orderId, v.action, v.reason, effects, {
        allowCorrections: true,
        refusePaidCancel: true,
        storeId: ctx.storeId,
        restock: v.restock,
        addMissingStock: v.addMissingStock,
      });
    }
  } catch (error) {
    throw await toApiError(ctx, orderId, error);
  }

  const invalidation = finish();
  // The change is saved: a failed read must not turn it into an error and lose the cache purge.
  const order = await readOrder(ctx, orderId).catch((error: unknown) => {
    logServerError("integration", "store api order re-read failed", { orderId }, error);
    return null;
  });
  return { data: { orderId, action: v.action, order }, invalidation };
}

/**
 * One action on up to 50 orders, one at a time, each with its own checks; an
 * order it doesn't fit is reported and left alone. Scope: orders.write.
 */
export async function runOrderActions(
  ctx: StoreApiContext,
  input: RunOrderActionsInput,
  options: StoreApiRunOptions = {},
): Promise<StoreApiOutcome<z.infer<typeof runOrderActionsOutputSchema>>> {
  requireScope(ctx, "orders.write");
  const v = parseStoreApiInput(runOrderActionsInputSchema, input);
  await loadApiStore(ctx);

  const { effects, finish } = collectEffects(options);
  const results: z.infer<typeof runOrderActionsOutputSchema>["results"] = [];
  for (const orderId of new Set(v.orderIds.map((id) => id.toLowerCase()))) {
    try {
      await runSellerOrderAction(ctx.sellerId, orderId, v.action, undefined, effects, { refusePaidCancel: true, storeId: ctx.storeId });
      results.push({ orderId, ok: true, error: null });
    } catch (error) {
      const known = error instanceof SellerOrderActionError ? orderActionError(error.key) : null;
      if (!known) logServerError("integration", "store api bulk order action failed", { orderId }, error);
      results.push({ orderId, ok: false, error: { code: known?.code ?? "internal_error", message: known?.message ?? "Something went wrong. Try this order again." } });
    }
  }
  const done = results.filter((result) => result.ok).length;
  return { data: { action: v.action, done, failed: results.length - done, results }, invalidation: finish() };
}
