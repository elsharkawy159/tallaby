import { timingSafeEqual } from "node:crypto";
import { and, asc, db, eq, inArray, isNotNull, orders, shipmentCarrierEvents, shipments, sql } from "@workspace/db";
import {
  getShipbluAccountByIntegrationId,
  getStoreShipbluAccount,
  recordShipbluResult,
  type StoreShipbluAccount,
} from "../integrations/shipblu.server";
import type { ShipbluPackageSize } from "../integrations/shipblu.lib";
import { orderNoteWithAnswers } from "../orders/checkout-answers.lib";
import { cashDuePiastres } from "../orders/cod-deposit.lib";
import { toPiastres } from "../orders/platform-fee.lib";
import { loadSupplierStandings } from "../suppliers/supplier-state.server";
import { applySellerShipmentStatus } from "./apply-seller-shipment.server";
import { loadOrder, notifySeller, type LoadedOrder } from "./bosta-ship.server";
import { applyCarrierState, type BostaShipmentRef, type CarrierRules } from "./bosta-sync.server";
import { bostaCollection, type BostaShipBlocker } from "./bosta/bosta-ship.lib";
import {
  cancelShipbluOrder,
  createShipbluOrder,
  findShipbluOrder,
  getShipbluLabels,
  getShipbluOrder,
  listShipbluPlaces,
  requestShipbluPickup,
  type ShipbluCallOptions,
  type ShipbluErrorReason,
  type ShipbluOrder,
  type ShipbluPlacesOf,
  type ShipbluResult,
} from "./shipblu/shipblu.client.server";
import {
  buildShipbluOrder,
  matchShipbluGovernorate,
  matchShipbluPlace,
  shipbluCod,
  shipbluIdempotencyKey,
  shipbluPlaceLabel,
  shipbluShipBlocker,
  type ShipbluOrderError,
  type ShipbluOrderInput,
  type ShipbluPlace,
} from "./shipblu/shipblu-order.lib";
import {
  canCancelShipbluState,
  SHIPBLU_CANCELLED_CODE,
  shipbluStateCode,
  shipbluStateEffect,
} from "./shipblu/shipblu-states.lib";
import { isEgyptianCarrierOrder } from "./store-quote";

/**
 * Ships store orders on the seller's own ShipBlu account and follows them
 * (ROADMAP.md F-210). Beside Bosta, and like it: the `shipments` row is claimed
 * before the call, one idempotency key per shipment keeps a lost answer from
 * making a second one, and every status goes through `applyCarrierState`, so
 * "delivered" runs the existing money path once. No money moves here.
 */

const CARRIER = "shipblu";
const CREATING = "creating";
/** A claim older than this is a crashed call and may be retried. */
const CLAIM_STALE_SECONDS = 120;
export const SHIPBLU_LABELS_MAX = 50;

const RULES: CarrierRules = {
  carrier: CARRIER,
  name: "ShipBlu",
  effect: shipbluStateEffect,
  isCancel: (code) => code === SHIPBLU_CANCELLED_CODE,
  cancelledError: "shipblu_cancelled",
};

export type ShipbluShipError =
  | "not_connected"
  | "not_found"
  | "in_progress"
  | "picked_up"
  | "too_many"
  | BostaShipBlocker
  | ShipbluOrderError
  | ShipbluErrorReason;

type Failure = { ok: false; error: ShipbluShipError; message?: string };

async function ownAccount(sellerId: string, storeId: string): Promise<StoreShipbluAccount | null> {
  const account = await getStoreShipbluAccount(storeId);
  return account?.sellerId === sellerId ? account : null;
}

async function blockerOf({ order, address, shipment }: LoadedOrder): Promise<BostaShipBlocker | null> {
  if (!isEgyptianCarrierOrder(order, address)) return "foreign_order";
  return shipbluShipBlocker(order, shipment, (await loadSupplierStandings(db, [order.id])).get(order.id));
}

