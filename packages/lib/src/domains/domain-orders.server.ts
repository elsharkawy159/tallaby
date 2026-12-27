/**
 * Buy a domain (ROADMAP.md F-133d/e, docs/plans/buy-domain-namecom.md §4):
 * quote, charge the store wallet, register at name.com, refund only on a
 * definite refusal, then connect the domain to the store and write its DNS.
 *
 * Server-only. Callers (dashboard actions, the cron) check the session seller
 * owns `storeId` first (CLAUDE.md rule 5); every query here also filters by
 * seller. Money is integer piastres and goes through postStoreWalletEntry with
 * a claim on the order id (rule 7). The order id is the name.com idempotency
 * key, so a double click, a retry or the cron can never buy twice.
 */
import {
  adminNotifications,
  and,
  db,
  desc,
  domainOrders,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  or,
  registeredDomains,
  sellerCustomDomains,
  sellerNotifications,
  sql,
} from "@workspace/db";
import {
  postStoreWalletEntry,
  postStoreWalletEntryOnce,
  STORE_WALLET_REFERENCE_TYPES,
  StoreWalletCurrencyError,
  StoreWalletLimitError,
  StoreWalletNotActiveError,
} from "@workspace/db/wallet";

import { minorToAmount } from "../billing/billing.lib";
import { customDomainProvider } from "../storefront/custom-domain-provider";
import type { DomainVerificationRecord } from "../storefront/custom-domain-provider.lib";
import { attachCustomDomain, refreshCustomDomain, type CustomDomainRow } from "../storefront/custom-domains.server";
import { isSwitchOn } from "../stores/platform-switches.server";
import { desiredDnsRecords, planDnsChanges } from "./domain-dns.lib";
import { domainContactSchema, type DomainContact } from "./domain-orders.dto";
import {
  failureReason,
  IDEMPOTENCY_WINDOW_MS,
  isOrderShown,
  MAX_REGISTRATIONS_PER_30_DAYS,
  nextAttemptDelayMs,
  reconcileDecision,
  REGISTERING_LEASE_MS,
  REGISTRAR_CREDIT_BUFFER_CENTS,
  STUCK_ALERT_MS,
  type DomainOrderStatus,
} from "./domain-orders.lib";
import {
  DOMAIN_TLDS,
  DOMAIN_YEARS,
  domainKeyword,
  domainNameProblem,
  domainPricePiastres,
  NAMECOM_REGISTRATION_AGREEMENT_URL,
  normalizeDomainName,
  usdToCents,
} from "./domain-pricing.lib";
import { NamecomError, namecomClient, type NamecomClient, type NamecomDomain, type NamecomSearchResult } from "./namecom.server";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type OrderRow = typeof domainOrders.$inferSelect;

/** What the caller does when a store's custom domain changed (cache invalidation lives in the app). */
export type DomainDeps = {
  client?: NamecomClient;
  now?: () => Date;
  onDomainChanged?: (input: { storeId: string; domain: string }) => Promise<void>;
};

const UNDEFINED_TABLE = "42P01";

function pgCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.cause?.code ?? e?.code;
}

function clientOf(deps: DomainDeps): NamecomClient {
  return deps.client ?? namecomClient();
}

function nowOf(deps: DomainDeps): Date {
  return deps.now ? deps.now() : new Date();
}

function iso(date: Date): string {
  return date.toISOString();
}

// ---------------------------------------------------------------- availability

/** Whether buying is open: the switch, the env and the tables (0222). */
export async function domainBuyingAvailable(): Promise<boolean> {
  if (!(await isSwitchOn("domain_purchase"))) return false;
  if (!process.env.NAMECOM_API_BASE || !process.env.NAMECOM_USERNAME || !process.env.NAMECOM_API_TOKEN) return false;
  try {
    await db.select({ id: domainOrders.id }).from(domainOrders).limit(1);
    return true;
  } catch (error) {
    if (pgCode(error) === UNDEFINED_TABLE) return false;
    throw error;
  }
}

// ---------------------------------------------------------------- search

export type DomainOption = {
  domain: string;
  available: boolean;
  /** Seller price for year one and for each renewal, in piastres. */
  pricePiastres: number | null;
  renewalPiastres: number | null;
};

const searchCache = new Map<string, { at: number; options: DomainOption[] }>();
const searchHits = new Map<string, number[]>();
const SEARCH_CACHE_MS = 5 * 60_000;

