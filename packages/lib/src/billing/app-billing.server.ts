import { and, db, desc, eq, gt, isNull, lte, or, sellerNotifications, sellers, storeAppInstalls, stores, walletTransactions } from "@workspace/db";
import {
  DEFAULT_NEGATIVE_LIMIT,
  DuplicateStoreWalletEntryError,
  getStoreWalletSummary,
  postStoreWalletEntry,
  STORE_WALLET_REFERENCE_TYPES,
  StoreWalletCurrencyError,
  StoreWalletLimitError,
  StoreWalletNotActiveError,
} from "@workspace/db/wallet";
import { CART_REMINDER_APPS, cartReminderChannelOf } from "../cart-reminders/cart-reminders.lib";
import { getStoreApp, isStoreAppFreeWithPro, isStoreAppLive, storeAppPricing } from "../integrations/catalog";
import { isSwitchOn } from "../stores/platform-switches.server";
import {
  appChargeAmount,
  appChargeReference,
  appPricePiastres,
  installPricePiastres,
  isPaidAppPricing,
  isValidAppPricing,
  isValidAppUsageEvent,
  type AppCharge,
  type AppPricing,
  type AppPricingModel,
  type AppUsageUnit,
} from "./app-pricing.lib";
import { addOneMonth, effectivePlanId, PLAN_GRACE_DAYS } from "./billing.lib";
import { getBillingState } from "./billing.server";

/**
 * Store app installs and their charges from the EGP store wallet, in piastres
 * (ROADMAP.md F-47; EGP since 0217, docs/plans/egp-pricing.md; docs/superpowers/specs/2026-11-03-apps-marketplace-design.md).
 * Server-only. Callers pass the session's seller and an explicit store; every
 * query filters on both. No app charge may take the wallet past its limit.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type InstallRow = typeof storeAppInstalls.$inferSelect;

/** What the engine needs from a catalog entry. Tests pass their own, so no paid app has to ship. */
/** What the seller reads on their wallet ledger. */
const APP_CHARGE_DESCRIPTIONS: Record<string, string> = {
  customer_notifications: "Order status emails",
  whatsapp: "WhatsApp order status messages",
  remove_branding: "Remove Tallaby badge",
  cart_reminders_whatsapp: "Cart reminder on WhatsApp",
  cart_reminders_email: "Cart reminder by email",
};

/** `freeWithPro`: a monthly app that charges nothing for a period that starts while the seller is on Pro (F-110). */
export type BillableApp = { key: string; pricing: AppPricing; live: boolean; freeWithPro?: boolean };
export type AppResolver = (key: string) => BillableApp | null;

const catalogApp: AppResolver = (key) => {
  const app = getStoreApp(key);
  // The order message apps are on by default and keep their own switch; only their paid pack is an install (F-127).
  if (app?.orderStatusUsdCents) return null;
  return app ? { key: app.key, pricing: storeAppPricing(app), live: isStoreAppLive(app), freeWithPro: isStoreAppFreeWithPro(app) } : null;
};

/**
 * The rate that converts a legacy USD price (`egp_conversion_rate`). Read only when an
 * install row has no `price_piastres` (an install from before the conversion), so a normal
 * charge costs no extra query.
 */
async function legacyRate(): Promise<number | null> {
  return (await getBillingState()).egpConversionRate;
}

type AppTarget = { sellerId: string; storeId: string; appKey: string };

export type AppInstallError =
  | "not_available"
  | "not_live"
  | "not_found"
  | "already_installed"
  | "insufficient_balance"
  | "wallet_inactive"
  /** The wallet is not in EGP (a USD wallet the conversion has not reached yet). */
  | "wallet_not_egp";

export type AppInstallResult = { success: true } | { success: false; error: AppInstallError };
export type AppUninstallResult = { success: true; endsAt: string | null } | { success: false; error: "not_installed" };
export type AppUsageResult =
  | { charged: true }
  | { charged: false; reason: "duplicate" | "invalid" | "not_installed" | "insufficient_balance" | "wallet_not_egp" };