function orderInput({ order, address, customer }: LoadedOrder, prepaid: boolean): ShipbluOrderInput {
  return {
    orderNumber: order.orderNumber,
    prepaid,
    cashDuePiastres: cashDuePiastres(order),
    itemsPiastres: toPiastres(order.subtotal),
    customerName: address?.fullName || customer?.fullName || "",
    phone: address?.phone ?? null,
    fallbackPhone: customer?.phone ?? null,
    email: customer?.email ?? null,
    addressLine1: address?.addressLine1 ?? "",
    addressLine2: address?.addressLine2 ?? null,
    city: address?.city ?? null,
    deliveryInstructions: address?.deliveryInstructions ?? null,
    orderNote: orderNoteWithAnswers(order),
    items: order.orderItems.map((item) => ({
      name: item.variantName ? `${item.productName} (${item.variantName})` : item.productName,
      quantity: item.quantity,
    })),
  };
}

export type ShipbluPlaceOption = { id: number; label: string };
const options = (places: ShipbluPlace[], locale: string): ShipbluPlaceOption[] =>
  places.map((place) => ({ id: place.id, label: shipbluPlaceLabel(place.name, locale) }));

/** Cities of a governorate, or zones of a city, for the pickers in the ship dialog. */
export async function listShipbluPlaceOptions(
  sellerId: string,
  storeId: string,
  of: ShipbluPlacesOf,
  locale: string,
  callOptions: ShipbluCallOptions = {},
): Promise<{ ok: true; data: ShipbluPlaceOption[] } | Failure> {
  const account = await ownAccount(sellerId, storeId);
  if (!account) return { ok: false, error: "not_connected" };
  const result = await listShipbluPlaces(account.apiKey, of, callOptions);
  return result.ok ? { ok: true, data: options(result.data, locale) } : { ok: false, error: result.error.reason, message: result.error.message };
}

export type ShipbluShipPreview = {
  receiver: { name: string; phone: string | null };
  address: string;
  /** What ShipBlu collects at the door, in EGP (0 when prepaid). */
  cod: number;
  prepaid: boolean;
  itemsCount: number;
  size: ShipbluPackageSize;
  requestPickup: boolean;
  blocker: BostaShipBlocker | null;
  lastError: string | null;
  governorates: ShipbluPlaceOption[];
  cities: ShipbluPlaceOption[];
  zones: ShipbluPlaceOption[];
  /** What the address already says. The seller picks the rest. */
  picked: { governorateId: number | null; cityId: number | null; zoneId: number | null };
};

