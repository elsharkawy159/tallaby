"use server";

import { getOrderLock } from "@workspace/lib/billing/order-lock";
import { randomUUID } from "node:crypto";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import {
  and,
  db,
  desc,
  eq,
  inArray,
  orderItems,
  orders,
  sellerRiders,
  shipments,
  sql,
  users,
} from "@workspace/db";
import { getServiceClient } from "@workspace/db/supabase/service";
import { TALLABY_SERVICES_ENABLED } from "@workspace/lib/fulfillment";
import { cashDuePiastres } from "@workspace/lib/orders/cod-deposit";
import { isOrderMoneyIn } from "@workspace/lib/store-api/order-flow";
import { loadSupplierStandings } from "@workspace/lib/suppliers/state/server";
import {
  isAccessError,
  resolveSharedOrders,
  resolveSharedStore,
  type StoreAccessContext,
} from "@/lib/auth/require-seller.server";

import { applySellerShipmentStatus } from "@/lib/shipping/apply-seller-shipment";
import {
  canTransition,
  isSettled,
  isShippingStatus,
  isTerminal,
  SHIPPING_STATUSES,
  type ShippingStatus,
} from "@/lib/shipping/shipping-status";
import type {
  SellerRider,
  ShippingOrderRow,
  ShippingOverview,
} from "@/lib/shipping/shipping.types";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { getUser } from "./auth";

interface ActionResult<T = never> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

/** An error the seller should read; `key` lives in the "shipping.errors" messages. */
class ShippingError extends Error {
  constructor(
    readonly key: string,
    readonly values?: Record<string, string>
  ) {
    super(key);
  }
}

async function requireSellerId(): Promise<string> {
  const session = await getUser();
  const id = session?.user?.id;
  if (!id) throw new ShippingError("unauthorized");
  // Shipments carry customer names and addresses: hidden until the first top-up (F-68).
  if ((await getOrderLock(id)).ordersLocked) throw new ShippingError("unauthorized");
  return id;
}

async function fail(
  context: string,
  error: unknown
): Promise<{ success: false; error: string }> {
  // A staff refusal (F-09d): a role without the permission reads why, anything else as a sign-in.
  if (isAccessError(error)) error = new ShippingError(error.code === "forbidden" ? "forbidden" : "unauthorized");
  console.error(`${context}:`, error);
  const t = await getTranslations("shipping.errors");
  return {
    success: false,
    error: error instanceof ShippingError ? t(error.key, error.values) : t("generic"),
  };
}

/**
 * A staff member's scope on one order (F-09d): the store owner's account and
 * the order's store, both in every query; `canRefund` (orders.refund: the
 * owner or a manager) to cancel an order with money in.
 */
type StaffOrderScope = { storeId: string; canRefund: boolean };

const staffScopeOf = (access: StoreAccessContext): StaffOrderScope => ({
  storeId: access.store.id,
  canRefund: access.actor.permissions.includes("orders.refund"),
});

/** The order ids of a request, when they parse, for resolveSharedOrders. */
function orderIdsOf(input: unknown): unknown[] {
  const value = input as { orderId?: unknown; orderIds?: unknown } | null;
  if (Array.isArray(value?.orderIds)) return value.orderIds;
  return value?.orderId === undefined ? [] : [value.orderId];
}

async function message(key: string, values?: Record<string, string | number>) {
  const t = await getTranslations("shipping.messages");
  return t(key, values);
}

function refresh() {
  // Delivery tracking + riders live under each store's Orders (P3-06, F-145d).
  revalidateDashboardPath("/stores/[storeId]/orders", "layout");
}

const ELIGIBLE_ORDER_STATUSES = [
  "confirmed",
  "shipping_soon",
  "shipped",
  "out_for_delivery",
  "delivered",
  "returned",
  "cancelled",
] as const;

/**
 * An order is this seller's to ship when every line item is theirs (so a
 * multi-vendor order is never split between two shipping tools) and at least
 * one is seller-fulfilled. Physical orders that are delivered only.
 */