/** Per seller: 3 searches in 10 s and 30 an hour (the name.com limit is shared by everyone). */
function allowSearch(sellerId: string, now: number): boolean {
  const hits = (searchHits.get(sellerId) ?? []).filter((t) => now - t < 3_600_000);
  if (hits.length >= 30 || hits.filter((t) => now - t < 10_000).length >= 3) {
    searchHits.set(sellerId, hits);
    return false;
  }
  hits.push(now);
  searchHits.set(sellerId, hits);
  return true;
}

function toOption(result: NamecomSearchResult): DomainOption {
  const sellable =
    result.purchasable && !result.premium && typeof result.purchasePrice === "number" && domainNameProblem(result.domainName) === null;
  return {
    domain: result.domainName.toLowerCase(),
    available: sellable,
    pricePiastres: sellable ? domainPricePiastres(usdToCents(result.purchasePrice!)) : null,
    renewalPiastres:
      sellable && typeof result.renewalPrice === "number" ? domainPricePiastres(usdToCents(result.renewalPrice)) : null,
  };
}

export type SearchDomainsResult =
  | { ok: true; options: DomainOption[] }
  | { ok: false; error: "disabled" | "invalid" | "rate_limited" | "unreachable" };

/**
 * The exact name (when the query is one) plus suggestions on our endings,
 * each with its year-one and renewal price. Cached 5 minutes per query.
 */
export async function searchDomains(sellerId: string, query: string, deps: DomainDeps = {}): Promise<SearchDomainsResult> {
  if (!(await domainBuyingAvailable())) return { ok: false, error: "disabled" };
  const normalized = normalizeDomainName(query);
  const keyword = domainKeyword(normalized);
  if (!keyword) return { ok: false, error: "invalid" };
  const exact = domainNameProblem(normalized) === null ? normalized : null;
  const cacheKey = `${exact ?? ""}|${keyword}`;
  const now = nowOf(deps).getTime();
  const cached = searchCache.get(cacheKey);
  if (cached && now - cached.at < SEARCH_CACHE_MS) return { ok: true, options: cached.options };
  if (!allowSearch(sellerId, now)) return { ok: false, error: "rate_limited" };

  try {
    const client = clientOf(deps);
    const [exactResults, suggestions] = await Promise.all([
      exact ? client.checkAvailability([exact]) : Promise.resolve([]),
      client.search(keyword, DOMAIN_TLDS),
    ]);
    const seen = new Set<string>();
    const options: DomainOption[] = [];
    for (const result of [...exactResults, ...suggestions]) {
      const option = toOption(result);
      if (seen.has(option.domain) || domainNameProblem(option.domain) !== null) continue;
      seen.add(option.domain);
      options.push(option);
    }
    // Available first, the exact name on top, then cheapest.
    options.sort((a, b) => {
      if (a.domain === exact) return -1;
      if (b.domain === exact) return 1;
      if (a.available !== b.available) return a.available ? -1 : 1;
      return (a.pricePiastres ?? 0) - (b.pricePiastres ?? 0);
    });
    const top = options.slice(0, 12);
    searchCache.set(cacheKey, { at: now, options: top });
    if (searchCache.size > 500) searchCache.delete(searchCache.keys().next().value!);
    return { ok: true, options: top };
  } catch (error) {
    console.error("Domain search failed:", error instanceof NamecomError ? `${error.code} ${error.status}` : error);
    return { ok: false, error: "unreachable" };
  }
}

// ---------------------------------------------------------------- start a purchase

export type StartDomainPurchaseError =
  | "disabled"
  | "invalid_domain"
  | "invalid_contact"
  | "agreement"
  | "has_domain"
  | "busy"
  | "limit"
  | "unavailable"
  | "price_changed"
  | "insufficient_balance"
  | "paused"
  | "failed";

export type StartDomainPurchaseResult = { ok: true; orderId: string } | { ok: false; error: StartDomainPurchaseError };

export type StartDomainPurchaseInput = {
  /** From the session (never the client). */
  sellerId: string;
  /** Ownership already checked by the caller. */
  storeId: string;
  domain: string;
  contact: unknown;
  acceptedAgreement: boolean;
  /** The price the seller saw; a different fresh quote is refused so they can look again. */
  expectedPricePiastres: number;
};