/** What "Ship with ShipBlu" would send, for the dialog. Reads only. */
export async function previewShipbluShipment(
  sellerId: string,
  storeId: string,
  orderId: string,
  locale: string,
  callOptions: ShipbluCallOptions = {},
): Promise<{ ok: true; data: ShipbluShipPreview } | Failure> {
  const account = await ownAccount(sellerId, storeId);
  if (!account) return { ok: false, error: "not_connected" };
  const loaded = await loadOrder(storeId, sellerId, orderId);
  if (!loaded) return { ok: false, error: "not_found" };
  const { address, order, shipment } = loaded;

  const blocker = await blockerOf(loaded);
  const places = { governorates: [] as ShipbluPlace[], cities: [] as ShipbluPlace[], zones: [] as ShipbluPlace[] };
  const picked: ShipbluShipPreview["picked"] = { governorateId: null, cityId: null, zoneId: null };
  if (!blocker) {
    const governorates = await listShipbluPlaces(account.apiKey, { level: "governorates" }, callOptions);
    if (!governorates.ok) {
      if (governorates.error.reason === "key_rejected") {
        await recordShipbluResult(account.integrationId, { ok: false, error: governorates.error.message });
      }
      return { ok: false, error: governorates.error.reason, message: governorates.error.message };
    }
    places.governorates = governorates.data;
    picked.governorateId = matchShipbluGovernorate(places.governorates, address?.state)?.id ?? null;
    if (picked.governorateId) {
      const cities = await listShipbluPlaces(account.apiKey, { level: "cities", parentId: picked.governorateId }, callOptions);
      places.cities = cities.ok ? cities.data : [];
      picked.cityId = matchShipbluPlace(places.cities, [address?.city, address?.addressLine2])?.id ?? null;
    }
    if (picked.cityId) {
      const zones = await listShipbluPlaces(account.apiKey, { level: "zones", parentId: picked.cityId }, callOptions);
      places.zones = zones.ok ? zones.data : [];
      picked.zoneId = matchShipbluPlace(places.zones, [address?.city, address?.addressLine2])?.id ?? null;
    }
  }

  const collection = bostaCollection(order);
  const input = orderInput(loaded, collection.ok && collection.prepaid);
  const [saved] = shipment
    ? await db.select({ lastError: shipments.lastError }).from(shipments).where(eq(shipments.id, shipment.id)).limit(1)
    : [];
  return {
    ok: true,
    data: {
      receiver: { name: input.customerName, phone: input.phone ?? input.fallbackPhone },
      address: [address?.addressLine1, address?.addressLine2, address?.city, address?.state].filter(Boolean).join("، "),
      cod: shipbluCod(input),
      prepaid: input.prepaid,
      itemsCount: order.orderItems.reduce((sum, item) => sum + Math.max(0, item.quantity), 0),
      size: account.settings.size,
      requestPickup: account.settings.requestPickup,
      blocker,
      lastError: shipment?.carrier === CARRIER ? (saved?.lastError ?? null) : null,
      governorates: options(places.governorates, locale),
      cities: options(places.cities, locale),
      zones: options(places.zones, locale),
      picked,
    },
  };
}

/** Takes the order's shipment for ShipBlu, or null when another call holds it or it has moved on. */
async function claimShipment(account: StoreShipbluAccount, orderId: string) {
  const claim = {
    carrier: CARRIER,
    storeIntegrationId: account.integrationId,
    externalState: CREATING,
    updatedAt: sql`now()`,
  };
  const [row] = await db
    .insert(shipments)
    .values({ orderId, sellerId: account.sellerId, status: "pending", createAttempts: 1, ...claim })
    .onConflictDoUpdate({
      target: shipments.orderId,
      set: { ...claim, createAttempts: sql`${shipments.createAttempts} + 1` },
      setWhere: sql`${shipments.externalId} IS NULL
        AND ${shipments.status} = 'pending'
        AND ${shipments.sellerId} = ${account.sellerId}
        AND ${shipments.riderId} IS NULL
        AND ${shipments.carrier} IN ('seller', 'bosta', 'wassalha', 'shipblu')
        AND (${shipments.externalState} IS DISTINCT FROM ${CREATING}
          OR ${shipments.updatedAt} < now() - make_interval(secs => ${CLAIM_STALE_SECONDS}))`,
    })
    .returning({ id: shipments.id, attempts: shipments.createAttempts });
  return row ?? null;
}

async function recordFailure(
  account: StoreShipbluAccount,
  claim: { id: string; attempts: number },
  order: { id: string; orderNumber: string },
  error: ShipbluShipError,
  message?: string,
): Promise<Failure> {
  await db
    .update(shipments)
    .set({
      externalState: null,
      needsAttention: true,
      lastError: message ? `${error}: ${message}`.slice(0, 500) : error,
      updatedAt: sql`now()`,
    })
    .where(and(eq(shipments.id, claim.id), sql`${shipments.externalId} IS NULL`));
  await notifySeller(account, "carrier_shipment_failed", order, `shipblu-${claim.attempts}`, { reason: error });
  return { ok: false, error, ...(message ? { message } : {}) };
}

