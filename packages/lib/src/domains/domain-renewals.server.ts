/**
 * Domain renewals from the store wallet (ROADMAP.md F-133g, plan §4.4). name.com
 * auto-renew is off on every domain; this daily job renews instead:
 *
 *   30 days before expiry  refresh the renewal price, bell "renews soon"
 *   14 days before         auto-renew on: claim a renewal order for this period
 *                          (unique per domain and period), charge the wallet in
 *                          full, call name.com renew
 *   expiry passed          bell "expired" once; the store falls back to its
 *                          Tallaby address by itself (the custom domain check fails)
 *
 * name.com renew has no idempotency key, so a renewal is never sent twice for
 * one period: an unclear answer is settled by reading the domain's expiry date,
 * and a retry happens only while that date is still the old one, at most 3
 * times, 6 hours apart. Server-only.
 */
import { and, db, domainOrders, eq, gt, inArray, lte, registeredDomains, sellerNotifications, sql, adminNotifications } from "@workspace/db";
import {
  postStoreWalletEntry,
  postStoreWalletEntryOnce,
  STORE_WALLET_REFERENCE_TYPES,
  StoreWalletLimitError,
  StoreWalletNotActiveError,
} from "@workspace/db/wallet";

import { minorToAmount } from "../billing/billing.lib";
import { domainPricePiastres, usdToCents } from "./domain-pricing.lib";
import { NamecomError, namecomClient, type NamecomClient } from "./namecom.server";

const DAY = 86_400_000;
const DUE_NOTICE_DAYS = 30;
const RENEW_DAYS = 14;
const RETRY_GAP_MS = 6 * 3_600_000;
const MAX_RENEW_ATTEMPTS = 3;
const BATCH = 50;

type Deps = { client?: NamecomClient; now?: () => Date };
type DomainRow = typeof registeredDomains.$inferSelect;
type OrderRow = typeof domainOrders.$inferSelect;

export type RenewalSummary = { notified: number; renewed: number; failed: number; unclear: number; expired: number; skipped: number };

function iso(date: Date) {
  return date.toISOString();
}

async function bell(sellerId: string | null, storeId: string | null, type: string, key: string, data: Record<string, unknown>) {
  if (!sellerId) return;
  await db
    .insert(sellerNotifications)
    .values({ sellerId, storeId, type, data: { ...data, storeId }, dedupeKey: `${type}:${key}` })
    .onConflictDoNothing();
}

/** The expiry date being renewed, as a period key (YYYY-MM-DD). */
function periodOf(domain: DomainRow): string {
  return domain.expiresAt.slice(0, 10);
}

export async function runDomainRenewals(deps: Deps = {}): Promise<RenewalSummary> {
  const now = deps.now ? deps.now() : new Date();
  const summary: RenewalSummary = { notified: 0, renewed: 0, failed: 0, unclear: 0, expired: 0, skipped: 0 };
  let client: NamecomClient | null = null;
  const getClient = () => (client ??= deps.client ?? namecomClient());

  const due = await db
    .select()
    .from(registeredDomains)
    .where(and(eq(registeredDomains.status, "active"), lte(registeredDomains.expiresAt, iso(new Date(now.getTime() + DUE_NOTICE_DAYS * DAY)))))
    .orderBy(registeredDomains.expiresAt)
    .limit(BATCH);

  for (const domain of due) {
    try {
      const expiresAt = new Date(domain.expiresAt);
      const period = periodOf(domain);

      if (expiresAt.getTime() <= now.getTime()) {
        // Renewed meanwhile by an unclear order? Read the registry before calling it expired.
        const renewed = await settleOpenRenewal(domain, getClient(), now);
        if (renewed) {
          summary.renewed++;
          continue;
        }
        await bell(domain.sellerId, domain.storeId, "domain_expired", `${domain.domain}:${period}`, { domain: domain.domain });
        if (now.getTime() - expiresAt.getTime() > 25 * DAY) {
          await db.update(registeredDomains).set({ status: "expired", updatedAt: iso(now) }).where(eq(registeredDomains.id, domain.id));
        }
        summary.expired++;
        continue;
      }

      // 30 days out: refresh the price once per period and say when it renews.
      if (!domain.renewalCostCents || !(await hasBell(domain, "domain_renewal_due", period))) {
        const pricing = await getClient().getPricing(domain.domain, 1);
        if (pricing.renewalPrice !== null && !pricing.premium) {
          const cost = usdToCents(pricing.renewalPrice);
          await db
            .update(registeredDomains)
            .set({ renewalCostCents: cost, renewalPricePiastres: domainPricePiastres(cost), updatedAt: iso(now) })
            .where(eq(registeredDomains.id, domain.id));
          domain.renewalCostCents = cost;
          domain.renewalPricePiastres = domainPricePiastres(cost);
        }
        if (domain.autoRenew && domain.renewalPricePiastres) {
          await bell(domain.sellerId, domain.storeId, "domain_renewal_due", `${domain.domain}:${period}`, {
            domain: domain.domain,
            amount: minorToAmount(domain.renewalPricePiastres),
            currency: "EGP",
          });
          summary.notified++;
        }
      }

      if (!domain.autoRenew || expiresAt.getTime() - now.getTime() > RENEW_DAYS * DAY) {
        summary.skipped++;
        continue;
      }
      const outcome = await renewOne(domain, getClient(), now);
      summary[outcome]++;
    } catch (error) {
      console.error("Domain renewal failed for", domain.domain, error instanceof NamecomError ? `${error.code} ${error.status}` : error);
      summary.unclear++;
    }
  }
  return summary;
}

