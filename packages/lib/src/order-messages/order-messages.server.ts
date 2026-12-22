/**
 * Customer order messages (ROADMAP.md F-127): the email app's settings, the
 * paid status pack of both apps, and customers a seller stopped messages to.
 * Server-only, never cached (rule 8).
 *
 * Tenant isolation (rule 5): functions for the dashboard take the session's
 * seller and check that the store is theirs. The send paths pass ids read from
 * the order row on the server.
 *
 * Before migration 0202 the two tables are missing: every store reads as the
 * default (app on, confirmation on) and nobody is muted.
 */
import {
  and,
  db,
  eq,
  isNull,
  orders,
  storeAppInstalls,
  storeMessageMutes,
  storeOrderEmailSettings,
  stores,
  userAddresses,
  users,
} from "@workspace/db";
import { installStoreApp, uninstallStoreApp, type AppInstallResult, type AppResolver } from "../billing/app-billing.server";
import { customerKey, parseCustomerKey } from "../customers/customers.lib";
import { assertStoreOwnedBy } from "../stores/store-scope.server";
import {
  isOrderMessageApp,
  ORDER_EMAILS_APP,
  orderStatusPackCents,
  orderStatusPackPiastres,
  type OrderMessageApp,
  type OrderMessageSettings,
} from "./order-messages.lib";

export * from "./order-messages.lib";

/** A missing table (42P01) is 0202 not applied yet: quiet. Anything else is logged by code only. */
function logReadFailure(what: string, error: unknown) {
  const e = error as { code?: unknown; cause?: { code?: unknown } } | null;
  const code = e?.cause?.code ?? e?.code;
  if (code !== "42P01") console.error(`order messages: ${what} read failed`, typeof code === "string" ? code : "unknown");
}

// ── Status pack ──────────────────────────────────────────────────────────

/** The pack as the install engine bills it: per order, at the manifest's EGP price (the USD one only fills the legacy column). */
const statusPack: AppResolver = (key) =>
  isOrderMessageApp(key) ? { key, pricing: { model: "per_order", usdCents: orderStatusPackCents(key), piastres: orderStatusPackPiastres(key) }, live: true } : null;

/** Whether the store pays for this app's order status messages. Throws on a database error. */
export async function isStatusPackOn(storeId: string, app: OrderMessageApp): Promise<boolean> {
  const [row] = await db
    .select({ id: storeAppInstalls.id })
    .from(storeAppInstalls)
    .where(
      and(
        eq(storeAppInstalls.storeId, storeId),
        eq(storeAppInstalls.appKey, app),
        eq(storeAppInstalls.pricingModel, "per_order"),
        isNull(storeAppInstalls.uninstalledAt),
      ),
    )
    .limit(1);
  return Boolean(row);
}

type PackTarget = { sellerId: string; storeId: string; app: OrderMessageApp };

/** Turns the pack on. Nothing is charged now; an order pays when it gets its first status message. */
export async function turnOnStatusPack({ app, ...target }: PackTarget & { actorId: string }): Promise<AppInstallResult> {
  const result = await installStoreApp({ ...target, appKey: app }, statusPack);
  return !result.success && result.error === "already_installed" ? { success: true } : result;
}

/** Turns the pack off right away. Already off is fine. */
export async function turnOffStatusPack({ app, ...target }: PackTarget): Promise<void> {
  await uninstallStoreApp({ ...target, appKey: app });
}

// ── Email app settings (0202) ────────────────────────────────────────────

export type OrderEmailSwitches = Pick<OrderMessageSettings, "enabled" | "confirmation">;
const EMAIL_DEFAULTS: OrderEmailSwitches = { enabled: true, confirmation: true };

/** The store's email switches; no row, or a failed read, is the default: on. */
export async function getOrderEmailSwitches(storeId: string): Promise<OrderEmailSwitches> {
  try {
    const [row] = await db
      .select({ enabled: storeOrderEmailSettings.enabled, confirmation: storeOrderEmailSettings.confirmation })
      .from(storeOrderEmailSettings)
      .where(eq(storeOrderEmailSettings.storeId, storeId))
      .limit(1);
    return row ?? { ...EMAIL_DEFAULTS };
  } catch (error) {
    logReadFailure("email settings", error);
    return { ...EMAIL_DEFAULTS };
  }
}