function ownedOrderCondition(orderIdColumn: unknown, sellerId: string) {
  // While Tallaby runs no fulfillment services every line is the seller's,
  // whatever stale fulfillment_type a product carries (orders/order-flow.lib.ts).
  const fulfilled = TALLABY_SERVICES_ENABLED
    ? sql` and oi.fulfillment_type = 'seller_fulfilled'`
    : sql``;
  return and(
    sql`exists (select 1 from order_items oi where oi.order_id = ${orderIdColumn} and oi.seller_id = ${sellerId}${fulfilled})`,
    sql`not exists (select 1 from order_items oi where oi.order_id = ${orderIdColumn} and oi.seller_id <> ${sellerId})`,
    sql`coalesce(${orders.isDigitalOnly}, false) = false`,
    // The customer collects a pickup order (0232, F-194): no rider.
    eq(orders.deliveryMethod, "delivery")
  )!;
}

/** `storeId`: a staff member's store (F-09d): the order must be in it, in the same SQL. */
async function loadOwnedOrder(orderId: string, sellerId: string, storeId?: string) {
  const [row] = await db
    .select({
      id: orders.id,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      depositStatus: orders.depositStatus,
      shipmentId: shipments.id,
      shipmentStatus: shipments.status,
      shipmentSellerId: shipments.sellerId,
    })
    .from(orders)
    .leftJoin(shipments, eq(shipments.orderId, orders.id))
    .where(
      and(
        eq(orders.id, orderId),
        ownedOrderCondition(orders.id, sellerId),
        storeId ? eq(orders.storeId, storeId) : undefined
      )
    )
    .limit(1);

  if (!row) throw new ShippingError("orderNotFound");
  if (row.shipmentId && row.shipmentSellerId !== sellerId) {
    throw new ShippingError("handledByTallaby");
  }
  return row;
}

/** A supplier ships its own products (F-99): no rider and no status change from here. */
async function refuseSupplierOrders(orderIds: string[]) {
  const standings = await loadSupplierStandings(db, orderIds);
  if (orderIds.some((id) => ["unsent", "held"].includes(standings.get(id) ?? "none"))) {
    throw new ShippingError("supplierOrder");
  }
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

async function loadRiders(sellerId: string): Promise<SellerRider[]> {
  const riders = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      isSuspended: users.isSuspended,
      isAvailable: users.isAvailable,
      createdAt: sellerRiders.createdAt,
    })
    .from(sellerRiders)
    .innerJoin(users, eq(users.id, sellerRiders.riderId))
    .where(eq(sellerRiders.sellerId, sellerId))
    .orderBy(desc(sellerRiders.createdAt));

  if (riders.length === 0) return [];

  const counts = await db
    .select({
      riderId: shipments.riderId,
      active: sql<number>`count(*) filter (where ${shipments.status} in ('assigned', 'out_for_delivery'))`,
      delivered: sql<number>`count(*) filter (where ${shipments.status} = 'delivered')`,
    })
    .from(shipments)
    .where(
      and(
        eq(shipments.sellerId, sellerId),
        inArray(
          shipments.riderId,
          riders.map((r) => r.id)
        )
      )
    )
    .groupBy(shipments.riderId);

  const byRider = new Map(counts.map((c) => [c.riderId, c]));

  return riders.map((r) => ({
    id: r.id,
    fullName: r.fullName,
    email: r.email,
    phone: r.phone,
    isActive: !(r.isSuspended ?? false),
    isAvailable: r.isAvailable ?? true,
    activeDeliveries: Number(byRider.get(r.id)?.active ?? 0),
    deliveredTotal: Number(byRider.get(r.id)?.delivered ?? 0),
    createdAt: r.createdAt,
  }));
}

/**
 * Orders › Delivery tracking: the orders of one store only (stores are
 * separate, owner 2026-11-29): `storeId` (the store in the address, F-145d),
 * else the sidebar's selected store. getSellerStores returns only this
 * seller's stores, so a `storeId` that is not one of them fails; a seller with
 * no store lists the account. Riders are the account's people, shared by every store.
 */