const liveInstall = ({ sellerId, storeId, appKey }: AppTarget) =>
  and(
    eq(storeAppInstalls.sellerId, sellerId),
    eq(storeAppInstalls.storeId, storeId),
    eq(storeAppInstalls.appKey, appKey),
    isNull(storeAppInstalls.uninstalledAt),
  );

async function charge(
  tx: Tx,
  target: AppTarget,
  piastres: number,
  what: AppCharge,
  extra: { actorId?: string | null; orderId?: string | null; quantity?: number; metadata?: Record<string, unknown> } = {},
) {
  const referenceType = STORE_WALLET_REFERENCE_TYPES.storeApp;
  const referenceId = appChargeReference(target.storeId, target.appKey, what);
  // The wallet checks the balance before the claim, so a retry of a paid charge
  // on a short wallet would read as "can't pay". The unique index still decides a race.
  const [paid] = await tx
    .select({ id: walletTransactions.id })
    .from(walletTransactions)
    .where(
      and(
        eq(walletTransactions.sellerId, target.sellerId),
        eq(walletTransactions.type, "service_charge"),
        eq(walletTransactions.referenceType, referenceType),
        eq(walletTransactions.referenceId, referenceId),
      ),
    );
  if (paid) throw new DuplicateStoreWalletEntryError(target.sellerId, "service_charge", referenceType, referenceId);

  return postStoreWalletEntry(tx, {
    sellerId: target.sellerId,
    storeId: target.storeId,
    orderId: extra.orderId ?? null,
    type: "service_charge",
    amount: appChargeAmount(piastres, extra.quantity ?? 1),
    currency: "EGP",
    referenceType,
    referenceId,
    description: APP_CHARGE_DESCRIPTIONS[target.appKey] ?? `App: ${target.appKey}`,
    metadata: { appKey: target.appKey, model: what.model, piastres, ...extra.metadata },
    createdBy: extra.actorId ?? null,
    enforceNegativeLimit: true,
  });
}

/**
 * Whether the seller's Pro plan is active at `at` (effectivePlanId: the plan dates decide).
 * Pro alone: "free with Pro" is a Pro feature, so Basic pays for these apps like Free.
 */
async function sellerOnPro(tx: Tx, sellerId: string, at: Date): Promise<boolean> {
  const [seller] = await tx
    .select({ plan: sellers.plan, planExpiresAt: sellers.planExpiresAt, planGraceUntil: sellers.planGraceUntil })
    .from(sellers)
    .where(eq(sellers.id, sellerId));
  return seller ? effectivePlanId(seller, at) === "pro" : false;
}

/** Whether this period of a monthly install was charged (its claim is in the ledger). */
async function monthlyPeriodPaid(tx: Tx, target: AppTarget, periodStart: Date): Promise<boolean> {
  const [paid] = await tx
    .select({ id: walletTransactions.id })
    .from(walletTransactions)
    .where(
      and(
        eq(walletTransactions.sellerId, target.sellerId),
        eq(walletTransactions.type, "service_charge"),
        eq(walletTransactions.referenceType, STORE_WALLET_REFERENCE_TYPES.storeApp),
        eq(walletTransactions.referenceId, appChargeReference(target.storeId, target.appKey, { model: "monthly", periodStart })),
      ),
    );
  return Boolean(paid);
}

function walletRefusal(error: unknown): "insufficient_balance" | "wallet_inactive" | "wallet_not_egp" | null {
  if (error instanceof StoreWalletLimitError) return "insufficient_balance";
  if (error instanceof StoreWalletNotActiveError) return "wallet_inactive";
  if (error instanceof StoreWalletCurrencyError) return "wallet_not_egp";
  return null;
}

/**
 * Installs an app. A paid one refuses while billing is off. This is the
 * entry point for the dashboard; `resolveApp` is only for tests.
 */
