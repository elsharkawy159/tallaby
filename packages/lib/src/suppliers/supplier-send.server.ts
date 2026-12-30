import {
  and,
  db,
  eq,
  orderItems,
  orders,
  shipmentCarrierEvents,
  shipments,
  sql,
  stores,
  userAddresses,
  userWalletTransactions,
  users,
} from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { WALLET_REFERENCE_TYPES } from "@workspace/db/wallet";
import { isSupplierProvider, type SupplierProvider } from "../integrations/registry";
import { UUID_RE } from "../integrations/store-integrations.server";
import { orderNoteWithAnswers } from "../orders/checkout-answers.lib";
import { isAwaitingCustomer } from "../orders/manual-order.lib";
import { toPiastres } from "../orders/platform-fee.lib";
import { parseBundleSnapshot } from "../products/bundles.lib";
import { applySellerShipmentStatus } from "../shipping/apply-seller-shipment.server";
import {
  callSupplier,
  getSupplierAccount,
  openSupplier,
  recordSupplierCall,
  type SupplierContext,
  type SupplierDeps,
} from "./supplier-connection.server";
import {
  orderExtrasPiastres,
  prepareSupplierOrder,
  SELF_HANDLED_KEY,
  SUPPLIER_CREATING,
  SUPPLIER_UNKNOWN,
  type SupplierBlocker,
  type SupplierLink,
  type SupplierOrderInput,
} from "./supplier-order.lib";
import { loadOrderSupplierLinks } from "./supplier-state.server";
import type { SupplierCallError, SupplierOrderRequest, SupplierSendResult } from "./supplier.types";

/**
 * Sends an order to its supplier (ROADMAP.md F-99, design §5).
 *
 * A supplier can't be asked "did you get this order?", so an order is sent
 * once: it is claimed on its `shipments` row under the order's lock, the call
 * runs outside the transaction, and an answer that never came leaves it
 * `unknown` until the seller says what they see at the supplier. Nothing here
 * sends an order a second time by itself, and no money moves.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = typeof db | Tx;

/** A claim older than this belongs to a call that died. */
export const SUPPLIER_CLAIM_STALE_SECONDS = 120;

export type SupplierSendOutcome =
  | { ok: true; supplierOrderId: string; orderNumber: string | null }
  | { ok: false; error: "not_available" | "not_connected" | "not_found" | "in_progress" | "refused" | "unknown"; reason?: string }
  | { ok: false; error: "blocked"; blocker: SupplierBlocker };

type LoadedOrder = {
  input: SupplierOrderInput;
  links: SupplierLink[];
  /** The shipment's own supplier, or the first one its products come from. */
  provider: SupplierProvider | null;
  request: Omit<SupplierOrderRequest, "lines" | "collectPiastres">;
  /** A send that has been in the air too long to still be running. */
  stale: boolean;
};

/** Holds the order's row, so a cancel, an edit and a send wait for each other. */
async function lockOrder(tx: Tx, ctx: SupplierContext, orderId: string): Promise<boolean> {
  if (!UUID_RE.test(orderId) || !UUID_RE.test(ctx.storeId)) return false;
  const [row] = await tx
    .select({ id: orders.id })
    .from(orders)
    .innerJoin(stores, eq(stores.id, orders.storeId))
    .where(and(eq(orders.id, orderId), eq(orders.storeId, ctx.storeId), eq(stores.sellerId, ctx.sellerId)))
    .for("update", { of: orders });
  return Boolean(row);
}

const shipmentColumns = {
  id: shipments.id,
  carrier: shipments.carrier,
  status: shipments.status,
  externalId: shipments.externalId,
  externalState: shipments.externalState,
  riderId: shipments.riderId,
  stale: sql<boolean>`${shipments.updatedAt} < now() - make_interval(secs => ${SUPPLIER_CLAIM_STALE_SECONDS})`,
};

async function loadShipment(q: Queryable, orderId: string) {
  const [row] = await q.select(shipmentColumns).from(shipments).where(eq(shipments.orderId, orderId)).limit(1);
  return row ?? null;
}