export async function getShippingOverview(storeId?: string): Promise<ActionResult<ShippingOverview>> {
  try {
    // A store shared with a staff member whose role has orders.view (F-09d): the
    // owner's account and only that store. Null: the owner path below, unchanged.
    const shared = storeId === undefined ? null : await resolveSharedStore(storeId, "orders.view");
    const [sellerId, { stores, selected: sidebarStore }] = shared
      ? [shared.seller.sellerId, { stores: [shared.store], selected: shared.store }]
      : await Promise.all([requireSellerId(), getSellerStores()]);
    // Never trust a client store id (rule 5): only one of this seller's own stores.
    const selected = storeId === undefined ? sidebarStore : (stores.find((s) => s.id === storeId) ?? null);
    if (storeId !== undefined && !selected) throw new ShippingError("generic");

    // Ids first (the eligibility rules are cleaner as plain SQL), then the
    // relational query for the rows themselves.
    const eligible = await db
      .select({ id: orders.id })
      .from(orders)
      .leftJoin(
        shipments,
        and(eq(shipments.orderId, orders.id), eq(shipments.sellerId, sellerId))
      )
      .where(
        and(
          ownedOrderCondition(orders.id, sellerId),
          selected ? eq(orders.storeId, selected.id) : undefined,
          sql`(${orders.status} in (${sql.join(
            ELIGIBLE_ORDER_STATUSES.map((s) => sql`${s}`),
            sql`, `
          )}) or ${shipments.id} is not null)`
        )
      )
      // Open deliveries first: finished orders never push one out of the list.
      .orderBy(
        sql`(${orders.status} IN ('delivered', 'returned', 'cancelled') OR coalesce(${shipments.status} IN ('delivered', 'returned', 'cancelled'), false))`,
        desc(orders.createdAt)
      )
      .limit(300);

    const ids = eligible.map((e) => e.id);

    const [orderRows, riders] = await Promise.all([
      ids.length === 0
        ? Promise.resolve([])
        : db.query.orders.findMany({
            where: inArray(orders.id, ids),
            orderBy: [desc(orders.createdAt)],
            columns: {
              id: true,
              orderNumber: true,
              status: true,
              totalAmount: true,
              depositAmount: true,
              depositStatus: true,
              currency: true,
              paymentMethod: true,
              paymentStatus: true,
              createdAt: true,
            },
            with: {
              user: { columns: { fullName: true, phone: true } },
              userAddress_shippingAddressId: {
                columns: {
                  fullName: true,
                  phone: true,
                  addressLine1: true,
                  addressLine2: true,
                  city: true,
                  deliveryInstructions: true,
                },
              },
              shipments: {
                columns: {
                  id: true,
                  status: true,
                  sellerId: true,
                  riderId: true,
                  failureReason: true,
                  assignedAt: true,
                  deliveredAt: true,
                },
              },
              orderItems: {
                where: eq(orderItems.sellerId, sellerId),
                columns: { productName: true, quantity: true, total: true },
              },
            },
          }),
      loadRiders(sellerId),
    ]);

    const riderNames = new Map(riders.map((r) => [r.id, r.fullName]));

    const rows: ShippingOrderRow[] = orderRows.map((o) => {
      const shipment = o.shipments?.[0] ?? null;
      const addr = o.userAddress_shippingAddressId;
      const items = o.orderItems ?? [];
      const total = items.reduce((sum, i) => sum + Number(i.total ?? 0), 0);
      // No shipment row yet: an order that already reached a final state some
      // other way (cancelled, delivered outside this flow) reads as that state.
      const orderStatus = o.status ?? "pending";
      const orderFinal: ShippingStatus | null =
        orderStatus === "cancelled" || orderStatus === "returned" || orderStatus === "delivered"
          ? orderStatus
          : null;
      const status: ShippingStatus =
        shipment && isShippingStatus(shipment.status)
          ? shipment.status
          : (orderFinal ?? "pending");

      return {
        id: o.id,
        orderNumber: o.orderNumber,
        createdAt: o.createdAt ?? new Date().toISOString(),
        orderStatus,
        shipmentId: shipment?.id ?? null,
        status,
        editable: shipment
          ? shipment.sellerId === sellerId
          : orderStatus === "confirmed" || orderStatus === "shipping_soon",
        failureReason: shipment?.failureReason ?? null,
        riderId: shipment?.riderId ?? null,
        riderName: shipment?.riderId ? (riderNames.get(shipment.riderId) ?? null) : null,
        customerName: addr?.fullName?.trim() || o.user?.fullName?.trim() || "Customer",
        customerPhone: addr?.phone?.trim() || o.user?.phone?.trim() || null,
        addressLine: [addr?.addressLine1, addr?.addressLine2].filter(Boolean).join(", "),
        city: addr?.city ?? null,
        deliveryInstructions: addr?.deliveryInstructions ?? null,
        itemCount: items.reduce((n, i) => n + (i.quantity ?? 1), 0),
        itemsSummary: items.map((i) => `${i.quantity ?? 1}× ${i.productName}`).join(", "),
        total,
        paymentMethod: o.paymentMethod ?? null,
        paymentStatus: o.paymentStatus ?? null,
        // The rest once the deposit is paid (F-21), as on the order and its papers.
        codDue: isSettled(o.paymentStatus) ? 0 : cashDuePiastres({ ...o, totalAmount: o.totalAmount ?? total }) / 100,
        currency: o.currency ?? "EGP",
        assignedAt: shipment?.assignedAt ?? null,
        deliveredAt: shipment?.deliveredAt ?? null,
      };
    });

    return { success: true, data: { orders: rows, riders } };
  } catch (error) {
    return fail("getShippingOverview", error);
  }
}