export async function installStoreApp(
  input: AppTarget & { actorId: string },
  resolveApp: AppResolver = catalogApp,
): Promise<AppInstallResult> {
  const app = resolveApp(input.appKey);
  if (!app || !app.live) return { success: false, error: "not_available" };
  // The cart reminder apps are "Coming soon" until their Admin switch is on (F-158).
  const channel = cartReminderChannelOf(app.key);
  if (channel && !(await isSwitchOn(CART_REMINDER_APPS[channel]))) return { success: false, error: "not_available" };
  if (isPaidAppPricing(app.pricing) && !(await getBillingState()).billingLive) return { success: false, error: "not_live" };
  return chargeAndInstallApp(input, app);
}

/** The install itself, below the billing-live check. Callers use `installStoreApp`. */
export async function chargeAndInstallApp(
  input: AppTarget & { actorId: string },
  app: BillableApp,
  now: Date = new Date(),
): Promise<AppInstallResult> {
  const { pricing } = app;
  if (!isValidAppPricing(pricing)) return { success: false, error: "not_available" };
  // The EGP price (the manifest's; a price with only usdCents is converted at the conversion rate).
  const priceInPiastres = isPaidAppPricing(pricing)
    ? appPricePiastres(pricing, pricing.piastres === undefined ? await legacyRate() : null)
    : 0;
  if (priceInPiastres === null) return { success: false, error: "not_available" };
  try {
    return await db.transaction(async (tx): Promise<AppInstallResult> => {
      const [store] = await tx
        .select({ id: stores.id })
        .from(stores)
        .where(and(eq(stores.id, input.storeId), eq(stores.sellerId, input.sellerId), isNull(stores.deletedAt)));
      if (!store) return { success: false, error: "not_found" };

      const [existing] = await tx.select().from(storeAppInstalls).where(liveInstall(input)).for("update");
      if (existing) {
        // Removed but still paid for: installing again just keeps it, with no charge.
        if (!existing.cancelAtPeriodEnd) return { success: false, error: "already_installed" };
        await tx
          .update(storeAppInstalls)
          .set({ cancelAtPeriodEnd: false, updatedAt: now.toISOString() })
          .where(eq(storeAppInstalls.id, existing.id));
        return { success: true };
      }

      const monthly = pricing.model === "monthly";
      const inserted = await tx
        .insert(storeAppInstalls)
        .values({
          sellerId: input.sellerId,
          storeId: input.storeId,
          appKey: input.appKey,
          pricingModel: pricing.model,
          priceUsdCents: isPaidAppPricing(pricing) ? pricing.usdCents : 0,
          pricePiastres: priceInPiastres,
          usageUnit: pricing.model === "usage" ? pricing.unit : null,
          currentPeriodStart: monthly ? now.toISOString() : null,
          currentPeriodEnd: monthly ? addOneMonth(now).toISOString() : null,
          installedBy: input.actorId,
        })
        .onConflictDoNothing()
        .returning({ id: storeAppInstalls.id });
      // A double click: the other request won the unique index and took the charge.
      if (!inserted.length) return { success: false, error: "already_installed" };

      if (pricing.model === "one_time") {
        try {
          await charge(tx, input, priceInPiastres, { model: "one_time" }, { actorId: input.actorId });
        } catch (error) {
          // A bought app stays bought: the claim is taken, so this reinstall is free.
          if (!(error instanceof DuplicateStoreWalletEntryError)) throw error;
        }
      } else if (monthly && !(app.freeWithPro && (await sellerOnPro(tx, input.sellerId, now)))) {
        // A free-with-Pro app on Pro starts its month with no charge; the next renewal decides again (F-110).
        await charge(tx, input, priceInPiastres, { model: "monthly", periodStart: now }, { actorId: input.actorId });
      }
      return { success: true };
    });
  } catch (error) {
    const refusal = walletRefusal(error);
    if (refusal) return { success: false, error: refusal };
    throw error;
  }
}

function endInstall(tx: Tx, installId: string, reason: "seller" | "payment_failed" | "retired", stamp: string) {
  return tx
    .update(storeAppInstalls)
    .set({ uninstalledAt: stamp, uninstallReason: reason, graceUntil: null, cancelAtPeriodEnd: false, updatedAt: stamp })
    .where(eq(storeAppInstalls.id, installId));
}