/** Links ShipBlu's order to the shipment and moves it to `assigned`. */
async function recordSuccess(account: StoreShipbluAccount, shipmentId: string, orderId: string, made: ShipbluOrder): Promise<void> {
  const stateCode = shipbluStateCode(made.status);
  const [linked] = await db
    .update(shipments)
    .set({
      externalId: String(made.id),
      trackingNumber: made.trackingNumber,
      externalStateCode: stateCode,
      externalState: made.status,
      needsAttention: false,
      lastError: null,
      lastSyncedAt: sql`now()`,
      assignedAt: sql`now()`,
      updatedAt: sql`now()`,
    })
    .where(and(eq(shipments.id, shipmentId), sql`${shipments.externalId} IS NULL`))
    .returning({ status: shipments.status });
  await db
    .insert(shipmentCarrierEvents)
    .values({
      shipmentId,
      carrier: CARRIER,
      stateCode,
      stateText: made.status,
      occurredAt: new Date().toISOString(),
      payload: { source: "create", trackingNumber: made.trackingNumber },
    })
    .onConflictDoNothing();
  if (linked?.status !== "pending") return;
  try {
    await applySellerShipmentStatus({ orderId, sellerId: account.sellerId, shipmentId, status: "assigned", expectedFromStatus: "pending" });
  } catch (error) {
    // Someone moved it meanwhile; the link is saved and the sync catches up.
    if (!(error instanceof Error && error.message.startsWith("Shipment was already updated"))) throw error;
  }
}

/**
 * Makes the ShipBlu shipment of one order. The caller has checked that the
 * session seller may ship for `storeId`; the order must be that store's.
 * `pickup` is false when ShipBlu still has to be asked to collect it.
 */
export async function shipOrderWithShipblu(
  sellerId: string,
  storeId: string,
  orderId: string,
  choice: { zoneId: number | null; size?: ShipbluPackageSize | null },
  callOptions: ShipbluCallOptions = {},
): Promise<{ ok: true; trackingNumber: string; pickup: boolean } | Failure> {
  const account = await ownAccount(sellerId, storeId);
  if (!account) return { ok: false, error: "not_connected" };
  const loaded = await loadOrder(storeId, sellerId, orderId);
  if (!loaded) return { ok: false, error: "not_found" };
  const blocker = await blockerOf(loaded);
  if (blocker) return { ok: false, error: blocker };
  const collection = bostaCollection(loaded.order);
  if (!collection.ok) return { ok: false, error: collection.error };

  // Checked before the claim: a missing area is answered in the dialog, not recorded as a failed shipment.
  const built = buildShipbluOrder(orderInput(loaded, collection.prepaid), choice.zoneId, {
    ...account.settings,
    size: choice.size ?? account.settings.size,
  });
  if (!built.ok) return { ok: false, error: built.error };

  const claim = await claimShipment(account, orderId);
  if (!claim) return { ok: false, error: "in_progress" };

  // An earlier try may have reached ShipBlu without us hearing back.
  let made: ShipbluResult<ShipbluOrder | null> = { ok: true, data: null };
  if (claim.attempts > 1) made = await findShipbluOrder(account.apiKey, loaded.order.orderNumber, callOptions);
  if (made.ok && !made.data) {
    const [cancelled] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(shipmentCarrierEvents)
      .where(
        and(
          eq(shipmentCarrierEvents.shipmentId, claim.id),
          eq(shipmentCarrierEvents.carrier, CARRIER),
          eq(shipmentCarrierEvents.stateCode, SHIPBLU_CANCELLED_CODE),
        ),
      );
    made = await createShipbluOrder(account.apiKey, built.body, shipbluIdempotencyKey(orderId, cancelled?.count ?? 0), callOptions);
  }
  if (!made.ok || !made.data) {
    const { reason, message } = made.ok ? { reason: "unknown" as const, message: undefined } : made.error;
    if (reason === "key_rejected") await recordShipbluResult(account.integrationId, { ok: false, error: message ?? reason });
    return recordFailure(account, claim, loaded.order, reason, message);
  }

  const { trackingNumber } = made.data;
  await recordSuccess(account, claim.id, orderId, made.data);
  await recordShipbluResult(account.integrationId, { ok: true });
  if (!account.settings.requestPickup) return { ok: true, trackingNumber, pickup: false };
  const pickup = await requestShipbluCollection(sellerId, storeId, orderId, callOptions);
  return { ok: true, trackingNumber, pickup: pickup.ok };
}