/** Everything a send needs, as stored now; null when the order isn't this store's or has someone else's line. */
async function loadOrder(q: Queryable, ctx: SupplierContext, orderId: string): Promise<LoadedOrder | null> {
  if (!UUID_RE.test(orderId) || !UUID_RE.test(ctx.storeId)) return null;
  const [row] = await q
    .select({ order: orders, address: userAddresses, customerName: users.fullName, customerPhone: users.phone })
    .from(orders)
    .innerJoin(stores, eq(stores.id, orders.storeId))
    .leftJoin(userAddresses, eq(userAddresses.id, orders.shippingAddressId))
    .leftJoin(users, eq(users.id, orders.userId))
    .where(and(eq(orders.id, orderId), eq(orders.storeId, ctx.storeId), eq(stores.sellerId, ctx.sellerId)))
    .limit(1);
  if (!row) return null;
  const { order, address } = row;

  // One after another: a transaction has one connection.
  const items = await q
    .select({
      sellerId: orderItems.sellerId,
      productId: orderItems.productId,
      variantId: orderItems.variantId,
      name: orderItems.productName,
      variantName: orderItems.variantName,
      quantity: orderItems.quantity,
      total: orderItems.total,
      bundleItems: orderItems.bundleItems,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId))
    .orderBy(orderItems.createdAt, orderItems.id);
  if (items.length === 0 || items.some((item) => item.sellerId !== ctx.sellerId)) return null;
  const lines = items.map((item) => ({
    productId: item.productId,
    variantId: item.variantId,
    name: item.variantName ? `${item.name} (${item.variantName})` : item.name,
    quantity: item.quantity,
    totalPiastres: toPiastres(item.total),
    bundleProductIds: (parseBundleSnapshot(item.bundleItems) ?? []).map((inside) => inside.productId),
  }));
  const [walletPayment] = await q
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
  const shipment = await loadShipment(q, orderId);
  const links = await loadOrderSupplierLinks(q, ctx.storeId, lines);

  const currency = order.currency || "EGP";
  const contact = {
    customerName: address?.fullName || row.customerName || "",
    phone: address?.phone || row.customerPhone || "",
    address: [address?.addressLine1, address?.addressLine2].filter(Boolean).join(", "),
    governorate: address?.state ?? "",
  };
  const note = [orderNoteWithAnswers(order), address?.deliveryInstructions?.trim()].filter(Boolean).join("\n") || null;
  return {
    input: {
      ...contact,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      depositStatus: order.depositStatus,
      walletPaid: Boolean(walletPayment),
      isTest: order.isTest,
      deliveryMethod: order.deliveryMethod,
      currency,
      awaitingCustomer: isAwaitingCustomer(order),
      selfHandled: Boolean((order.metadata as Record<string, unknown> | null)?.[SELF_HANDLED_KEY]),
      extrasPiastres: orderExtrasPiastres(order),
      totalPiastres: toPiastres(order.totalAmount),
      lines,
      shipment,
    },
    links,
    provider: isSupplierProvider(shipment?.carrier) ? shipment.carrier : (links[0]?.provider ?? null),
    request: { ...contact, reference: orderId, city: address?.city ?? "", note, currency },
    stale: isSupplierProvider(shipment?.carrier) && shipment.externalState === SUPPLIER_CREATING && !shipment.externalId && shipment.stale,
  };
}

/** What sending would do, for the confirm sheet: the cash to collect, or why it can't go. Reads only. */
export async function previewSupplierOrder(
  ctx: SupplierContext,
  orderId: string,
): Promise<{ provider: SupplierProvider; collectPiastres: number } | { blocker: SupplierBlocker } | null> {
  const loaded = await loadOrder(db, ctx, orderId);
  if (!loaded) return null;
  const prepared = prepareSupplierOrder(loaded.input, loaded.links);
  return prepared.ok ? { provider: prepared.provider, collectPiastres: prepared.collectPiastres } : { blocker: prepared.blocker };
}

/** The claimed shipment, only while the claim is still ours: an answer that comes too late never touches a newer send. */
const claimOf = ({ shipmentId, attempt }: { shipmentId: string; attempt: number }) =>
  and(eq(shipments.id, shipmentId), eq(shipments.createAttempts, attempt), eq(shipments.externalState, SUPPLIER_CREATING), sql`${shipments.externalId} IS NULL`);

const unknownValues = { externalState: SUPPLIER_UNKNOWN, needsAttention: true, updatedAt: sql`now()` };

/** Nothing was created at the supplier: any carrier may take the order again. */
const freeValues = { carrier: "seller", storeIntegrationId: null, externalState: null, updatedAt: sql`now()` };

type Claim = { ok: true; shipmentId: string; attempt: number; request: SupplierOrderRequest } | Extract<SupplierSendOutcome, { ok: false }>;