/**
 * Removes an app. A monthly app in a paid period stays until the period ends,
 * with no refund (`endsAt`); everything else goes right away, including a
 * month that was free with Pro (F-110: nothing was paid for it).
 */
export async function uninstallStoreApp(target: AppTarget, now: Date = new Date()): Promise<AppUninstallResult> {
  return db.transaction(async (tx): Promise<AppUninstallResult> => {
    const [install] = await tx.select().from(storeAppInstalls).where(liveInstall(target)).for("update");
    if (!install) return { success: false, error: "not_installed" };

    const stamp = now.toISOString();
    const paidUntil = install.currentPeriodEnd ? new Date(install.currentPeriodEnd) : null;
    const inPeriod = install.pricingModel === "monthly" && !install.graceUntil && paidUntil && paidUntil > now;
    if (inPeriod && install.currentPeriodStart && (await monthlyPeriodPaid(tx, target, new Date(install.currentPeriodStart)))) {
      await tx
        .update(storeAppInstalls)
        .set({ cancelAtPeriodEnd: true, updatedAt: stamp })
        .where(eq(storeAppInstalls.id, install.id));
      return { success: true, endsAt: paidUntil.toISOString() };
    }
    await endInstall(tx, install.id, "seller", stamp);
    return { success: true, endsAt: null };
  });
}

/**
 * Bills one usage event. Call it before the action, and run the action only on
 * `charged` or `duplicate` (a retry of an event already paid for). An app that
 * is billed after the action (a WhatsApp message, once delivered) asks
 * `lockAppUsageRoom` first and passes `since`, when the action started: an app
 * removed after that still pays for it.
 */
export async function chargeAppUsage(target: AppTarget & { eventId: string; quantity?: number; since?: Date }): Promise<AppUsageResult> {
  const quantity = target.quantity ?? 1;
  if (!isValidAppUsageEvent(target.eventId, quantity)) return { charged: false, reason: "invalid" };
  try {
    return await db.transaction(async (tx): Promise<AppUsageResult> => {
      const [install] = await tx
        .select()
        .from(storeAppInstalls)
        .where(
          target.since
            ? and(
                eq(storeAppInstalls.sellerId, target.sellerId),
                eq(storeAppInstalls.storeId, target.storeId),
                eq(storeAppInstalls.appKey, target.appKey),
                or(isNull(storeAppInstalls.uninstalledAt), gt(storeAppInstalls.uninstalledAt, target.since.toISOString())),
              )
            : liveInstall(target),
        )
        .orderBy(desc(storeAppInstalls.installedAt))
        .limit(1);
      if (!install || install.pricingModel !== "usage") return { charged: false, reason: "not_installed" };
      const price = installPricePiastres(install, install.pricePiastres === null ? await legacyRate() : null);
      if (price === null) return { charged: false, reason: "invalid" };
      await charge(
        tx,
        target,
        price,
        { model: "usage", eventId: target.eventId },
        { quantity, metadata: { unit: install.usageUnit, quantity } },
      );
      return { charged: true };
    });
  } catch (error) {
    if (error instanceof DuplicateStoreWalletEntryError) return { charged: false, reason: "duplicate" };
    const refusal = walletRefusal(error);
    if (refusal === "wallet_not_egp") return { charged: false, reason: "wallet_not_egp" };
    if (refusal) return { charged: false, reason: "insufficient_balance" };
    throw error;
  }
}

async function notify(tx: Tx, install: InstallRow, type: "app_renewed" | "app_renewal_failed" | "app_ended", key: string) {
  await tx
    .insert(sellerNotifications)
    .values({
      sellerId: install.sellerId,
      storeId: install.storeId,
      type,
      data: { appKey: install.appKey, storeId: install.storeId },
      dedupeKey: `${type}:${install.id}:${key}`,
    })
    .onConflictDoNothing();
}

async function startGrace(tx: Tx, install: InstallRow, now: Date) {
  await tx
    .update(storeAppInstalls)
    .set({ graceUntil: new Date(now.getTime() + PLAN_GRACE_DAYS * 86_400_000).toISOString(), updatedAt: now.toISOString() })
    .where(eq(storeAppInstalls.id, install.id));
  await notify(tx, install, "app_renewal_failed", now.toISOString());
}