/** The admin/tech/billing contact on every domain: Tallaby, from NAMECOM_ADMIN_CONTACT (JSON). */
export function tallabyDomainContact(env: Record<string, string | undefined> = process.env): DomainContact | null {
  const raw = env.NAMECOM_ADMIN_CONTACT;
  if (!raw) return null;
  try {
    const parsed = domainContactSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** True when the seller already has a custom domain or a registered one. */
async function sellerHasDomain(sellerId: string): Promise<boolean> {
  const [custom] = await db
    .select({ id: sellerCustomDomains.id })
    .from(sellerCustomDomains)
    .where(eq(sellerCustomDomains.sellerId, sellerId))
    .limit(1);
  if (custom) return true;
  const [owned] = await db
    .select({ id: registeredDomains.id })
    .from(registeredDomains)
    .where(and(eq(registeredDomains.sellerId, sellerId), eq(registeredDomains.status, "active")))
    .limit(1);
  return Boolean(owned);
}

async function notifyAdmin(type: string, dedupeKey: string, data: Record<string, unknown>, sellerId?: string | null) {
  await db
    .insert(adminNotifications)
    .values({ type, data, dedupeKey, sellerId: sellerId ?? null })
    .onConflictDoNothing();
}

async function notifySeller(
  q: Tx | typeof db,
  sellerId: string | null,
  storeId: string | null,
  type: string,
  key: string,
  data: Record<string, unknown>,
) {
  if (!sellerId) return;
  await q
    .insert(sellerNotifications)
    .values({ sellerId, storeId, type, data: { ...data, storeId }, dedupeKey: `${type}:${key}` })
    .onConflictDoNothing();
}

class InsufficientBalance extends Error {}

export async function startDomainPurchase(input: StartDomainPurchaseInput, deps: DomainDeps = {}): Promise<StartDomainPurchaseResult> {
  if (!(await domainBuyingAvailable())) return { ok: false, error: "disabled" };

  const domain = normalizeDomainName(input.domain);
  if (domainNameProblem(domain) !== null) return { ok: false, error: "invalid_domain" };
  const contact = domainContactSchema.safeParse(input.contact);
  if (!contact.success) return { ok: false, error: "invalid_contact" };
  if (input.acceptedAgreement !== true) return { ok: false, error: "agreement" };
  if (!Number.isInteger(input.expectedPricePiastres) || input.expectedPricePiastres <= 0) return { ok: false, error: "price_changed" };
  if (!tallabyDomainContact()) {
    console.error("NAMECOM_ADMIN_CONTACT is missing or invalid");
    return { ok: false, error: "paused" };
  }

  if (await sellerHasDomain(input.sellerId)) return { ok: false, error: "has_domain" };
  const since = new Date(nowOf(deps).getTime() - 30 * 86_400_000);
  const [{ count } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(domainOrders)
    .where(
      and(
        eq(domainOrders.sellerId, input.sellerId),
        eq(domainOrders.kind, "register"),
        gte(domainOrders.createdAt, iso(since)),
        sql`${domainOrders.status} NOT IN ('failed', 'refunded')`,
      ),
    );
  if (count >= MAX_REGISTRATIONS_PER_30_DAYS) return { ok: false, error: "limit" };

  // A fresh quote: the price name.com will hold us to.
  let costCents: number;
  let pricePiastres: number;
  let client: NamecomClient;
  try {
    client = clientOf(deps);
    const [result] = await client.checkAvailability([domain]);
    if (!result || !result.purchasable || result.premium || typeof result.purchasePrice !== "number") {
      return { ok: false, error: "unavailable" };
    }
    costCents = usdToCents(result.purchasePrice);
    pricePiastres = domainPricePiastres(costCents);
    if (pricePiastres !== input.expectedPricePiastres) return { ok: false, error: "price_changed" };

    // Never charge a seller for an order our credit can't place.
    const balanceCents = usdToCents(await client.balance());
    if (balanceCents < costCents + REGISTRAR_CREDIT_BUFFER_CENTS) {
      const hour = iso(nowOf(deps)).slice(0, 13);
      await notifyAdmin("registrar_credit_low", `registrar_credit_low:${hour}`, { balanceCents });
      return { ok: false, error: "paused" };
    }
  } catch (error) {
    console.error("Domain quote failed:", error instanceof NamecomError ? `${error.code} ${error.status}` : error);
    return { ok: false, error: "paused" };
  }

  let orderId: string;
  try {
    orderId = await db.transaction(async (tx) => {
      // The full price must be in the wallet: the money leaves for name.com at once (plan §3.5).
      const [wallet] = await tx.execute<{ balance: string }>(
        sql`SELECT balance::text AS balance FROM seller_wallet WHERE seller_id = ${input.sellerId} FOR UPDATE`,
      );
      const balancePiastres = wallet ? Math.round(Number(wallet.balance) * 100) : 0;
      if (balancePiastres < pricePiastres) throw new InsufficientBalance();

      const [order] = await tx
        .insert(domainOrders)
        .values({
          sellerId: input.sellerId,
          storeId: input.storeId,
          kind: "register",
          domain,
          years: DOMAIN_YEARS,
          pricePiastres,
          costCents,
          status: "charged",
          contact: contact.data,
          agreementAcceptedAt: iso(nowOf(deps)),
          agreementUrl: NAMECOM_REGISTRATION_AGREEMENT_URL,
          nextAttemptAt: iso(nowOf(deps)),
        })
        .returning({ id: domainOrders.id });
      await postStoreWalletEntry(tx, {
        sellerId: input.sellerId,
        storeId: input.storeId,
        type: "service_charge",
        amount: `-${minorToAmount(pricePiastres)}`,
        currency: "EGP",
        referenceType: STORE_WALLET_REFERENCE_TYPES.domain,
        referenceId: order!.id,
        description: `Domain ${domain} (1 year)`,
        metadata: { domain, costCents },
        enforceNegativeLimit: true,
      });
      return order!.id;
    });
  } catch (error) {
    if (error instanceof InsufficientBalance || error instanceof StoreWalletLimitError || error instanceof StoreWalletNotActiveError) {
      return { ok: false, error: "insufficient_balance" };
    }
    if (pgCode(error) === "23505") return { ok: false, error: "busy" };
    if (error instanceof StoreWalletCurrencyError) {
      console.error("Domain purchase: wallet currency", error.message);
      return { ok: false, error: "failed" };
    }
    throw error;
  }

  // Register now; the cron finishes anything this request doesn't.
  try {
    await advanceDomainOrder(orderId, { ...deps, client });
  } catch (error) {
    console.error("Domain order advance failed (the cron will retry):", error);
  }
  return { ok: true, orderId };
}

// ---------------------------------------------------------------- the state machine

/** Moves one order one or more steps. Safe to call from several places at once. */
export async function advanceDomainOrder(orderId: string, deps: DomainDeps = {}): Promise<DomainOrderStatus | null> {
  const [order] = await db.select().from(domainOrders).where(eq(domainOrders.id, orderId)).limit(1);
  if (!order || order.kind !== "register") return (order?.status as DomainOrderStatus) ?? null;

  let current: OrderRow | null = order;
  if (current.status === "charged") current = await registerOrder(current, deps);
  else if (current.status === "unknown" || current.status === "registering") current = await reconcileOrder(current, deps);
  if (current && ["registered", "connecting", "connect_failed"].includes(current.status)) {
    current = await connectOrder(current, deps);
  }
  return (current?.status as DomainOrderStatus) ?? null;
}

/** Claims an order for one step: only one worker wins. */
async function claim(order: OrderRow, from: readonly string[], to: DomainOrderStatus, leaseMs: number, deps: DomainDeps): Promise<OrderRow | null> {
  const now = nowOf(deps);
  const [row] = await db
    .update(domainOrders)
    .set({
      status: to,
      attempts: sql`${domainOrders.attempts} + 1`,
      nextAttemptAt: iso(new Date(now.getTime() + leaseMs)),
      updatedAt: iso(now),
    })
    .where(
      and(
        eq(domainOrders.id, order.id),
        inArray(domainOrders.status, [...from]),
        or(isNull(domainOrders.nextAttemptAt), lte(domainOrders.nextAttemptAt, iso(now))),
      ),
    )
    .returning();
  return row ?? null;
}

function createInput(order: OrderRow) {
  const registrant = order.contact as DomainContact;
  const tallaby = tallabyDomainContact();
  if (!tallaby) throw new NamecomError("config", null, "NAMECOM_ADMIN_CONTACT is missing or invalid", true);
  return {
    domainName: order.domain,
    contacts: { registrant, admin: tallaby, tech: tallaby, billing: tallaby },
    privacyEnabled: true,
    // We renew from the wallet ourselves (plan §4.4).
    autorenewEnabled: false,
    locked: true,
    years: order.years,
    purchasePrice: order.costCents / 100,
  };
}

async function registerOrder(order: OrderRow, deps: DomainDeps): Promise<OrderRow | null> {
  const claimed = await claim(order, ["charged"], "registering", REGISTERING_LEASE_MS, deps);
  if (!claimed) return reload(order.id);
  return sendCreate(claimed, deps);
}

/** Sends (or replays, same key) the registration and records the answer. */
async function sendCreate(order: OrderRow, deps: DomainDeps): Promise<OrderRow | null> {
  try {
    const response = await clientOf(deps).createDomain(createInput(order), order.id);
    return markRegistered(order, response.domain, String(response.order), usdToCents(response.totalPaid), deps);
  } catch (error) {
    if (error instanceof NamecomError && error.definite && error.code !== "config") {
      return failAndRefund(order, error.code, error.message, deps);
    }
    return markUnknown(order, error, deps);
  }
}

async function markUnknown(order: OrderRow, error: unknown, deps: DomainDeps): Promise<OrderRow | null> {
  const now = nowOf(deps);
  const code = error instanceof NamecomError ? error.code : "unknown";
  const message = error instanceof Error ? error.message.slice(0, 500) : "unknown";
  const [row] = await db
    .update(domainOrders)
    .set({
      status: "unknown",
      errorCode: code,
      errorMessage: message,
      nextAttemptAt: iso(new Date(now.getTime() + nextAttemptDelayMs(order.attempts))),
      updatedAt: iso(now),
    })
    .where(and(eq(domainOrders.id, order.id), inArray(domainOrders.status, ["registering", "unknown"])))
    .returning();
  if (now.getTime() - new Date(order.createdAt).getTime() > STUCK_ALERT_MS) {
    await notifyAdmin("domain_order_stuck", `domain_order_stuck:${order.id}`, { orderId: order.id, domain: order.domain, status: "unknown" }, order.sellerId);
  }
  return row ?? reload(order.id);
}

async function reconcileOrder(order: OrderRow, deps: DomainDeps): Promise<OrderRow | null> {
  const claimed = await claim(order, ["unknown", "registering"], "unknown", REGISTERING_LEASE_MS, deps);
  if (!claimed) return reload(order.id);
  const client = clientOf(deps);
  const now = nowOf(deps);
  const createdAt = new Date(order.createdAt);

  if (now.getTime() - createdAt.getTime() < IDEMPOTENCY_WINDOW_MS) return sendCreate(claimed, deps);

  // Past the replay window: ask name.com what happened.
  let domainOnAccount: boolean | null = null;
  let found: NamecomDomain | null = null;
  try {
    found = await client.getDomain(order.domain);
    domainOnAccount = true;
  } catch (error) {
    if (error instanceof NamecomError && error.code === "not_found") domainOnAccount = false;
  }
  let successfulOrder: boolean | null = null;
  let registrarOrderId: string | null = null;
  let totalPaidCents: number | null = null;
  try {
    const orders = await client.listOrders({ domainName: order.domain, orderStatus: "success" });
    const registration = orders.find((o) => (o.orderItems ?? []).some((item) => /regist/i.test(item.type) && item.status === "success"));
    successfulOrder = Boolean(registration);
    if (registration) {
      registrarOrderId = String(registration.id);
      totalPaidCents = typeof registration.finalAmount === "number" ? usdToCents(registration.finalAmount) : null;
    }
  } catch {
    successfulOrder = null;
  }

  const decision = reconcileDecision({ createdAt, now, domainOnAccount, successfulOrder });
  if (decision === "registered") {
    const domainInfo = found ?? (await client.getDomain(order.domain).catch(() => null));
    if (domainInfo) return markRegistered(claimed, domainInfo, registrarOrderId, totalPaidCents, deps);
    return markUnknown(claimed, new Error("registered order without domain details"), deps);
  }
  if (decision === "refund") return failAndRefund(claimed, "not_registered", "name.com has no domain and no order", deps);
  return markUnknown(claimed, new Error("name.com unreachable while reconciling"), deps);
}

async function markRegistered(
  order: OrderRow,
  info: NamecomDomain,
  registrarOrderId: string | null,
  totalPaidCents: number | null,
  deps: DomainDeps,
): Promise<OrderRow | null> {
  const now = nowOf(deps);
  return db.transaction(async (tx) => {
    const values = {
      sellerId: order.sellerId,
      storeId: order.storeId,
      domain: order.domain,
      registrarOrderId,
      registeredAt: info.createDate ?? iso(now),
      expiresAt: info.expireDate,
      autoRenew: true,
      renewalCostCents: typeof info.renewalPrice === "number" ? usdToCents(info.renewalPrice) : null,
      renewalPricePiastres: typeof info.renewalPrice === "number" ? domainPricePiastres(usdToCents(info.renewalPrice)) : null,
      locked: info.locked ?? true,
      privacy: info.privacyEnabled ?? true,
      contact: (order.contact ?? {}) as Record<string, unknown>,
    };
    let [domainRow] = await tx.insert(registeredDomains).values(values).onConflictDoNothing().returning({ id: registeredDomains.id, sellerId: registeredDomains.sellerId });
    if (!domainRow) {
      [domainRow] = await tx
        .select({ id: registeredDomains.id, sellerId: registeredDomains.sellerId })
        .from(registeredDomains)
        .where(eq(registeredDomains.domain, order.domain))
        .limit(1);
    }
    if (!domainRow || domainRow.sellerId !== order.sellerId) {
      // Never hand a domain to the wrong seller: leave it for Admin.
      await tx
        .update(domainOrders)
        .set({ status: "unknown", errorCode: "owner_mismatch", nextAttemptAt: null, updatedAt: iso(now) })
        .where(eq(domainOrders.id, order.id));
      await tx
        .insert(adminNotifications)
        .values({ type: "domain_order_stuck", data: { orderId: order.id, domain: order.domain, status: "owner_mismatch" }, dedupeKey: `domain_order_stuck:${order.id}` })
        .onConflictDoNothing();
      return null;
    }
    const [row] = await tx
      .update(domainOrders)
      .set({
        status: "registered",
        registeredDomainId: domainRow.id,
        registrarOrderId,
        totalPaidCents,
        errorCode: null,
        errorMessage: null,
        nextAttemptAt: iso(now),
        updatedAt: iso(now),
      })
      .where(and(eq(domainOrders.id, order.id), inArray(domainOrders.status, ["registering", "unknown", "charged"])))
      .returning();
    if (row) {
      await notifySeller(tx, order.sellerId, order.storeId, "domain_verify_email", order.id, { orderId: order.id, domain: order.domain });
    }
    return row ?? null;
  });
}

async function failAndRefund(order: OrderRow, code: string, message: string, deps: DomainDeps): Promise<OrderRow | null> {
  const now = nowOf(deps);
  return db.transaction(async (tx) => {
    const [failed] = await tx
      .update(domainOrders)
      .set({ status: "failed", errorCode: code, errorMessage: message.slice(0, 500), nextAttemptAt: null, updatedAt: iso(now) })
      .where(and(eq(domainOrders.id, order.id), inArray(domainOrders.status, ["charged", "registering", "unknown"])))
      .returning();
    if (!failed) return null;
    if (order.sellerId) {
      await postStoreWalletEntryOnce(tx, {
        sellerId: order.sellerId,
        storeId: order.storeId,
        type: "adjustment",
        amount: minorToAmount(order.pricePiastres),
        currency: "EGP",
        referenceType: STORE_WALLET_REFERENCE_TYPES.domainRefund,
        referenceId: order.id,
        description: `Refund: domain ${order.domain} was not registered`,
        metadata: { domain: order.domain, reason: code },
      });
    }
    const [refunded] = await tx
      .update(domainOrders)
      .set({ status: "refunded", updatedAt: iso(now) })
      .where(eq(domainOrders.id, order.id))
      .returning();
    await notifySeller(tx, order.sellerId, order.storeId, "domain_failed_refunded", order.id, {
      orderId: order.id,
      domain: order.domain,
      amount: minorToAmount(order.pricePiastres),
      currency: "EGP",
      reason: failureReason(code),
    });
    return refunded ?? failed;
  });
}

async function reload(orderId: string): Promise<OrderRow | null> {
  const [row] = await db.select().from(domainOrders).where(eq(domainOrders.id, orderId)).limit(1);
  return row ?? null;
}

// ---------------------------------------------------------------- connect (F-133e)

/** How long a connecting domain is re-checked before Admin hears about it. */
const CONNECT_ALERT_MS = 24 * 3_600_000;

async function connectOrder(order: OrderRow, deps: DomainDeps): Promise<OrderRow | null> {
  const claimed = await claim(order, ["registered", "connecting", "connect_failed"], "connecting", REGISTERING_LEASE_MS, deps);
  if (!claimed) return reload(order.id);
  const now = nowOf(deps);
  if (!claimed.sellerId || !claimed.storeId) return setConnectState(claimed, "connect_failed", "no_store", deps);

  try {
    // 1. The store's custom domain row: ours already, or attach it now.
    const [existing] = await db
      .select()
      .from(sellerCustomDomains)
      .where(eq(sellerCustomDomains.sellerId, claimed.sellerId))
      .limit(1);
    let row: CustomDomainRow;
    if (existing) {
      if (existing.domain !== claimed.domain) return setConnectState(claimed, "connect_failed", "has_other_domain", deps);
      row = existing;
    } else {
      const attached = await attachCustomDomain({
        sellerId: claimed.sellerId,
        storeId: claimed.storeId,
        domain: claimed.domain,
        extraMeta: { source: "namecom" },
      });
      if (!attached.ok) return setConnectState(claimed, "connect_failed", `attach_${attached.error}`, deps);
      row = attached.row;
      // Fills in the provider's verification records.
      row = await refreshCustomDomain(row);
    }

    // 2. DNS on name.com: routing + verification records.
    const client = clientOf(deps);
    const provider = customDomainProvider(row.provider);
    const verification = Array.isArray(row.verification) ? (row.verification as DomainVerificationRecord[]) : [];
    const desired = desiredDnsRecords(claimed.domain, provider.routingRecords(claimed.domain), verification);
    const changes = planDnsChanges(desired, await client.listRecords(claimed.domain));
    for (const change of changes) {
      if (change.op === "delete") await client.deleteRecord(claimed.domain, change.id);
      else if (change.op === "update") await client.updateRecord(claimed.domain, change.id, change.record);
      else await client.createRecord(claimed.domain, change.record);
    }

    // 3. Live yet?
    const before = row.status;
    row = await refreshCustomDomain(row);
    if (row.status !== before && deps.onDomainChanged) await deps.onDomainChanged({ storeId: claimed.storeId, domain: claimed.domain });
    if (row.status === "active") {
      const done = await setConnectState(claimed, "connected", null, deps);
      await db
        .update(registeredDomains)
        .set({ storeId: claimed.storeId, updatedAt: iso(now) })
        .where(and(eq(registeredDomains.domain, claimed.domain), eq(registeredDomains.sellerId, claimed.sellerId)));
      await notifySeller(db, claimed.sellerId, claimed.storeId, "domain_live", claimed.id, { orderId: claimed.id, domain: claimed.domain });
      return done;
    }
    if (now.getTime() - new Date(claimed.createdAt).getTime() > CONNECT_ALERT_MS) {
      await notifyAdmin("domain_order_stuck", `domain_order_stuck:${claimed.id}:connect`, { orderId: claimed.id, domain: claimed.domain, status: "connecting" }, claimed.sellerId);
    }
    return setConnectState(claimed, "connecting", row.lastError, deps, 2 * 60_000);
  } catch (error) {
    console.error("Domain connect failed:", error instanceof NamecomError ? `${error.code} ${error.status}` : error);
    return setConnectState(claimed, "connect_failed", error instanceof NamecomError ? `namecom_${error.code}` : "error", deps);
  }
}

async function setConnectState(
  order: OrderRow,
  status: "connecting" | "connected" | "connect_failed",
  errorCode: string | null,
  deps: DomainDeps,
  delayMs?: number,
): Promise<OrderRow | null> {
  const now = nowOf(deps);
  if (status === "connect_failed" && now.getTime() - new Date(order.createdAt).getTime() > CONNECT_ALERT_MS) {
    await notifyAdmin(
      "domain_order_stuck",
      `domain_order_stuck:${order.id}:connect`,
      { orderId: order.id, domain: order.domain, status: errorCode ?? "connect_failed" },
      order.sellerId,
    );
  }
  const next = status === "connected" ? null : iso(new Date(now.getTime() + (delayMs ?? nextAttemptDelayMs(order.attempts))));
  const [row] = await db
    .update(domainOrders)
    .set({ status, errorCode, nextAttemptAt: next, updatedAt: iso(now) })
    .where(eq(domainOrders.id, order.id))
    .returning();
  return row ?? null;
}

// ---------------------------------------------------------------- reads

export type DomainOrderView = {
  id: string;
  domain: string;
  status: DomainOrderStatus;
  pricePiastres: number;
  reason: ReturnType<typeof failureReason> | null;
  createdAt: string;
};

function toView(row: OrderRow): DomainOrderView {
  return {
    id: row.id,
    domain: row.domain,
    status: row.status as DomainOrderStatus,
    pricePiastres: row.pricePiastres,
    reason: row.status === "refunded" || row.status === "failed" ? failureReason(row.errorCode) : null,
    createdAt: row.createdAt,
  };
}

/** One order of the session seller (the id from the client is only looked up with the seller). */
export async function getDomainOrder(sellerId: string, orderId: string): Promise<DomainOrderView | null> {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return null;
  const [row] = await db
    .select()
    .from(domainOrders)
    .where(and(eq(domainOrders.id, orderId), eq(domainOrders.sellerId, sellerId)))
    .limit(1);
  return row ? toView(row) : null;
}

export type DomainBuyingState = {
  available: boolean;
  /** The seller's latest registration: open, or finished in the last 15 days. */
  latestOrder: DomainOrderView | null;
  /** The registrant contact of the seller's last order, to prefill the form. */
  lastContact: DomainContact | null;
  /** Domains the seller owns through us, connected or not. */
  owned: { domain: string; expiresAt: string; autoRenew: boolean; renewalPiastres: number | null; connected: boolean }[];
};

export async function getDomainBuyingState(sellerId: string): Promise<DomainBuyingState> {
  const available = await domainBuyingAvailable();
  if (!available) return { available, latestOrder: null, lastContact: null, owned: [] };
  const [latest] = await db
    .select()
    .from(domainOrders)
    .where(and(eq(domainOrders.sellerId, sellerId), eq(domainOrders.kind, "register")))
    .orderBy(desc(domainOrders.createdAt))
    .limit(1);
  const owned = await db
    .select({
      domain: registeredDomains.domain,
      expiresAt: registeredDomains.expiresAt,
      autoRenew: registeredDomains.autoRenew,
      renewalPiastres: registeredDomains.renewalPricePiastres,
      customId: sellerCustomDomains.id,
    })
    .from(registeredDomains)
    .leftJoin(
      sellerCustomDomains,
      and(eq(sellerCustomDomains.domain, registeredDomains.domain), eq(sellerCustomDomains.sellerId, sellerId)),
    )
    .where(and(eq(registeredDomains.sellerId, sellerId), eq(registeredDomains.status, "active")));
  const lastContact = latest?.contact ? domainContactSchema.safeParse(latest.contact) : null;
  return {
    available,
    latestOrder: latest && isOrderShown(latest.status, latest.createdAt, new Date()) ? toView(latest) : null,
    lastContact: lastContact?.success ? lastContact.data : null,
    owned: owned.map((o) => ({
      domain: o.domain,
      expiresAt: o.expiresAt,
      autoRenew: o.autoRenew,
      renewalPiastres: o.renewalPiastres,
      connected: Boolean(o.customId),
    })),
  };
}

/** Orders the cron should look at now (oldest first), up to `limit`. */
export async function dueDomainOrders(limit = 20, deps: DomainDeps = {}): Promise<string[]> {
  const now = iso(nowOf(deps));
  const rows = await db
    .select({ id: domainOrders.id })
    .from(domainOrders)
    .where(
      and(
        eq(domainOrders.kind, "register"),
        inArray(domainOrders.status, ["charged", "registering", "unknown", "registered", "connecting", "connect_failed"]),
        or(isNull(domainOrders.nextAttemptAt), lte(domainOrders.nextAttemptAt, now)),
      ),
    )
    .orderBy(domainOrders.nextAttemptAt)
    .limit(limit);
  return rows.map((r) => r.id);
}