async function hasBell(domain: DomainRow, type: string, period: string): Promise<boolean> {
  if (!domain.sellerId) return true;
  const [row] = await db
    .select({ id: sellerNotifications.id })
    .from(sellerNotifications)
    .where(and(eq(sellerNotifications.sellerId, domain.sellerId), eq(sellerNotifications.dedupeKey, `${type}:${domain.domain}:${period}`)))
    .limit(1);
  return Boolean(row);
}

/** True when an open renewal order for this domain turned out to be done (expiry moved). */
async function settleOpenRenewal(domain: DomainRow, client: NamecomClient, now: Date): Promise<boolean> {
  const [open] = await db
    .select()
    .from(domainOrders)
    .where(and(eq(domainOrders.registeredDomainId, domain.id), eq(domainOrders.kind, "renew"), inArray(domainOrders.status, ["charged", "registering", "unknown"])))
    .limit(1);
  if (!open) return false;
  const info = await client.getDomain(domain.domain);
  if (new Date(info.expireDate).getTime() > new Date(domain.expiresAt).getTime()) {
    await markRenewed(domain, open, info.expireDate, null, now);
    return true;
  }
  return false;
}

async function markRenewed(domain: DomainRow, order: OrderRow, expireDate: string, totalPaidCents: number | null, now: Date) {
  await db.transaction(async (tx) => {
    await tx
      .update(domainOrders)
      // "registered" is the finished state of a renewal order.
      .set({ status: "registered", totalPaidCents, errorCode: null, nextAttemptAt: null, updatedAt: iso(now) })
      .where(eq(domainOrders.id, order.id));
    await tx.update(registeredDomains).set({ expiresAt: expireDate, updatedAt: iso(now) }).where(eq(registeredDomains.id, domain.id));
  });
  await bell(domain.sellerId, domain.storeId, "domain_renewed", `${domain.domain}:${periodOf(domain)}`, {
    domain: domain.domain,
    amount: minorToAmount(order.pricePiastres),
    currency: "EGP",
    expiresAt: expireDate,
  });
}