/**
 * Bills a store's per-order apps inside the order's transaction. It never
 * fails the order over money: a wallet that can't pay forgives this order's
 * charge and puts the app in grace, and a charge that succeeds ends grace.
 */
export async function chargeStoreAppsForOrder(
  tx: Tx,
  /** `appKey`: only this app's charge (a WhatsApp message never bills the email pack). */
  order: { sellerId: string; storeId: string; orderId: string; appKey?: string },
  now: Date = new Date(),
): Promise<{ charged: number; forgiven: number }> {
  const counts = { charged: 0, forgiven: 0 };
  const installs = await tx
    .select()
    .from(storeAppInstalls)
    .where(
      and(
        eq(storeAppInstalls.sellerId, order.sellerId),
        eq(storeAppInstalls.storeId, order.storeId),
        eq(storeAppInstalls.pricingModel, "per_order"),
        isNull(storeAppInstalls.uninstalledAt),
        order.appKey ? eq(storeAppInstalls.appKey, order.appKey) : undefined,
      ),
    );
  for (const install of installs) {
    const target = { sellerId: order.sellerId, storeId: order.storeId, appKey: install.appKey };
    // No EGP price and no conversion rate: nothing to charge, and the order never waits on it.
    const price = installPricePiastres(install, install.pricePiastres === null ? await legacyRate() : null);
    if (price === null) continue;
    try {
      await charge(tx, target, price, { model: "per_order", orderId: order.orderId }, { orderId: order.orderId });
      counts.charged += 1;
      if (install.graceUntil) {
        await tx
          .update(storeAppInstalls)
          .set({ graceUntil: null, updatedAt: now.toISOString() })
          .where(eq(storeAppInstalls.id, install.id));
      }
    } catch (error) {
      if (error instanceof DuplicateStoreWalletEntryError) continue;
      if (!walletRefusal(error)) throw error;
      counts.forgiven += 1;
      if (!install.graceUntil) await startGrace(tx, install, now);
    }
  }
  return counts;
}

/**
 * Asks before doing something that costs Tallaby money for a per-order app:
 * the order is already paid for, or the wallet can pay it now. If it can't,
 * the app goes into grace (the seller's bell asks for a top-up) and the caller
 * skips the action. Nothing is charged here.
 */
export async function canPayStoreAppForOrder(target: AppTarget & { orderId: string }, now: Date = new Date()): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [install] = await tx.select().from(storeAppInstalls).where(liveInstall(target)).for("update");
    if (!install || install.pricingModel !== "per_order") return false;
    const [paid] = await tx
      .select({ id: walletTransactions.id })
      .from(walletTransactions)
      .where(
        and(
          eq(walletTransactions.sellerId, target.sellerId),
          eq(walletTransactions.type, "service_charge"),
          eq(walletTransactions.referenceType, STORE_WALLET_REFERENCE_TYPES.storeApp),
          eq(walletTransactions.referenceId, appChargeReference(target.storeId, target.appKey, { model: "per_order", orderId: target.orderId })),
        ),
      );
    if (paid) return true;
    const price = installPricePiastres(install, install.pricePiastres === null ? await legacyRate() : null);
    if (price === null) return false;
    const wallet = await getStoreWalletSummary(tx, target.sellerId);
    const piastres = (amount: string | null | undefined) => Math.round(Number(amount ?? 0) * 100);
    if (
      wallet?.status === "active" &&
      piastres(wallet.balance) - price >= -piastres(wallet.negativeLimit ?? DEFAULT_NEGATIVE_LIMIT)
    ) {
      return true;
    }
    if (!install.graceUntil) await startGrace(tx, install, now);
    return false;
  });
}

/**
 * How many more units of a usage app the wallet can pay for, less `reserved`:
 * units already under way that no charge was made for yet. Null when the app
 * isn't installed. For an app billed after the action. It locks the install
 * row, so two runs of one store never count the same money; insert the work in
 * the same transaction. A wallet that can't pay for one unit puts the app in
 * grace (the seller's bell asks for a top-up), and one that can again ends it.
 */