async function saveOrderEmailSwitches(sellerId: string, storeId: string, values: OrderEmailSwitches): Promise<void> {
  const set = { ...values, updatedAt: new Date().toISOString() };
  await db
    .insert(storeOrderEmailSettings)
    .values({ storeId, sellerId, ...set })
    // The row is keyed by store; never take over a row saved under another seller.
    .onConflictDoUpdate({ target: storeOrderEmailSettings.storeId, set, setWhere: eq(storeOrderEmailSettings.sellerId, sellerId) });
}

/** The email app's settings page. */
export async function getStoreOrderEmails(sellerId: string, storeId: string): Promise<OrderMessageSettings> {
  await assertStoreOwnedBy(sellerId, storeId);
  const [switches, statuses] = await Promise.all([getOrderEmailSwitches(storeId), isStatusPackOn(storeId, ORDER_EMAILS_APP)]);
  return { ...switches, statuses: switches.enabled && statuses };
}

/** Turns the store's free order confirmation email on or off. */
export async function setOrderEmailConfirmation(sellerId: string, storeId: string, confirmation: boolean): Promise<void> {
  await assertStoreOwnedBy(sellerId, storeId);
  const { enabled } = await getOrderEmailSwitches(storeId);
  await saveOrderEmailSwitches(sellerId, storeId, { enabled, confirmation });
}

/**
 * The App Center's install (with the confirmation on) and remove of the email
 * app. Removing it also ends the status pack, so installing again never starts
 * charging by itself.
 */
export async function setOrderEmailsInstalled(sellerId: string, storeId: string, enabled: boolean): Promise<void> {
  await assertStoreOwnedBy(sellerId, storeId);
  await saveOrderEmailSwitches(sellerId, storeId, { enabled, confirmation: true });
  if (!enabled) await turnOffStatusPack({ sellerId, storeId, app: ORDER_EMAILS_APP });
}

// ── Customers with messages stopped (0202) ───────────────────────────────

/** Customer keys (`p:<phone>` / `u:<user id>`) of the seller's store that get no order messages. */
export async function listMutedCustomers(sellerId: string, storeId: string): Promise<string[]> {
  try {
    const rows = await db
      .select({ key: storeMessageMutes.customerKey })
      .from(storeMessageMutes)
      .innerJoin(stores, eq(stores.id, storeMessageMutes.storeId))
      .where(and(eq(storeMessageMutes.storeId, storeId), eq(stores.sellerId, sellerId)));
    return rows.map((row) => row.key);
  } catch (error) {
    logReadFailure("muted customers", error);
    return [];
  }
}

/** Stops or resumes order messages (email and WhatsApp) to one customer of the store. False for a malformed key. */
export async function setCustomerMuted(
  sellerId: string,
  input: { storeId: string; key: string; muted: boolean; userId: string },
): Promise<boolean> {
  if (!parseCustomerKey(input.key)) return false;
  await assertStoreOwnedBy(sellerId, input.storeId);
  if (input.muted) {
    await db
      .insert(storeMessageMutes)
      .values({ storeId: input.storeId, customerKey: input.key, createdBy: input.userId })
      .onConflictDoNothing();
  } else {
    await db
      .delete(storeMessageMutes)
      .where(and(eq(storeMessageMutes.storeId, input.storeId), eq(storeMessageMutes.customerKey, input.key)));
  }
  return true;
}

/**
 * Whether the order's store stopped messages to its customer, matched the way
 * the Customers page groups orders. A failed read is "no": order messages are
 * on by default.
 */
export async function isOrderCustomerMuted(orderId: string): Promise<boolean> {
  try {
    const [order] = await db
      .select({ storeId: orders.storeId, userId: orders.userId, addressPhone: userAddresses.phone, userPhone: users.phone })
      .from(orders)
      .leftJoin(userAddresses, eq(userAddresses.id, orders.shippingAddressId))
      .leftJoin(users, eq(users.id, orders.userId))
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!order?.storeId) return false;
    const [muted] = await db
      .select({ key: storeMessageMutes.customerKey })
      .from(storeMessageMutes)
      .where(and(eq(storeMessageMutes.storeId, order.storeId), eq(storeMessageMutes.customerKey, customerKey(order))))
      .limit(1);
    return Boolean(muted);
  } catch (error) {
    logReadFailure("muted customer", error);
    return false;
  }
}