// ---------------------------------------------------------------------------
// Status + assignment
// ---------------------------------------------------------------------------

const updateStatusSchema = z.object({
  orderId: z.uuid(),
  status: z.enum(SHIPPING_STATUSES),
  failureReason: z.string().trim().max(500).optional(),
});

/**
 * One guarded status move for one of the seller's orders: ownership (and the
 * Tallaby-delivered read-only rule) in loadOwnedOrder, the transition graph,
 * then applySellerShipmentStatus (shipment + order + items + wallet hooks in
 * one transaction, with the expected-from-status guard).
 */
async function applyStatusChange(
  sellerId: string,
  orderId: string,
  status: ShippingStatus,
  failureReason?: string,
  staff?: StaffOrderScope
) {
  const order = await loadOwnedOrder(orderId, sellerId, staff?.storeId);
  await refuseSupplierOrders([orderId]);
  // Cancelling an order with money in is the owner's or a manager's (orders.refund, spec T12).
  if (staff && !staff.canRefund && status === "cancelled" && isOrderMoneyIn(order, false)) {
    throw new ShippingError("paidCancel");
  }
  if (!order.shipmentId || !order.shipmentStatus) {
    throw new ShippingError("assignFirst");
  }
  const from = order.shipmentStatus as ShippingStatus;
  if (!canTransition(from, status)) {
    throw new ShippingError("invalidTransition", { from, to: status });
  }
  if (status === "failed" && !failureReason) {
    throw new ShippingError("reasonRequired");
  }

  await applySellerShipmentStatus({
    orderId,
    sellerId,
    shipmentId: order.shipmentId,
    status,
    expectedFromStatus: from,
    failureReason,
  });
}

export async function updateShipmentStatus(input: unknown): Promise<ActionResult> {
  try {
    const shared = await resolveSharedOrders(orderIdsOf(input), "orders.manage");
    if (shared) {
      const { orderId, status, failureReason } = updateStatusSchema.parse(input);
      const access = shared.get(orderId);
      if (!access) throw new ShippingError("orderNotFound");
      await applyStatusChange(access.seller.sellerId, orderId, status, failureReason, staffScopeOf(access));
      refresh();
      return { success: true, message: await message("shipmentUpdated") };
    }
    const sellerId = await requireSellerId();
    const { orderId, status, failureReason } = updateStatusSchema.parse(input);
    await applyStatusChange(sellerId, orderId, status, failureReason);
    refresh();
    return { success: true, message: await message("shipmentUpdated") };
  } catch (error) {
    return fail("updateShipmentStatus", error);
  }
}

const bulkStatusSchema = z.object({
  orderIds: z.array(z.uuid()).min(1).max(100),
  // Moves that need no per-order input (a failure needs a reason).
  status: z.enum(["out_for_delivery", "delivered"]),
});

/**
 * Bulk "out for delivery" / "delivered" (PLAN.md P3-06). Each order is its own
 * guarded transaction through the same path as a single update; orders that
 * cannot make the move (wrong status, no rider, Tallaby-delivered) are skipped.
 */