export async function lockAppUsageRoom(tx: Tx, target: AppTarget, reserved: number, now: Date = new Date()): Promise<number | null> {
  const [install] = await tx.select().from(storeAppInstalls).where(liveInstall(target)).for("update");
  if (!install || install.pricingModel !== "usage") return null;
  const price = installPricePiastres(install, install.pricePiastres === null ? await legacyRate() : null);
  if (price === null) return 0;
  const wallet = await getStoreWalletSummary(tx, target.sellerId);
  const piastres = (amount: string | null | undefined) => Math.round(Number(amount ?? 0) * 100);
  const spendable =
    wallet?.status === "active" && wallet.currency === "EGP"
      ? piastres(wallet.balance) + piastres(wallet.negativeLimit ?? DEFAULT_NEGATIVE_LIMIT)
      : 0;
  const units = Math.max(0, Math.floor(spendable / price));
  if (units === 0) {
    if (!install.graceUntil) await startGrace(tx, install, now);
  } else if (install.graceUntil) {
    await tx.update(storeAppInstalls).set({ graceUntil: null, updatedAt: now.toISOString() }).where(eq(storeAppInstalls.id, install.id));
  }
  return Math.max(0, units - reserved);
}

export type AppRenewalOutcome = "renewed" | "grace" | "ended" | "skipped";

/** One install's turn in the daily job. Locks the row, so a second run finds nothing to do. */
export async function renewOneApp(
  installId: string,
  now: Date = new Date(),
  resolveApp: AppResolver = catalogApp,
): Promise<AppRenewalOutcome> {
  return db.transaction(async (tx): Promise<AppRenewalOutcome> => {
    const [install] = await tx.select().from(storeAppInstalls).where(eq(storeAppInstalls.id, installId)).for("update");
    if (!install || install.uninstalledAt) return "skipped";
    const stamp = now.toISOString();
    const graceOver = Boolean(install.graceUntil && new Date(install.graceUntil) <= now);

    const end = async (reason: "seller" | "payment_failed" | "retired", key: string) => {
      await endInstall(tx, install.id, reason, stamp);
      await notify(tx, install, "app_ended", key);
      return "ended" as const;
    };

    if (install.pricingModel !== "monthly") {
      if (!graceOver) return "skipped";
      // Per-order grace: nothing here retries a charge, so see whether the wallet can pay the next one.
      const wallet = await getStoreWalletSummary(tx, install.sellerId);
      const walletPiastres = wallet ? Math.round(Number(wallet.balance) * 100) : 0;
      const orderPrice = installPricePiastres(install, install.pricePiastres === null ? await legacyRate() : null);
      if (orderPrice === null) return "skipped";
      if (wallet?.status === "active" && walletPiastres >= orderPrice) {
        await tx.update(storeAppInstalls).set({ graceUntil: null, updatedAt: stamp }).where(eq(storeAppInstalls.id, install.id));
        return "renewed";
      }
      return end("payment_failed", stamp);
    }

    const periodEnd = new Date(install.currentPeriodEnd!);
    if (periodEnd > now) return "skipped";
    if (install.cancelAtPeriodEnd) return end("seller", install.currentPeriodEnd!);
    const app = resolveApp(install.appKey);
    if (!app) return end("retired", install.currentPeriodEnd!);

    const target = { sellerId: install.sellerId, storeId: install.storeId, appKey: install.appKey };
    // Free with Pro (F-110): Pro at the renewal date means a free month; after Pro, it is charged like any Free seller.
    const free = Boolean(app.freeWithPro) && (await sellerOnPro(tx, install.sellerId, now));
    const monthlyPrice = free ? 0 : installPricePiastres(install, install.pricePiastres === null ? await legacyRate() : null);
    // No EGP price and no conversion rate: leave the install alone for a later run.
    if (monthlyPrice === null) return "skipped";
    try {
      if (!free) await charge(tx, target, monthlyPrice, { model: "monthly", periodStart: periodEnd });
    } catch (error) {
      if (error instanceof DuplicateStoreWalletEntryError) {
        // Already charged for this period: only the dates were left behind.
      } else if (error instanceof StoreWalletLimitError || error instanceof StoreWalletNotActiveError) {
        if (graceOver) return end("payment_failed", install.currentPeriodEnd!);
        if (!install.graceUntil) await startGrace(tx, install, now);
        return "grace";
      } else {
        throw error;
      }
    }

    await tx
      .update(storeAppInstalls)
      .set({
        currentPeriodStart: periodEnd.toISOString(),
        currentPeriodEnd: addOneMonth(periodEnd).toISOString(),
        graceUntil: null,
        updatedAt: stamp,
      })
      .where(eq(storeAppInstalls.id, install.id));
    // The bell says the wallet paid, so a free month sends none.
    if (!free) await notify(tx, install, "app_renewed", install.currentPeriodEnd!);
    return "renewed";
  });
}