async function claimOrder(tx: Tx, ctx: SupplierContext, orderId: string, account: { integrationId: string; provider: SupplierProvider }): Promise<Claim> {
  if (!(await lockOrder(tx, ctx, orderId))) return { ok: false, error: "not_found" };
  const loaded = await loadOrder(tx, ctx, orderId);
  if (!loaded) return { ok: false, error: "not_found" };
  if (loaded.stale) {
    await tx.update(shipments).set(unknownValues).where(eq(shipments.orderId, orderId));
    return { ok: false, error: "unknown" };
  }
  if (loaded.input.shipment?.externalState === SUPPLIER_CREATING) return { ok: false, error: "in_progress" };
  const prepared = prepareSupplierOrder(loaded.input, loaded.links);
  if (!prepared.ok) return { ok: false, error: "blocked", blocker: prepared.blocker };
  // Linked to another supplier since the account was read.
  if (prepared.provider !== account.provider) return { ok: false, error: "in_progress" };

  const claim = {
    carrier: account.provider,
    storeIntegrationId: account.integrationId,
    externalState: SUPPLIER_CREATING,
    externalStateCode: null,
    needsAttention: false,
    lastError: null,
    updatedAt: sql`now()`,
  };
  const [row] = await tx
    .insert(shipments)
    .values({ orderId, sellerId: ctx.sellerId, status: "pending", createAttempts: 1, ...claim })
    .onConflictDoUpdate({
      target: shipments.orderId,
      set: { ...claim, createAttempts: sql`${shipments.createAttempts} + 1` },
      // A courier that doesn't take the order's lock (Bosta) may have claimed it since it was read.
      setWhere: sql`${shipments.externalId} IS NULL AND ${shipments.status} = 'pending' AND ${shipments.riderId} IS NULL
        AND ${shipments.sellerId} = ${ctx.sellerId}
        AND ${shipments.externalState} IS DISTINCT FROM ${SUPPLIER_CREATING}
        AND ${shipments.externalState} IS DISTINCT FROM ${SUPPLIER_UNKNOWN}`,
    })
    .returning({ id: shipments.id, attempt: shipments.createAttempts });
  if (!row) return { ok: false, error: "in_progress" };
  return {
    ok: true,
    shipmentId: row.id,
    attempt: row.attempt,
    request: { ...loaded.request, lines: prepared.lines, collectPiastres: prepared.collectPiastres },
  };
}

/** `pending` → `assigned`, as every carrier does. A failure here is caught up by the next sync. */
async function markAssigned(ctx: SupplierContext, orderId: string, shipmentId: string): Promise<void> {
  try {
    await applySellerShipmentStatus({ orderId, sellerId: ctx.sellerId, shipmentId, status: "assigned", expectedFromStatus: "pending" });
  } catch (error) {
    logServerError("integration", "supplier order linked but not moved", { orderId }, error);
  }
}

const linkedValues = (supplierOrderId: string) => ({
  externalId: supplierOrderId,
  needsAttention: false,
  lastError: null,
  assignedAt: sql`now()`,
  updatedAt: sql`now()`,
});

/** Sends the order to its supplier, at most once. */
export async function sendOrderToSupplier(ctx: SupplierContext, orderId: string, deps: SupplierDeps = {}): Promise<SupplierSendOutcome> {
  const seen = await loadOrder(db, ctx, orderId);
  if (!seen) return { ok: false, error: "not_found" };
  if (!seen.provider) return { ok: false, error: "blocked", blocker: { code: "not_sendable" } };
  const adapter = await openSupplier(seen.provider, deps);
  if (!adapter) return { ok: false, error: "not_available" };
  const account = await getSupplierAccount(ctx.sellerId, ctx.storeId, seen.provider);
  if (account?.status !== "connected") return { ok: false, error: "not_connected" };

  const claim = await db.transaction((tx) => claimOrder(tx, ctx, orderId, account));
  if (!claim.ok) return claim;
  const { shipmentId, request } = claim;

  let answer: SupplierSendResult;
  try {
    answer = await adapter.sendOrder(account.secret, request);
  } catch {
    // The request may have reached them. Its error may hold customer data, so it isn't logged.
    answer = { result: "unknown" };
  }

  if (answer.result === "unknown") {
    await db.update(shipments).set(unknownValues).where(claimOf(claim));
    return { ok: false, error: "unknown" };
  }
  if (answer.result === "refused") {
    const reason = answer.reason.slice(0, 500);
    await db.update(shipments).set({ ...freeValues, needsAttention: true, lastError: reason }).where(claimOf(claim));
    await recordSupplierCall(account, "ok");
    return { ok: false, error: "refused", reason };
  }

  const { supplierOrderId, orderNumber } = answer;
  const linked = await db
    .transaction(async (tx) => {
      const [row] = await tx
        .update(shipments)
        .set({ ...linkedValues(supplierOrderId), externalState: "sent" })
        .where(claimOf(claim))
        .returning({ id: shipments.id });
      if (!row) return false;
      await tx.insert(shipmentCarrierEvents).values({
        shipmentId,
        carrier: account.provider,
        stateCode: 0,
        stateText: "sent",
        occurredAt: new Date().toISOString(),
        payload: { source: "send", orderNumber },
      });
      return true;
    })
    .catch((error: unknown) => {
      logServerError("integration", "supplier order not linked", { orderId, provider: account.provider }, error);
      return false;
    });
  await recordSupplierCall(account, "ok");
  if (!linked) {
    // It exists there but isn't linked here: never sendable again, the seller types its number.
    await db.update(shipments).set(unknownValues).where(claimOf(claim));
    return { ok: false, error: "unknown" };
  }
  await markAssigned(ctx, orderId, shipmentId);
  return { ok: true, supplierOrderId, orderNumber };
}