/** This store's ShipBlu shipments for these orders. */
async function storeShipments(sellerId: string, storeId: string, orderIds: string[]) {
  return db
    .select({
      id: shipments.id,
      orderId: shipments.orderId,
      status: shipments.status,
      externalId: shipments.externalId,
      externalState: shipments.externalState,
      externalStateCode: shipments.externalStateCode,
      trackingNumber: shipments.trackingNumber,
    })
    .from(shipments)
    .innerJoin(orders, eq(orders.id, shipments.orderId))
    .where(
      and(
        inArray(shipments.orderId, orderIds),
        eq(orders.storeId, storeId),
        eq(shipments.sellerId, sellerId),
        eq(shipments.carrier, CARRIER),
        isNotNull(shipments.externalId),
      ),
    );
}

const apply = (shipment: BostaShipmentRef, status: string, source: string, extra: { reason?: string | null; occurredAt?: string } = {}) =>
  applyCarrierState(RULES, shipment, {
    code: shipbluStateCode(status),
    text: status,
    exceptionReason: extra.reason ?? null,
    occurredAt: extra.occurredAt ?? new Date().toISOString(),
    payload: { source },
  });

/** Asks ShipBlu to collect a shipment that is still only created. */
export async function requestShipbluCollection(
  sellerId: string,
  storeId: string,
  orderId: string,
  callOptions: ShipbluCallOptions = {},
): Promise<{ ok: true } | Failure> {
  const account = await ownAccount(sellerId, storeId);
  if (!account) return { ok: false, error: "not_connected" };
  const [shipment] = await storeShipments(sellerId, storeId, [orderId]);
  if (!shipment?.trackingNumber) return { ok: false, error: "not_found" };
  if (shipment.externalState !== "created") return { ok: true };
  const asked = await requestShipbluPickup(account.apiKey, shipment.trackingNumber, callOptions);
  if (!asked.ok) return { ok: false, error: asked.error.reason, message: asked.error.message };
  if (!asked.data) return { ok: false, error: "rejected" };
  await apply({ ...shipment, sellerId }, "pickup_requested", "tallaby_pickup");
  return { ok: true };
}

/** Cancels before pickup. The shipment goes back to `pending`, so the seller can ship it again. */
export async function cancelShipbluShipment(
  sellerId: string,
  storeId: string,
  orderId: string,
  callOptions: ShipbluCallOptions = {},
): Promise<{ ok: true } | Failure> {
  const account = await ownAccount(sellerId, storeId);
  if (!account) return { ok: false, error: "not_connected" };
  const [shipment] = await storeShipments(sellerId, storeId, [orderId]);
  if (!shipment?.externalId) return { ok: false, error: "not_found" };
  if (!canCancelShipbluState(shipment.externalState)) return { ok: false, error: "picked_up" };
  const asked = await cancelShipbluOrder(account.apiKey, shipment.externalId, callOptions);
  if (!asked.ok) return { ok: false, error: asked.error.reason, message: asked.error.message };
  // Its own word that it is cancelled, before the order can go out with someone else.
  const now = await getShipbluOrder(account.apiKey, shipment.externalId, callOptions);
  if (!now.ok) return { ok: false, error: now.error.reason, message: now.error.message };
  if (now.data.status !== "cancelled") return { ok: false, error: "rejected" };
  await apply({ ...shipment, sellerId }, "cancelled", "tallaby_cancel");
  return { ok: true };
}