/** The daily job (plan-renewals cron). Does nothing while billing is off. One failure never stops the others. */
export async function renewDueApps(now: Date = new Date()): Promise<Record<AppRenewalOutcome | "failed", number>> {
  const counts = { renewed: 0, grace: 0, ended: 0, skipped: 0, failed: 0 };
  if (!(await getBillingState()).billingLive) return counts;
  const stamp = now.toISOString();
  const due = await db
    .select({ id: storeAppInstalls.id })
    .from(storeAppInstalls)
    .where(
      and(
        isNull(storeAppInstalls.uninstalledAt),
        or(
          and(eq(storeAppInstalls.pricingModel, "monthly"), lte(storeAppInstalls.currentPeriodEnd, stamp)),
          lte(storeAppInstalls.graceUntil, stamp),
        ),
      ),
    );
  for (const { id } of due) {
    try {
      counts[await renewOneApp(id, now)] += 1;
    } catch (error) {
      counts.failed += 1;
      console.error("[apps] renewal failed", id, error instanceof Error ? error.message : error);
    }
  }
  return counts;
}

export type StoreAppInstallSummary = {
  appKey: string;
  pricingModel: AppPricingModel;
  usageUnit: AppUsageUnit | null;
  /** Deprecated, history: the USD price of an install from before the EGP conversion (removed in task C). */
  priceUsdCents: number;
  /** The EGP price in piastres; null on an install the conversion did not fill. */
  pricePiastres: number | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  graceUntil: string | null;
};

/** A store's live installs, for the Apps page. */
export async function listStoreAppInstalls(sellerId: string, storeId: string): Promise<StoreAppInstallSummary[]> {
  const rows = await db
    .select({
      appKey: storeAppInstalls.appKey,
      pricingModel: storeAppInstalls.pricingModel,
      usageUnit: storeAppInstalls.usageUnit,
      priceUsdCents: storeAppInstalls.priceUsdCents,
      pricePiastres: storeAppInstalls.pricePiastres,
      currentPeriodEnd: storeAppInstalls.currentPeriodEnd,
      cancelAtPeriodEnd: storeAppInstalls.cancelAtPeriodEnd,
      graceUntil: storeAppInstalls.graceUntil,
    })
    .from(storeAppInstalls)
    .where(and(eq(storeAppInstalls.sellerId, sellerId), eq(storeAppInstalls.storeId, storeId), isNull(storeAppInstalls.uninstalledAt)));
  return rows as StoreAppInstallSummary[];
}

/**
 * Whether a store has an app active now: a live install row (the engine's
 * definition, so an app in grace still counts, and one the renewal job ended
 * does not). Filters on seller and store (rule 5); callers pass the store
 * resolved on the server, never a client id.
 */
export async function isStoreAppActive(sellerId: string, storeId: string, appKey: string): Promise<boolean> {
  const [row] = await db
    .select({ id: storeAppInstalls.id })
    .from(storeAppInstalls)
    .where(liveInstall({ sellerId, storeId, appKey }))
    .limit(1);
  return Boolean(row);
}