/** The order's shipment when its send ended without an answer, else null. */
async function loadUnknown(q: Queryable, orderId: string) {
  const shipment = await loadShipment(q, orderId);
  if (!shipment || !isSupplierProvider(shipment.carrier) || shipment.externalId) return null;
  const lost = shipment.externalState === SUPPLIER_UNKNOWN || (shipment.externalState === SUPPLIER_CREATING && shipment.stale);
  return lost ? { id: shipment.id, provider: shipment.carrier } : null;
}

/**
 * The seller looked at the supplier after a lost answer: the order is there
 * (with its number, checked with the supplier), or it isn't and can be sent
 * again.
 */
export async function answerUnknownSend(
  ctx: SupplierContext,
  orderId: string,
  answer: { found: true; supplierOrderId: string } | { found: false },
  deps: SupplierDeps = {},
): Promise<{ ok: true } | { ok: false; error: "not_found" | "not_unknown" | "not_connected" | "no_such_order" | "number_in_use" | SupplierCallError }> {
  if (!(await loadOrder(db, ctx, orderId))) return { ok: false, error: "not_found" };
  if (!answer.found) {
    return db.transaction(async (tx) => {
      if (!(await lockOrder(tx, ctx, orderId))) return { ok: false, error: "not_found" } as const;
      const unknown = await loadUnknown(tx, orderId);
      if (!unknown) return { ok: false, error: "not_unknown" } as const;
      await tx.update(shipments).set({ ...freeValues, needsAttention: false, lastError: null }).where(eq(shipments.id, unknown.id));
      return { ok: true } as const;
    });
  }

  const seen = await loadUnknown(db, orderId);
  if (!seen) return { ok: false, error: "not_unknown" };
  const supplierOrderId = answer.supplierOrderId.trim();
  if (!supplierOrderId || supplierOrderId.length > 200) return { ok: false, error: "no_such_order" };
  const adapter = await openSupplier(seen.provider, deps);
  const account = adapter && (await getSupplierAccount(ctx.sellerId, ctx.storeId, seen.provider));
  if (!adapter || account?.status !== "connected") return { ok: false, error: "not_connected" };
  const found = await callSupplier(() => adapter.getOrder(account.secret, supplierOrderId));
  await recordSupplierCall(account, found.ok ? "ok" : found.error);
  if (!found.ok) return { ok: false, error: found.error };
  if (!found.data) return { ok: false, error: "no_such_order" };

  const linked = await db.transaction(async (tx) => {
    if (!(await lockOrder(tx, ctx, orderId))) return { ok: false, error: "not_found" } as const;
    const unknown = await loadUnknown(tx, orderId);
    if (unknown?.provider !== seen.provider) return { ok: false, error: "not_unknown" } as const;
    // Two sellers typing one number at the same moment: the second one's write fails on the unique index.
    const [taken] = await tx
      .select({ id: shipments.id })
      .from(shipments)
      .where(and(eq(shipments.carrier, unknown.provider), eq(shipments.externalId, supplierOrderId)))
      .limit(1);
    if (taken) return { ok: false, error: "number_in_use" } as const;
    await tx
      .update(shipments)
      .set({ ...linkedValues(supplierOrderId), storeIntegrationId: account.integrationId, externalState: "sent" })
      .where(eq(shipments.id, unknown.id));
    return { ok: true, shipmentId: unknown.id } as const;
  });
  if (!linked.ok) return linked;
  await markAssigned(ctx, orderId, linked.shipmentId);
  return { ok: true };
}

/** The seller ships this order without the supplier, for good. Refused once the supplier has it, or may have it. */
export async function handleSupplierOrderMyself(
  ctx: SupplierContext,
  orderId: string,
): Promise<{ ok: true } | { ok: false; error: "not_found" | "already_sent" }> {
  return db.transaction(async (tx) => {
    if (!(await lockOrder(tx, ctx, orderId))) return { ok: false, error: "not_found" } as const;
    const shipment = await loadShipment(tx, orderId);
    if (isSupplierProvider(shipment?.carrier) && (shipment.externalId || shipment.externalState)) {
      return { ok: false, error: "already_sent" } as const;
    }
    await tx
      .update(orders)
      .set({
        metadata: sql`coalesce(${orders.metadata}, '{}'::jsonb) || jsonb_build_object(${SELF_HANDLED_KEY}::text, now())`,
        updatedAt: sql`now()`,
      })
      .where(eq(orders.id, orderId));
    return { ok: true } as const;
  });
}