export type ShipbluTimelineEvent = { state: string | null; reason: string | null; occurredAt: string };

/** Every status ShipBlu reported for the order's shipment, oldest first. Null when it isn't this store's. */
export async function listShipbluTimeline(sellerId: string, storeId: string, orderId: string): Promise<ShipbluTimelineEvent[] | null> {
  const [shipment] = await storeShipments(sellerId, storeId, [orderId]);
  if (!shipment) return null;
  return db
    .select({
      state: shipmentCarrierEvents.stateText,
      reason: shipmentCarrierEvents.exceptionReason,
      occurredAt: shipmentCarrierEvents.occurredAt,
    })
    .from(shipmentCarrierEvents)
    .where(and(eq(shipmentCarrierEvents.shipmentId, shipment.id), eq(shipmentCarrierEvents.carrier, CARRIER)))
    .orderBy(asc(shipmentCarrierEvents.occurredAt))
    .limit(100);
}

/** One PDF with the labels of these orders' ShipBlu shipments. */
export async function loadShipbluLabels(
  sellerId: string,
  storeId: string,
  orderIds: string[],
  callOptions: ShipbluCallOptions = {},
): Promise<{ ok: true; pdf: Uint8Array } | Failure> {
  const ids = [...new Set(orderIds)];
  if (ids.length > SHIPBLU_LABELS_MAX) return { ok: false, error: "too_many" };
  const account = await ownAccount(sellerId, storeId);
  if (!account) return { ok: false, error: "not_connected" };
  const numbers = (await storeShipments(sellerId, storeId, ids)).flatMap((row) => row.trackingNumber ?? []);
  if (numbers.length === 0) return { ok: false, error: "not_found" };
  const pdf = await getShipbluLabels(account.apiKey, numbers, callOptions);
  return pdf.ok ? { ok: true, pdf: pdf.data } : { ok: false, error: pdf.error.reason, message: pdf.error.message };
}

/** Reads the shipment's status at ShipBlu and applies it. */
async function syncOne(
  account: StoreShipbluAccount,
  shipment: BostaShipmentRef & { externalId: string },
  message: { status: string; reason: string | null; occurredAt: string } | null,
  callOptions: ShipbluCallOptions,
): Promise<{ ok: true; moved: boolean } | { ok: false; keyRejected: boolean }> {
  const fetched = await getShipbluOrder(account.apiKey, shipment.externalId, callOptions);
  if (!fetched.ok) {
    const keyRejected = fetched.error.reason === "key_rejected";
    if (keyRejected) await recordShipbluResult(account.integrationId, { ok: false, error: fetched.error.message });
    return { ok: false, keyRejected };
  }
  const { status } = fetched.data;
  if (shipbluStateCode(status) === shipment.externalStateCode && message?.status !== status) {
    await db.update(shipments).set({ lastSyncedAt: sql`now()` }).where(eq(shipments.id, shipment.id));
    return { ok: true, moved: false };
  }
  // The message's reason and time belong to its own status only.
  const same = message?.status === status ? message : null;
  const result = await apply(shipment, status, message ? "webhook" : "sync", { reason: same?.reason, occurredAt: same?.occurredAt });
  return { ok: true, moved: result.moved.length > 0 };
}