export async function bulkUpdateShipmentStatus(
  input: unknown
): Promise<ActionResult<{ updated: number; skipped: number }>> {
  try {
    // Staff (F-09d): only orders of their stores move; any other id is skipped.
    const shared = await resolveSharedOrders(orderIdsOf(input), "orders.manage");
    const sellerId = shared ? null : await requireSellerId();
    const { orderIds, status } = bulkStatusSchema.parse(input);
    let updated = 0;
    let skipped = 0;
    for (const orderId of new Set(orderIds)) {
      try {
        const access = shared?.get(orderId);
        if (shared && !access) throw new ShippingError("orderNotFound");
        await (access
          ? applyStatusChange(access.seller.sellerId, orderId, status, undefined, staffScopeOf(access))
          : applyStatusChange(sellerId!, orderId, status));
        updated++;
      } catch (error) {
        if (!(error instanceof ShippingError)) console.error("bulkUpdateShipmentStatus:", error);
        skipped++;
      }
    }
    refresh();
    return {
      success: true,
      data: { updated, skipped },
      message: await message("bulkUpdated", { updated, skipped }),
    };
  } catch (error) {
    return fail("bulkUpdateShipmentStatus", error);
  }
}

const assignSchema = z.object({
  orderIds: z.array(z.uuid()).min(1).max(100),
  riderId: z.uuid(),
});

/** Assigns (or reassigns) a seller rider to one or many orders. */
export async function assignRider(
  input: unknown
): Promise<ActionResult<{ assigned: number }>> {
  try {
    // Staff (F-09d): every order must be in one store shared with them
    // (orders.manage); the rider must be the store owner's. Rider management stays owner only.
    const shared = await resolveSharedOrders(orderIdsOf(input), "orders.manage");
    let sellerId: string;
    let storeId: string | undefined;
    if (shared) {
      const ids = assignSchema.parse(input).orderIds;
      const scopes = ids.map((id) => shared.get(id));
      const first = scopes[0];
      if (!first || scopes.some((scope) => scope?.store.id !== first.store.id)) throw new ShippingError("orderNotFound");
      sellerId = first.seller.sellerId;
      storeId = first.store.id;
    } else {
      sellerId = await requireSellerId();
    }
    const { orderIds, riderId } = assignSchema.parse(input);

    const [rider] = await db
      .select({ id: users.id, isSuspended: users.isSuspended })
      .from(sellerRiders)
      .innerJoin(users, eq(users.id, sellerRiders.riderId))
      .where(and(eq(sellerRiders.sellerId, sellerId), eq(sellerRiders.riderId, riderId)))
      .limit(1);

    if (!rider) throw new ShippingError("riderNotFound");
    if (rider.isSuspended) throw new ShippingError("riderDeactivated");

    const loaded = await Promise.all(orderIds.map((id) => loadOwnedOrder(id, sellerId, storeId)));
    await refuseSupplierOrders(orderIds);

    for (const o of loaded) {
      const current = (o.shipmentStatus ?? "pending") as ShippingStatus;
      const readyToShip = o.status === "confirmed" || o.status === "shipping_soon";
      if (isTerminal(current) || (!o.shipmentId && !readyToShip)) {
        throw new ShippingError("notReadyToShip");
      }
    }

    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      for (const o of loaded) {
        await tx
          .insert(shipments)
          .values({
            orderId: o.id,
            sellerId,
            riderId,
            carrier: "seller",
            status: "assigned",
            assignedAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: shipments.orderId,
            set: {
              riderId,
              status: "assigned",
              assignedAt: now,
              updatedAt: now,
              failureReason: null,
            },
            // Never take over a shipment another party created.
            setWhere: eq(shipments.sellerId, sellerId),
          });
      }

      await tx
        .update(orders)
        .set({ status: "shipped", updatedAt: now })
        .where(
          and(
            inArray(orders.id, orderIds),
            inArray(orders.status, ["confirmed", "shipping_soon"])
          )
        );

      await tx
        .update(orderItems)
        .set({ status: "shipping_soon", updatedAt: now })
        .where(
          and(inArray(orderItems.orderId, orderIds), eq(orderItems.sellerId, sellerId))
        );
    });

    refresh();
    return {
      success: true,
      data: { assigned: orderIds.length },
      message: await message("ordersAssigned", { count: orderIds.length }),
    };
  } catch (error) {
    return fail("assignRider", error);
  }
}