async function renewOne(domain: DomainRow, client: NamecomClient, now: Date): Promise<"renewed" | "failed" | "unclear" | "skipped"> {
  if (!domain.sellerId || !domain.renewalCostCents || !domain.renewalPricePiastres) return "skipped";
  const period = periodOf(domain);

  // The period's order: claim it once (unique index), charging the wallet in full.
  let [order] = await db
    .select()
    .from(domainOrders)
    .where(and(eq(domainOrders.registeredDomainId, domain.id), eq(domainOrders.periodKey, period), eq(domainOrders.kind, "renew")))
    .limit(1);

  if (!order) {
    try {
      order = await db.transaction(async (tx) => {
        const [wallet] = await tx.execute<{ balance: string }>(
          sql`SELECT balance::text AS balance FROM seller_wallet WHERE seller_id = ${domain.sellerId} FOR UPDATE`,
        );
        if (!wallet || Math.round(Number(wallet.balance) * 100) < domain.renewalPricePiastres!) throw new StoreWalletLimitError(domain.sellerId!);
        const [created] = await tx
          .insert(domainOrders)
          .values({
            sellerId: domain.sellerId,
            storeId: domain.storeId,
            registeredDomainId: domain.id,
            kind: "renew",
            domain: domain.domain,
            years: 1,
            pricePiastres: domain.renewalPricePiastres!,
            costCents: domain.renewalCostCents!,
            status: "charged",
            periodKey: period,
          })
          .returning();
        await postStoreWalletEntry(tx, {
          sellerId: domain.sellerId!,
          storeId: domain.storeId,
          type: "service_charge",
          amount: `-${minorToAmount(domain.renewalPricePiastres!)}`,
          currency: "EGP",
          referenceType: STORE_WALLET_REFERENCE_TYPES.domainRenewal,
          referenceId: created!.id,
          description: `Domain ${domain.domain} renewal (1 year)`,
          metadata: { domain: domain.domain, period },
          enforceNegativeLimit: true,
        });
        return created!;
      });
    } catch (error) {
      if (error instanceof StoreWalletLimitError || error instanceof StoreWalletNotActiveError) {
        // One reminder a day while the wallet is short.
        await bell(domain.sellerId, domain.storeId, "domain_renewal_failed", `${domain.domain}:${period}:${iso(now).slice(0, 10)}`, {
          domain: domain.domain,
          amount: minorToAmount(domain.renewalPricePiastres),
          currency: "EGP",
        });
        return "failed";
      }
      if ((error as { code?: string; cause?: { code?: string } })?.cause?.code === "23505") return "skipped";
      throw error;
    }
  }

  if (order.status === "registered" || order.status === "refunded") return "skipped";

  // Never renew twice: if an earlier try is unclear, read the expiry first.
  if (order.attempts > 0) {
    const info = await client.getDomain(domain.domain);
    if (new Date(info.expireDate).getTime() > new Date(domain.expiresAt).getTime()) {
      await markRenewed(domain, order, info.expireDate, null, now);
      return "renewed";
    }
    const last = new Date(order.updatedAt).getTime();
    if (order.attempts >= MAX_RENEW_ATTEMPTS || now.getTime() - last < RETRY_GAP_MS) {
      if (order.attempts >= MAX_RENEW_ATTEMPTS) {
        await db
          .insert(adminNotifications)
          .values({ type: "domain_order_stuck", data: { orderId: order.id, domain: domain.domain, status: "renewal" }, dedupeKey: `domain_order_stuck:${order.id}`, sellerId: domain.sellerId })
          .onConflictDoNothing();
      }
      return "unclear";
    }
  }

  // Claim the attempt: only one worker sends renew for this order.
  const [claimed] = await db
    .update(domainOrders)
    .set({ status: "registering", attempts: sql`${domainOrders.attempts} + 1`, updatedAt: iso(now) })
    // "registering" too: a worker that died mid-call; the expiry was read above and 6 h have passed.
    .where(and(eq(domainOrders.id, order.id), eq(domainOrders.attempts, order.attempts), inArray(domainOrders.status, ["charged", "unknown", "registering"])))
    .returning();
  if (!claimed) return "skipped";

  try {
    const response = await client.renewDomain(domain.domain, 1);
    await markRenewed(domain, claimed, response.domain.expireDate, usdToCents(response.totalPaid), now);
    return "renewed";
  } catch (error) {
    if (error instanceof NamecomError && error.definite) {
      await db.transaction(async (tx) => {
        const [failed] = await tx
          .update(domainOrders)
          .set({ status: "refunded", errorCode: error.code, errorMessage: error.message.slice(0, 500), updatedAt: iso(now) })
          .where(and(eq(domainOrders.id, claimed.id), eq(domainOrders.status, "registering")))
          .returning();
        if (!failed) return;
        await postStoreWalletEntryOnce(tx, {
          sellerId: domain.sellerId!,
          storeId: domain.storeId,
          type: "adjustment",
          amount: minorToAmount(claimed.pricePiastres),
          currency: "EGP",
          referenceType: STORE_WALLET_REFERENCE_TYPES.domainRenewalRefund,
          referenceId: claimed.id,
          description: `Refund: domain ${domain.domain} was not renewed`,
          metadata: { domain: domain.domain, reason: error.code },
        });
      });
      await db
        .insert(adminNotifications)
        .values({ type: "registrar_notice", data: { domain: domain.domain, eventName: `renew_refused:${error.code}` }, dedupeKey: `renew_refused:${claimed.id}` })
        .onConflictDoNothing();
      return "failed";
    }
    await db
      .update(domainOrders)
      .set({ status: "unknown", errorCode: error instanceof NamecomError ? error.code : "unknown", updatedAt: iso(now) })
      .where(eq(domainOrders.id, claimed.id));
    return "unclear";
  }
}

/** For the Admin page: domains expiring within `days`. */
export async function domainsExpiringWithin(days: number, now = new Date()) {
  return db
    .select({ domain: registeredDomains.domain, expiresAt: registeredDomains.expiresAt, autoRenew: registeredDomains.autoRenew })
    .from(registeredDomains)
    .where(and(eq(registeredDomains.status, "active"), gt(registeredDomains.expiresAt, iso(now)), lte(registeredDomains.expiresAt, iso(new Date(now.getTime() + days * DAY)))));
}