function sameToken(given: string | undefined, token: string): boolean {
  const a = Buffer.from(given ?? "");
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * `POST /api/webhooks/shipblu/:integrationId` (apps/backend). ShipBlu doesn't
 * sign its messages, so the store's token must match, and the status is read
 * again from ShipBlu: the message only says which shipment to look at.
 */
export async function handleShipbluWebhook(
  integrationId: string,
  token: string | undefined,
  body: unknown,
  callOptions: ShipbluCallOptions = {},
): Promise<{ status: 200 | 401; body: Record<string, unknown> }> {
  const account = await getShipbluAccountByIntegrationId(integrationId);
  if (!account || !sameToken(token, account.webhookToken)) return { status: 401, body: { error: "unauthorized" } };

  const message = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  const tracking = message.tracking_number;
  if (typeof tracking !== "string" && typeof tracking !== "number") return { status: 200, body: { ok: true, ignored: "no shipment" } };
  const [shipment] = await db
    .select({
      id: shipments.id,
      orderId: shipments.orderId,
      sellerId: shipments.sellerId,
      status: shipments.status,
      externalId: shipments.externalId,
      externalStateCode: shipments.externalStateCode,
    })
    .from(shipments)
    .where(
      and(
        eq(shipments.carrier, CARRIER),
        eq(shipments.storeIntegrationId, account.integrationId),
        eq(shipments.trackingNumber, String(tracking)),
      ),
    )
    .limit(1);
  if (!shipment?.sellerId || !shipment.externalId) return { status: 200, body: { ok: true, ignored: "unknown shipment" } };

  const at = new Date(typeof message.timestamp === "string" ? message.timestamp.replace(" ", "T") : NaN);
  const synced = await syncOne(
    account,
    { ...shipment, sellerId: shipment.sellerId, externalId: shipment.externalId },
    {
      status: typeof message.status === "string" ? message.status : "",
      reason: typeof message.message === "string" && message.message ? message.message : null,
      occurredAt: (Number.isNaN(at.getTime()) ? new Date() : at).toISOString(),
    },
    callOptions,
  );
  return { status: 200, body: synced.ok ? { ok: true } : { ok: true, deferred: true } };
}

/**
 * The safety net: ShipBlu never sends a failed message again, and doesn't send
 * "damaged" or "lost" at all. Re-reads open shipments not looked at lately; a
 * refused key stops that store's turn.
 */
export async function syncShipbluShipments(
  { limit = 200, staleMinutes = 150, ...callOptions }: ShipbluCallOptions & { limit?: number; staleMinutes?: number } = {},
): Promise<{ checked: number; moved: number; failed: number }> {
  const rows = await db
    .select({
      id: shipments.id,
      orderId: shipments.orderId,
      sellerId: shipments.sellerId,
      status: shipments.status,
      externalId: shipments.externalId,
      externalStateCode: shipments.externalStateCode,
      integrationId: shipments.storeIntegrationId,
    })
    .from(shipments)
    .where(
      and(
        eq(shipments.carrier, CARRIER),
        isNotNull(shipments.externalId),
        isNotNull(shipments.storeIntegrationId),
        sql`${shipments.status} NOT IN ('delivered', 'returned', 'cancelled')`,
        sql`(${shipments.lastSyncedAt} IS NULL OR ${shipments.lastSyncedAt} < now() - make_interval(mins => ${staleMinutes}))`,
      ),
    )
    .orderBy(sql`${shipments.lastSyncedAt} ASC NULLS FIRST`)
    .limit(limit);

  // To the back of the queue first, so a store whose key stopped working can't hold up the others.
  if (rows.length) await db.update(shipments).set({ lastSyncedAt: sql`now()` }).where(inArray(shipments.id, rows.map((row) => row.id)));

  const byAccount = new Map<string, typeof rows>();
  for (const row of rows) {
    if (row.integrationId) byAccount.set(row.integrationId, [...(byAccount.get(row.integrationId) ?? []), row]);
  }
  const total = { checked: 0, moved: 0, failed: 0 };
  for (const [integrationId, list] of byAccount) {
    const account = await getShipbluAccountByIntegrationId(integrationId);
    if (!account) continue;
    for (const row of list) {
      if (!row.sellerId || !row.externalId) continue;
      total.checked += 1;
      const synced = await syncOne(account, { ...row, sellerId: row.sellerId, externalId: row.externalId }, null, callOptions);
      if (synced.ok) {
        if (synced.moved) total.moved += 1;
        continue;
      }
      total.failed += 1;
      if (synced.keyRejected) break;
    }
  }
  return total;
}