// ---------------------------------------------------------------------------
// Rider management
// ---------------------------------------------------------------------------

const riderFields = {
  fullName: z.string().trim().min(1, "Name is required").max(200),
  phone: z.string().trim().min(1, "Phone is required").max(50),
};

const createRiderSchema = z.object({
  ...riderFields,
  email: z.email("Enter a valid email address"),
});

const updateRiderSchema = z.object({ riderId: z.uuid(), ...riderFields });

const toggleSchema = z.object({ riderId: z.uuid(), value: z.boolean() });

async function requireOwnedRider(sellerId: string, riderId: string) {
  const [link] = await db
    .select({ id: sellerRiders.id })
    .from(sellerRiders)
    .where(and(eq(sellerRiders.sellerId, sellerId), eq(sellerRiders.riderId, riderId)))
    .limit(1);
  if (!link) throw new ShippingError("riderNotFound");
}

/**
 * Riders are platform users with role = 'driver' (same as Tallaby's own), so
 * this creates an auth account with the service-role client — gated by the
 * seller session above, never exposed to the browser — then links it to the
 * seller. The rider signs in on the shipping app after resetting their password.
 */
export async function createSellerRider(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const sellerId = await requireSellerId();
    const { fullName, email, phone } = createRiderSchema.parse(input);

    const supabase = getServiceClient();
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password: randomUUID(),
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (error || !data.user) {
      throw new ShippingError("createRiderFailed");
    }

    const riderId = data.user.id;

    await db.transaction(async (tx) => {
      await tx
        .insert(users)
        .values({
          id: riderId,
          email,
          fullName,
          phone,
          role: "driver",
          isVerified: true,
          isSuspended: false,
          isAvailable: true,
        })
        .onConflictDoUpdate({
          target: users.id,
          set: { fullName, phone, role: "driver", isVerified: true },
        });
      await tx.insert(sellerRiders).values({ sellerId, riderId });
    });

    refresh();
    return { success: true, data: { id: riderId }, message: await message("riderAdded") };
  } catch (error) {
    return fail("createSellerRider", error);
  }
}

export async function updateSellerRider(input: unknown): Promise<ActionResult> {
  try {
    const sellerId = await requireSellerId();
    const { riderId, fullName, phone } = updateRiderSchema.parse(input);
    await requireOwnedRider(sellerId, riderId);

    await db
      .update(users)
      .set({ fullName, phone, updatedAt: new Date().toISOString() })
      .where(and(eq(users.id, riderId), eq(users.role, "driver")));

    refresh();
    return { success: true, message: await message("riderUpdated") };
  } catch (error) {
    return fail("updateSellerRider", error);
  }
}

export async function setSellerRiderActive(input: unknown): Promise<ActionResult> {
  try {
    const sellerId = await requireSellerId();
    const { riderId, value } = toggleSchema.parse(input);
    await requireOwnedRider(sellerId, riderId);

    await db
      .update(users)
      .set({ isSuspended: !value, updatedAt: new Date().toISOString() })
      .where(and(eq(users.id, riderId), eq(users.role, "driver")));

    refresh();
    return {
      success: true,
      message: await message(value ? "riderActivated" : "riderDeactivatedMessage"),
    };
  } catch (error) {
    return fail("setSellerRiderActive", error);
  }
}

export async function setSellerRiderAvailable(input: unknown): Promise<ActionResult> {
  try {
    const sellerId = await requireSellerId();
    const { riderId, value } = toggleSchema.parse(input);
    await requireOwnedRider(sellerId, riderId);

    await db
      .update(users)
      .set({ isAvailable: value, updatedAt: new Date().toISOString() })
      .where(and(eq(users.id, riderId), eq(users.role, "driver")));

    refresh();
    return { success: true, message: await message("saved") };
  } catch (error) {
    return fail("setSellerRiderAvailable", error);
  }
}
