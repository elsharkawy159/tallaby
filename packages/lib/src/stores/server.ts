/**
 * Server-only data access for stores, the tenant (PLAN.md §8.0, P1-04).
 *
 * Every function takes the session's sellerId (never a client value) and
 * scopes every query by it. Missing, deleted and foreign stores all come back
 * as `not_found`. Functions accept an optional Drizzle handle (`q`) so tests
 * and callers can run them inside a transaction.
 */
import { cleanStoreAddress } from "./store-address.lib";
import {
  and,
  asc,
  count,
  db,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  products,
  sellerSubdomainRedirects,
  sellers,
  storeDesignSystems,
  storePages,
  storeIntegrations,
  storeSettingsAudit,
  storeShippingZones,
  stores,
  sql,
  storeAppInstalls,
} from "@workspace/db";
import {
  maskPaymentDetails,
  parseStorePayments,
  validateDefaultMethodChange,
  validateMethodChange,
  storefrontCheckoutMethods,
  type MethodChange,
  type MethodChangeError,
  type StorePayments,
} from "../payments/store-methods";
import type { OrderGatewayMeta } from "../payments/store-gateways.lib";
import {
  depositPayable,
  validateCodDepositChange,
  type CodDepositChangeError,
  type CodDepositSetting,
} from "../orders/cod-deposit.lib";
import { priceRoundingSchema, type PriceRoundingRule } from "../products/price-rounding.lib";
import { isShopFiltersSetting, type ShopFiltersSetting } from "./shop-filters";
import { DEFAULT_CURRENCY, parseStoreCurrency } from "../utils/formatPrice";
import { emptyHomeContent } from "@workspace/store-sections/templates";
import { seedStarterSite } from "./starter-site.server";
import { rebaseStoreDraftsLocale } from "../store-sites/site-locale.server";
import { requestStorefrontUiLanguages } from "../i18n/storefront-ui-requests.server";
import { toShippingZone, type StoreShippingZone } from "./shipping-context.server";
import { canCreateStore } from "../plans";
import { effectivePlanId } from "../billing/billing.lib";
import { isSwitchOn } from "./platform-switches.server";
import { productShownInStore } from "./store-scope.server";
import { effectiveStoreNiche, industryOfCategory, nicheForIndustry } from "./store-niche.lib";
import { z } from "zod";
import type { SQL } from "drizzle-orm";
import {
  MAX_ZONES_PER_STORE,
  SHIPPING_TEMPLATES,
  templateZones,
  findZoneOverlap,
  parseStoreShipping,
  storeShippingSettingsSchema,
  zoneInputSchema,
  type StoreShippingSettings,
} from "../shipping/store-zones";
import { TALLABY_SERVICES_ENABLED } from "../fulfillment/constants";
import { parseShippingMode, resolveShippingMode, shippingModeSchema, type ShippingMode } from "../shipping/shipping-mode.lib";
import { normalizeSubdomain, validateSubdomain } from "../storefront";
import {
  createStoreInputSchema,
  languageChangeDecision,
  storeGeneralSettingsSchema,
  storeSocialLinksSchema,
  facebookDomainVerificationSchema,
  googleSiteVerificationSchema,
  DELETED_STORE_RESTORE_DAYS,
  parseStoreSeo,
  sameStoreName,
  storeSeoSchema,
  subdomainCandidates,
  type StoreSocialLink,
  type CreateStoreInput,
  type StoreGeneralSettings,
  type StoreSeo,
  type StoreSeoInput,
  type StoreSubdomainStatus,
} from "./stores.lib";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

export type StoreResult<T, E extends string> = { success: true; data: T } | { success: false; error: E };

export type StoreSummary = {
  id: string;
  name: string;
  subdomain: string;
  isPrimary: boolean;
  status: string;
  logoUrl: string | null;
  siteStatus: string;
  createdAt: string;
};

export type DeletedStore = { id: string; name: string; subdomain: string; logoUrl: string | null; deletedAt: string };

export type StoreRow = typeof stores.$inferSelect;

const SUMMARY_COLUMNS = {
  id: stores.id,
  name: stores.name,
  subdomain: stores.subdomain,
  isPrimary: stores.isPrimary,
  status: stores.status,
  logoUrl: stores.logoUrl,
  siteStatus: stores.siteStatus,
  createdAt: stores.createdAt,
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pgErrorCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.cause?.code ?? e?.code;
}

class StoreActionError<E extends string> extends Error {
  constructor(readonly code: E) {
    super(code);
  }
}

const ownStore = (sellerId: string, storeId: string) =>
  and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt));

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/** The seller's stores (archived included, deleted excluded): primary first, then oldest. */
export async function listStores(sellerId: string, q: Queryable = db): Promise<StoreSummary[]> {
  return q
    .select(SUMMARY_COLUMNS)
    .from(stores)
    .where(and(eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .orderBy(desc(stores.isPrimary), asc(stores.createdAt));
}

export async function getStore(sellerId: string, storeId: string, q: Queryable = db): Promise<StoreRow | null> {
  if (!UUID_RE.test(storeId)) return null;
  const [row] = await q.select().from(stores).where(ownStore(sellerId, storeId)).limit(1);
  return row ?? null;
}

export async function getPrimaryStore(sellerId: string, q: Queryable = db): Promise<StoreSummary | null> {
  const [row] = await q
    .select(SUMMARY_COLUMNS)
    .from(stores)
    .where(and(eq(stores.sellerId, sellerId), eq(stores.isPrimary, true), isNull(stores.deletedAt)))
    .limit(1);
  return row ?? null;
}

/**
 * Public storefront lookup by host subdomain. Only active, non-deleted stores
 * of approved sellers resolve (today's rule for storefronts).
 */
export async function getStoreBySubdomain(subdomain: string, q: Queryable = db) {
  const [row] = await q
    .select({
      id: stores.id,
      sellerId: stores.sellerId,
      name: stores.name,
      subdomain: stores.subdomain,
      isPrimary: stores.isPrimary,
      publishedRevisionId: stores.publishedRevisionId,
      templateKey: stores.templateKey,
    })
    .from(stores)
    .innerJoin(sellers, eq(sellers.id, stores.sellerId))
    .where(
      and(
        eq(stores.subdomain, normalizeSubdomain(subdomain)),
        eq(stores.status, "active"),
        isNull(stores.deletedAt),
        eq(sellers.status, "approved"),
      ),
    )
    .limit(1);
  return row ?? null;
}

// ---------------------------------------------------------------------------
// Subdomains
// ---------------------------------------------------------------------------

/**
 * A subdomain is taken when any other store uses it, another seller uses it
 * (legacy mirror), or it is another seller's old address (redirect). The
 * seller's own old addresses can be taken back.
 */
export async function isStoreSubdomainTaken(
  q: Queryable,
  subdomain: string,
  sellerId: string,
  exceptStoreId?: string,
): Promise<boolean> {
  const [store] = await q
    .select({ id: stores.id })
    .from(stores)
    .where(and(eq(stores.subdomain, subdomain), exceptStoreId ? ne(stores.id, exceptStoreId) : undefined))
    .limit(1);
  if (store) return true;
  const [seller] = await q
    .select({ id: sellers.id })
    .from(sellers)
    .where(and(eq(sellers.subdomain, subdomain), ne(sellers.id, sellerId)))
    .limit(1);
  if (seller) return true;
  const [redirect] = await q
    .select({ id: sellerSubdomainRedirects.sellerId })
    .from(sellerSubdomainRedirects)
    .where(and(eq(sellerSubdomainRedirects.subdomain, subdomain), ne(sellerSubdomainRedirects.sellerId, sellerId)))
    .limit(1);
  return Boolean(redirect);
}

export type SubdomainCheck = { status: StoreSubdomainStatus; subdomain: string; suggestions: string[] };

/** Shared by signup and "create store" (P2-02). `storeId`: the store being renamed, if any. */
export async function checkStoreSubdomain(
  sellerId: string,
  input: string,
  options: { storeId?: string } = {},
  q: Queryable = db,
): Promise<SubdomainCheck> {
  const subdomain = normalizeSubdomain(input);
  const problem = validateSubdomain(subdomain);
  if (problem) return { status: problem, subdomain, suggestions: [] };
  if (!(await isStoreSubdomainTaken(q, subdomain, sellerId, options.storeId))) {
    return { status: "available", subdomain, suggestions: [] };
  }
  const suggestions: string[] = [];
  for (const candidate of subdomainCandidates(subdomain)) {
    if (suggestions.length === 3) break;
    if (!(await isStoreSubdomainTaken(q, candidate, sellerId))) suggestions.push(candidate);
  }
  return { status: "taken", subdomain, suggestions };
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

/**
 * Design system row + a home page, so the editor always has something to
 * open. A store that has never been published starts from the default
 * template (the database row with `is_default`, owner 2026-10-20) in its drafts;
 * anything else gets an empty home page.
 */
export async function ensureStoreSiteScaffold(q: Queryable, storeId: string): Promise<void> {
  const [createdDesign] = await q.insert(storeDesignSystems).values({ storeId }).onConflictDoNothing().returning({ storeId: storeDesignSystems.storeId });

  const [home] = await q
    .select({ id: storePages.id })
    .from(storePages)
    .where(and(eq(storePages.storeId, storeId), eq(storePages.isHome, true)))
    .limit(1);
  if (home) return;

  const [store] = await q
    .select({
      id: stores.id,
      sellerId: stores.sellerId,
      name: stores.name,
      defaultLocale: stores.defaultLocale,
      status: stores.status,
      publishedRevisionId: stores.publishedRevisionId,
      sharedHeader: stores.sharedHeader,
      sharedFooter: stores.sharedFooter,
      settings: stores.settings,
      storeCategory: stores.storeCategory,
      storeCategoryAr: stores.storeCategoryAr,
    })
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);
  if (store && store.status === "active" && !store.publishedRevisionId) {
    // The niche from the store row (saved, else guessed from its category and name): its pack fills Classic's trade slots (F-139).
    const niche = effectiveStoreNiche(store, industryOfCategory({ en: store.storeCategory, ar: store.storeCategoryAr }));
    // One transaction (a savepoint inside the caller's): never a claimed but empty home.
    await q.transaction((tx) => seedStarterSite(tx, { ...store, niche }, Boolean(createdDesign)));
    return;
  }
  await q
    .insert(storePages)
    .values({ storeId, slug: "home", isHome: true, name: { ar: "الرئيسية", en: "Home" }, draftContent: emptyHomeContent() })
    .onConflictDoNothing();
}

/**
 * Whether the seller's plan has room for one more store; null: no such seller.
 * Locks the seller row, so two concurrent creates or restores at the limit
 * can't both succeed (isolation test 11).
 */
async function lockedStoreRoom(tx: Queryable, sellerId: string): Promise<boolean | null> {
  const [seller] = await tx
    .select({
      plan: sellers.plan,
      planExpiresAt: sellers.planExpiresAt,
      planGraceUntil: sellers.planGraceUntil,
      maxStoresOverride: sellers.maxStoresOverride,
    })
    .from(sellers)
    .where(eq(sellers.id, sellerId))
    .for("update");
  if (!seller) return null;
  const [{ value: current } = { value: 0 }] = await tx
    .select({ value: count() })
    .from(stores)
    .where(and(eq(stores.sellerId, sellerId), isNull(stores.deletedAt)));
  // The plan that applies now: a lapsed paid plan gets Free's limit before the renewal job runs.
  return canCreateStore(effectivePlanId(seller), current, { maxStoresOverride: seller.maxStoresOverride });
}

export type CreateStoreError = "invalid_input" | "no_seller" | "limit_reached" | "taken" | StoreSubdomainStatus;

/**
 * Creates a store. It is non-primary, unless the seller deleted every store
 * they had (F-192): then it becomes the main one. Archived stores count toward
 * the limit, deleted ones do not (D26).
 */
export async function createStore(
  sellerId: string,
  input: CreateStoreInput,
  q: Queryable = db,
): Promise<StoreResult<StoreSummary, CreateStoreError>> {
  const parsed = createStoreInputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const { name, subdomain } = parsed.data;
  const problem = validateSubdomain(subdomain);
  if (problem) return { success: false, error: problem };
  const storeCategory = parsed.data.storeCategory || null;
  const storeCategoryAr = parsed.data.storeCategoryAr || null;
  // A niche of another industry, or an unknown id, is dropped (as in updateStoreSettings).
  const niche = nicheForIndustry(parsed.data.niche, industryOfCategory({ en: storeCategory, ar: storeCategoryAr }));

  try {
    const store = await q.transaction(async (tx) => {
      const room = await lockedStoreRoom(tx, sellerId);
      if (room === null) throw new StoreActionError("no_seller");
      if (!room) throw new StoreActionError("limit_reached");

      if (await isStoreSubdomainTaken(tx, subdomain, sellerId)) throw new StoreActionError("taken");
      // Taking back one of the seller's own old addresses: it stops redirecting.
      await tx
        .delete(sellerSubdomainRedirects)
        .where(and(eq(sellerSubdomainRedirects.subdomain, subdomain), eq(sellerSubdomainRedirects.sellerId, sellerId)));

      // A new store sells in the same currency as the seller's main store.
      const [primary] = await tx
        .select({ settings: stores.settings })
        .from(stores)
        .where(and(eq(stores.sellerId, sellerId), eq(stores.isPrimary, true), isNull(stores.deletedAt)))
        .limit(1);
      const { currency, label } = parseStoreCurrency(primary?.settings);
      const settings = {
        ...(currency !== DEFAULT_CURRENCY && { currency, currencyLabel: label }),
        ...(niche && { niche }),
      };
      const [created] = await tx
        .insert(stores)
        .values({
          sellerId,
          name,
          subdomain,
          isPrimary: false,
          ...(storeCategory && { storeCategory }),
          ...(storeCategoryAr && { storeCategoryAr }),
          ...(Object.keys(settings).length > 0 && { settings }),
        })
        .returning(SUMMARY_COLUMNS);
      await ensureStoreSiteScaffold(tx, created!.id);
      if (primary) return created!;
      // The deleted main store hands the role over. `name` is in the update too, so the
      // 0050 triggers copy the new store's address and profile to the account.
      await tx.update(stores).set({ isPrimary: false }).where(and(eq(stores.sellerId, sellerId), eq(stores.isPrimary, true)));
      await tx.update(stores).set({ isPrimary: true, name }).where(eq(stores.id, created!.id));
      return { ...created!, isPrimary: true };
    });
    return { success: true, data: store };
  } catch (error) {
    if (error instanceof StoreActionError) return { success: false, error: error.code };
    if (pgErrorCode(error) === "23505") return { success: false, error: "taken" };
    throw error;
  }
}

export type StoreWriteError = "not_found" | "store_read_only" | "invalid_input";

/** `language_limit`: the plan allows no more languages in this store (F-144a). */
export type StoreSettingsError = StoreWriteError | "language_limit";

/**
 * What a settings save returns. `queuedUiLanguages`: how many extra languages
 * this save newly queued for their shared storefront UI words (F-144a), so the
 * caller can start the fill at once.
 */
export type StoreSettingsSaved = { id: string; queuedUiLanguages?: number };

/** Store settings › General. Archived and suspended stores are read-only. */
export async function updateStoreSettings(
  sellerId: string,
  storeId: string,
  patch: StoreGeneralSettings,
  q: Queryable = db,
): Promise<StoreResult<StoreSettingsSaved, StoreSettingsError>> {
  const parsed = storeGeneralSettingsSchema.safeParse(patch);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const store = await getStore(sellerId, storeId, q);
  if (!store) return { success: false, error: "not_found" };
  if (store.status !== "active") return { success: false, error: "store_read_only" };

  const { contact, currency, currencyLabel, niche, ...fields } = parsed.data;
  const locales = fields.supportedLocales ?? store.supportedLocales;
  const defaultLocale = fields.defaultLocale ?? store.defaultLocale;
  if (!locales.includes(defaultLocale)) return { success: false, error: "invalid_input" };

  // phone / whatsapp / email are edited together and replaced as a set (a
  // cleared field is removed); other contact keys (e.g. social links) are kept.
  // The address is kept when the save doesn't send it (the MCP contact tool).
  let nextContact: Record<string, unknown> | undefined;
  if (contact) {
    const { phone: _p, whatsapp: _w, email: _e, ...rest } = store.contact as Record<string, unknown>;
    const { address, ...lines } = contact;
    nextContact = { ...rest, ...lines };
    if (address !== undefined) {
      const filled = address && cleanStoreAddress(address);
      if (filled) nextContact.address = filled;
      else delete nextContact.address;
    }
  }

  // The niche (absent = keep) belongs to the industry the store has after this save:
  // one of another industry, or an unknown id, is dropped (the key is removed).
  const industryId = industryOfCategory({
    en: fields.storeCategory !== undefined ? fields.storeCategory : store.storeCategory,
    ar: fields.storeCategoryAr !== undefined ? fields.storeCategoryAr : store.storeCategoryAr,
  });
  const nextNiche = niche === undefined ? undefined : nicheForIndustry(niche, industryId);

  // One settings expression for every settings key this save changes (two
  // `settings:` keys in one set() would overwrite each other). Other settings
  // keys (payments, …) are kept.
  const setCurrency = Boolean(currency && currencyLabel);
  let settings: SQL | undefined;
  if (setCurrency || nextNiche !== undefined) {
    settings = sql`coalesce(${stores.settings}, '{}'::jsonb)`;
    if (nextNiche === null) settings = sql`(${settings} - 'niche')`;
    if (setCurrency) settings = sql`${settings} || jsonb_build_object('currency', ${currency}::text, 'currencyLabel', ${currencyLabel}::text)`;
    if (nextNiche) settings = sql`${settings} || jsonb_build_object('niche', ${nextNiche}::text)`;
  }

  const write = (tx: Queryable) =>
    tx
      .update(stores)
      .set({
        ...fields,
        ...(nextContact && { contact: nextContact }),
        ...(settings && { settings }),
        updatedAt: sql`now()`,
      })
      .where(and(ownStore(sellerId, storeId), eq(stores.status, "active")))
      .returning({ id: stores.id });

  // A save that adds or removes a language is checked against the switch and
  // the plan in one transaction, with the store row locked (F-144a).
  const nextLocales = fields.supportedLocales;
  // Any save naming a language beyond Arabic and English takes the locked
  // check, so a concurrent save can't slip one past the plan; an Arabic/English
  // set is always within every plan and needs no switch.
  const languagesChange =
    nextLocales !== undefined &&
    (nextLocales.length !== new Set(store.supportedLocales).size ||
      nextLocales.some((code) => !store.supportedLocales.includes(code)) ||
      nextLocales.some((code) => code !== "ar" && code !== "en"));

  if (defaultLocale === store.defaultLocale && !languagesChange) {
    const updated = await write(q);
    return updated.length ? { success: true, data: updated[0]! } : { success: false, error: "store_read_only" };
  }
  // A new default language: the website drafts move to it as their base
  // language in the same transaction (site-locale.server.ts), so the builder
  // and the next publish show each language's own text.
  return q.transaction(async (tx): Promise<StoreResult<StoreSettingsSaved, StoreSettingsError>> => {
    const [locked] = await tx
      .select({ defaultLocale: stores.defaultLocale, supportedLocales: stores.supportedLocales })
      .from(stores)
      .where(ownStore(sellerId, storeId))
      .for("update");
    if (!locked) return { success: false, error: "not_found" };
    let addedExtra: string[] = [];
    if (languagesChange && nextLocales) {
      const [seller] = await tx
        .select({ plan: sellers.plan, planExpiresAt: sellers.planExpiresAt, planGraceUntil: sellers.planGraceUntil })
        .from(sellers)
        .where(eq(sellers.id, sellerId))
        .limit(1);
      if (!seller) return { success: false, error: "not_found" };
      const decision = languageChangeDecision({
        before: locked.supportedLocales,
        after: nextLocales,
        // The plan that applies now: a lapsed paid plan gets Free's limit before the renewal job runs.
        plan: effectivePlanId(seller),
        switchOn: await isSwitchOn("store_languages_any", tx),
      });
      if (!decision.ok) return { success: false, error: decision.error };
      addedExtra = decision.addedExtra;
    }
    const updated = await write(tx);
    if (!updated.length) return { success: false, error: "store_read_only" };
    if (locked.defaultLocale !== defaultLocale) await rebaseStoreDraftsLocale(tx, storeId, locked.defaultLocale, defaultLocale);
    const queuedUiLanguages = await requestStorefrontUiLanguages(tx, addedExtra, sellerId);
    return { success: true, data: { ...updated[0]!, queuedUiLanguages } };
  });
}

/** Deleted by the seller and still restorable. */
const restorable = (sellerId: string) =>
  and(eq(stores.sellerId, sellerId), sql`${stores.deletedAt} > now() - make_interval(days => ${DELETED_STORE_RESTORE_DAYS})`);

/** The stores the seller deleted in the last 30 days, newest first (My stores › Deleted stores). */
export async function listDeletedStores(sellerId: string, q: Queryable = db): Promise<DeletedStore[]> {
  const rows = await q
    .select({ id: stores.id, name: stores.name, subdomain: stores.subdomain, logoUrl: stores.logoUrl, deletedAt: stores.deletedAt })
    .from(stores)
    .where(restorable(sellerId))
    .orderBy(desc(stores.deletedAt));
  return rows.map((row) => ({ ...row, deletedAt: row.deletedAt! }));
}

/**
 * Deletes a store (F-192): soft, so every read that skips deleted stores loses
 * it at once, and `archived` too, for the ones that only check the status. Its
 * products, orders and wallet records stay; its monthly apps end with the month
 * already paid. `typedName` must be the store's
 * name. The main store can go only when it is the seller's last one: the
 * account mirrors it (0050 triggers).
 */
export async function deleteStore(
  sellerId: string,
  storeId: string,
  typedName: string,
  q: Queryable = db,
): Promise<StoreResult<{ id: string; subdomain: string }, "not_found" | "store_read_only" | "primary_store" | "name_mismatch">> {
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };
  return q.transaction(async (tx) => {
    // The same lock as createStore, so "the last store" can't change meanwhile.
    await tx.select({ id: sellers.id }).from(sellers).where(eq(sellers.id, sellerId)).for("update");
    const live = await listStores(sellerId, tx);
    const store = live.find((s) => s.id === storeId);
    if (!store) return { success: false, error: "not_found" };
    if (store.status !== "active") return { success: false, error: "store_read_only" };
    if (store.isPrimary && live.length > 1) return { success: false, error: "primary_store" };
    if (!sameStoreName(typedName, store.name)) return { success: false, error: "name_mismatch" };
    await tx
      .update(stores)
      .set({ status: "archived", deletedAt: sql`now()`, updatedAt: sql`now()` })
      .where(ownStore(sellerId, storeId));
    // As if the seller pressed Remove on each: the daily renewal ends them instead of charging the wallet.
    await tx
      .update(storeAppInstalls)
      .set({ cancelAtPeriodEnd: true, updatedAt: sql`now()` })
      .where(
        and(
          eq(storeAppInstalls.storeId, storeId),
          eq(storeAppInstalls.pricingModel, "monthly"),
          isNull(storeAppInstalls.uninstalledAt),
        ),
      );
    return { success: true, data: { id: storeId, subdomain: store.subdomain } };
  });
}

/** Brings back a store deleted in the last 30 days, when the plan has room for it. */
export async function restoreDeletedStore(
  sellerId: string,
  storeId: string,
  q: Queryable = db,
): Promise<StoreResult<{ id: string; subdomain: string }, "not_found" | "limit_reached">> {
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };
  return q.transaction(async (tx) => {
    if (!(await lockedStoreRoom(tx, sellerId))) return { success: false, error: "limit_reached" };
    const [restored] = await tx
      .update(stores)
      .set({ status: "active", deletedAt: null, updatedAt: sql`now()` })
      .where(and(restorable(sellerId), eq(stores.id, storeId)))
      .returning({ id: stores.id, subdomain: stores.subdomain });
    return restored ? { success: true, data: restored } : { success: false, error: "not_found" };
  });
}

/** Archive (soft, seller-side). The primary store cannot be archived. */
export async function archiveStore(
  sellerId: string,
  storeId: string,
  q: Queryable = db,
): Promise<StoreResult<{ id: string }, "not_found" | "primary_store">> {
  const store = await getStore(sellerId, storeId, q);
  if (!store) return { success: false, error: "not_found" };
  if (store.isPrimary) return { success: false, error: "primary_store" };
  await q
    .update(stores)
    .set({ status: "archived", updatedAt: sql`now()` })
    .where(and(ownStore(sellerId, storeId), eq(stores.status, "active")));
  return { success: true, data: { id: storeId } };
}

/** Un-archive. Admin-suspended stores stay suspended. */
export async function restoreStore(
  sellerId: string,
  storeId: string,
  q: Queryable = db,
): Promise<StoreResult<{ id: string }, "not_found">> {
  const store = await getStore(sellerId, storeId, q);
  if (!store) return { success: false, error: "not_found" };
  await q
    .update(stores)
    .set({ status: "active", updatedAt: sql`now()` })
    .where(and(ownStore(sellerId, storeId), eq(stores.status, "archived")));
  return { success: true, data: { id: storeId } };
}

/**
 * Moves a store to a new subdomain. The old one becomes a redirect owned by
 * the seller (old links keep working, nobody else can claim it). For the
 * primary store, the 0050 trigger keeps sellers.subdomain in sync.
 */
export async function updateStoreSubdomain(
  sellerId: string,
  storeId: string,
  input: string,
  q: Queryable = db,
): Promise<StoreResult<{ subdomain: string; previous: string }, StoreWriteError | "taken" | StoreSubdomainStatus>> {
  const subdomain = normalizeSubdomain(input);
  const problem = validateSubdomain(subdomain);
  if (problem) return { success: false, error: problem };
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };

  try {
    const previous = await q.transaction(async (tx) => {
      const [store] = await tx
        .select({ subdomain: stores.subdomain, status: stores.status })
        .from(stores)
        .where(ownStore(sellerId, storeId))
        .for("update");
      if (!store) throw new StoreActionError("not_found");
      if (store.status !== "active") throw new StoreActionError("store_read_only");
      if (store.subdomain === subdomain) return store.subdomain;
      if (await isStoreSubdomainTaken(tx, subdomain, sellerId, storeId)) throw new StoreActionError("taken");

      await tx
        .delete(sellerSubdomainRedirects)
        .where(and(eq(sellerSubdomainRedirects.subdomain, subdomain), eq(sellerSubdomainRedirects.sellerId, sellerId)));
      await tx
        .insert(sellerSubdomainRedirects)
        .values({ subdomain: store.subdomain, sellerId, storeId })
        .onConflictDoNothing();
      await tx
        .update(stores)
        .set({ subdomain, subdomainUpdatedAt: sql`now()`, updatedAt: sql`now()` })
        .where(ownStore(sellerId, storeId));
      return store.subdomain;
    });
    return { success: true, data: { subdomain, previous } };
  } catch (error) {
    if (error instanceof StoreActionError) return { success: false, error: error.code as StoreWriteError | "taken" };
    if (pgErrorCode(error) === "23505") return { success: false, error: "taken" };
    throw error;
  }
}

/** Old addresses that still redirect to one of the seller's stores. */
export async function listStoreRedirects(sellerId: string, storeId: string, q: Queryable = db) {
  return q
    .select({ subdomain: sellerSubdomainRedirects.subdomain, createdAt: sellerSubdomainRedirects.createdAt })
    .from(sellerSubdomainRedirects)
    .where(and(eq(sellerSubdomainRedirects.sellerId, sellerId), eq(sellerSubdomainRedirects.storeId, storeId)))
    .orderBy(desc(sellerSubdomainRedirects.createdAt));
}


/**
 * Website › Social media (PLAN.md §8.8, P4-15): replaces `contact.social`
 * with the validated, normalized list. Set in SQL with jsonb_set, so phone,
 * WhatsApp and email in the same column are never touched.
 */
export async function updateStoreSocialLinks(
  sellerId: string,
  storeId: string,
  input: unknown,
  q: Queryable = db,
): Promise<StoreResult<{ links: StoreSocialLink[] }, StoreWriteError>> {
  const parsed = storeSocialLinksSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const store = await getStore(sellerId, storeId, q);
  if (!store) return { success: false, error: "not_found" };
  if (store.status !== "active") return { success: false, error: "store_read_only" };

  const updated = await q
    .update(stores)
    .set({
      contact: sql`jsonb_set(coalesce(${stores.contact}, '{}'::jsonb), '{social}', ${JSON.stringify(parsed.data)}::jsonb, true)`,
      updatedAt: sql`now()`,
    })
    .where(and(ownStore(sellerId, storeId), eq(stores.status, "active")))
    .returning({ id: stores.id });
  return updated.length ? { success: true, data: { links: parsed.data } } : { success: false, error: "store_read_only" };
}

/**
 * Website › Domain & SEO › SEO (P4-14). Replaces the SEO fields of
 * stores.seo with the validated form (an empty field is removed); keys the
 * form does not own are kept. Archived and suspended stores are read-only.
 */
export async function updateStoreSeo(
  sellerId: string,
  storeId: string,
  input: StoreSeoInput,
  q: Queryable = db,
): Promise<StoreResult<StoreSeo, StoreWriteError>> {
  const parsed = storeSeoSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const store = await getStore(sellerId, storeId, q);
  if (!store) return { success: false, error: "not_found" };
  if (store.status !== "active") return { success: false, error: "store_read_only" };

  const next: Record<string, unknown> = { ...(store.seo as Record<string, unknown>) };
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value === undefined) continue;
    if (value === null) delete next[key];
    else next[key] = value;
  }
  const updated = await q
    .update(stores)
    .set({ seo: next, updatedAt: sql`now()` })
    .where(and(ownStore(sellerId, storeId), eq(stores.status, "active")))
    .returning({ id: stores.id });
  return updated.length ? { success: true, data: parseStoreSeo(next) } : { success: false, error: "store_read_only" };
}

/**
 * Apps › Google Search Console (2026-11-27). Sets (or, when empty, removes)
 * only `stores.seo.googleSiteVerification`, the same key the Website › SEO
 * form used to save, so existing stores keep their verification; every other
 * SEO key is kept. The storefront renders it as `<meta name="google-site-verification">`.
 */
export async function updateStoreGoogleSiteVerification(
  sellerId: string,
  storeId: string,
  input: unknown,
  q: Queryable = db,
): Promise<StoreResult<{ token: string | null }, StoreWriteError>> {
  const parsed = googleSiteVerificationSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const store = await getStore(sellerId, storeId, q);
  if (!store) return { success: false, error: "not_found" };
  if (store.status !== "active") return { success: false, error: "store_read_only" };

  const token = parsed.data;
  const seo = token
    ? sql`coalesce(${stores.seo}, '{}'::jsonb) || jsonb_build_object('googleSiteVerification', ${token}::text)`
    : sql`coalesce(${stores.seo}, '{}'::jsonb) - 'googleSiteVerification'`;
  const updated = await q
    .update(stores)
    .set({ seo, updatedAt: sql`now()` })
    .where(and(ownStore(sellerId, storeId), eq(stores.status, "active")))
    .returning({ id: stores.id });
  return updated.length ? { success: true, data: { token } } : { success: false, error: "store_read_only" };
}

/**
 * Apps › Meta Pixel › Domain verification. Sets (or, when empty, removes)
 * only `stores.seo.facebookDomainVerification`; every other SEO key is kept.
 * The storefront renders it as `<meta name="facebook-domain-verification">`.
 */
export async function updateStoreFacebookDomainVerification(
  sellerId: string,
  storeId: string,
  input: unknown,
  q: Queryable = db,
): Promise<StoreResult<{ token: string | null }, StoreWriteError>> {
  const parsed = facebookDomainVerificationSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const store = await getStore(sellerId, storeId, q);
  if (!store) return { success: false, error: "not_found" };
  if (store.status !== "active") return { success: false, error: "store_read_only" };

  const token = parsed.data;
  const seo = token
    ? sql`coalesce(${stores.seo}, '{}'::jsonb) || jsonb_build_object('facebookDomainVerification', ${token}::text)`
    : sql`coalesce(${stores.seo}, '{}'::jsonb) - 'facebookDomainVerification'`;
  const updated = await q
    .update(stores)
    .set({ seo, updatedAt: sql`now()` })
    .where(and(ownStore(sellerId, storeId), eq(stores.status, "active")))
    .returning({ id: stores.id });
  return updated.length ? { success: true, data: { token } } : { success: false, error: "store_read_only" };
}

/**
 * Whether the store shows at least one product: an active product of its
 * seller that the store shows (`productInStore`, scope `shown`: before the
 * split every one in "all" mode, its picks in "selected" mode (D24); after it,
 * its own products). Stores without one are kept out of search (noindex, no
 * sitemap; PLAN.md §10.3). `catalogSplit` is read from the switch when omitted.
 */
export async function storeHasVisibleProducts(
  sellerId: string,
  storeId: string,
  options: { catalogSplit?: boolean; q?: Queryable } = {},
): Promise<boolean> {
  if (!UUID_RE.test(storeId) || !UUID_RE.test(sellerId)) return false;
  const q = options.q ?? db;
  const catalogSplit = options.catalogSplit ?? (await isSwitchOn("stores_catalog_split", q));
  const [row] = await q
    .select({ ok: sql<boolean>`true` })
    .from(products)
    .where(and(eq(products.sellerId, sellerId), eq(products.status, "active"), productShownInStore({ storeId, catalogSplit })))
    .limit(1);
  return Boolean(row);
}

export type StorePaymentsError = StoreWriteError | MethodChangeError;

/** The store's payment settings (defaults when none are saved). */
export async function getStorePayments(sellerId: string, storeId: string, q: Queryable = db): Promise<StorePayments | null> {
  const store = await getStore(sellerId, storeId, q);
  if (!store) return null;
  return parseStorePayments((store.settings as Record<string, unknown> | null)?.payments);
}

/**
 * Store settings › Payment methods (P3-07). Changes one method under a row
 * lock, keeps at least one method enabled, and writes a masked audit row.
 * Storefront checkout offers only the enabled methods (storefrontCheckoutMethods).
 */
export async function updateStorePaymentMethod(
  sellerId: string,
  actorId: string,
  storeId: string,
  key: string,
  change: MethodChange,
  q: Queryable = db,
): Promise<StoreResult<StorePayments, StorePaymentsError>> {
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };
  try {
    const data = await q.transaction(async (tx) => {
      const [store] = await tx
        .select({ settings: stores.settings, status: stores.status })
        .from(stores)
        .where(ownStore(sellerId, storeId))
        .for("update");
      if (!store) throw new StoreActionError("not_found");
      if (store.status !== "active") throw new StoreActionError("store_read_only");

      const settings = (store.settings ?? {}) as Record<string, unknown>;
      const current = parseStorePayments(settings.payments);
      const result = validateMethodChange(current, key, change);
      if (!result.success) throw new StoreActionError(result.error);

      await tx
        .update(stores)
        .set({ settings: { ...settings, payments: result.data }, updatedAt: sql`now()` })
        .where(ownStore(sellerId, storeId));

      const before = current[key as keyof StorePayments] as { enabled?: boolean } | undefined;
      const after = result.data[key as keyof StorePayments] as { enabled: boolean; details?: unknown } & Record<string, unknown>;
      const action = before?.enabled === after.enabled ? "updated" : after.enabled ? "enabled" : "disabled";
      const { details, ...rest } = after;
      await tx.insert(storeSettingsAudit).values({
        storeId,
        sellerId,
        actorId,
        section: "payments",
        action,
        changes: { method: key, ...rest, ...(details !== undefined && { details: maskPaymentDetails(details) }) },
      });
      return result.data;
    });
    return { success: true, data };
  } catch (error) {
    if (error instanceof StoreActionError) return { success: false, error: error.code as StorePaymentsError };
    throw error;
  }
}

/**
 * The method storefront checkout selects first (null clears it). The caller
 * passes the store's connected gateway (read with the same seller and store),
 * so "online payment" can be picked only while a gateway is connected.
 */
export async function setStoreDefaultPaymentMethod(
  sellerId: string,
  actorId: string,
  storeId: string,
  method: string | null,
  gateway: OrderGatewayMeta | null,
  q: Queryable = db,
): Promise<StoreResult<StorePayments, StorePaymentsError>> {
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };
  try {
    const data = await q.transaction(async (tx) => {
      const [store] = await tx
        .select({ settings: stores.settings, status: stores.status })
        .from(stores)
        .where(ownStore(sellerId, storeId))
        .for("update");
      if (!store) throw new StoreActionError("not_found");
      if (store.status !== "active") throw new StoreActionError("store_read_only");

      const settings = (store.settings ?? {}) as Record<string, unknown>;
      const current = parseStorePayments(settings.payments);
      const result = validateDefaultMethodChange(current, method, gateway);
      if (!result.success) throw new StoreActionError(result.error);

      await tx
        .update(stores)
        .set({ settings: { ...settings, payments: result.data }, updatedAt: sql`now()` })
        .where(ownStore(sellerId, storeId));
      await tx.insert(storeSettingsAudit).values({
        storeId,
        sellerId,
        actorId,
        section: "payments",
        action: "updated",
        changes: { defaultMethod: result.data.defaultMethod ?? null },
      });
      return result.data;
    });
    return { success: true, data };
  } catch (error) {
    if (error instanceof StoreActionError) return { success: false, error: error.code as StorePaymentsError };
    throw error;
  }
}

/**
 * Store settings › Payment methods › Deposit (ROADMAP.md F-21): the percent a
 * COD order pays first and where and from what total it is asked
 * (`CodDepositSetting`, validated here), or null to turn it off. Saved in
 * `stores.settings.codDeposit` (outside `payments`, see cod-deposit.lib.ts)
 * under a row lock and audited. Turning it on needs cash on delivery and a way
 * for the customer to pay the seller (the caller passes the store's connected
 * gateway, read for the same seller and store): a wallet or InstaPay set up
 * and on, or a card gateway that charges in the store's currency.
 */
export async function setStoreCodDeposit(
  sellerId: string,
  actorId: string,
  storeId: string,
  setting: unknown,
  gateway: OrderGatewayMeta | null,
  q: Queryable = db,
): Promise<StoreResult<CodDepositSetting | null, StoreWriteError | CodDepositChangeError>> {
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };
  try {
    const data = await q.transaction(async (tx) => {
      const [store] = await tx
        .select({ settings: stores.settings, status: stores.status })
        .from(stores)
        .where(ownStore(sellerId, storeId))
        .for("update");
      if (!store) throw new StoreActionError("not_found");
      if (store.status !== "active") throw new StoreActionError("store_read_only");

      const settings = (store.settings ?? {}) as Record<string, unknown>;
      const checkout = storefrontCheckoutMethods(parseStorePayments(settings.payments), gateway, parseStoreCurrency(settings).currency);
      const result = validateCodDepositChange(setting, {
        codEnabled: checkout.methods.includes("cash_on_delivery"),
        payable: depositPayable(checkout),
      });
      if (!result.success) throw new StoreActionError(result.error);

      const { codDeposit: _previous, ...rest } = settings;
      await tx
        .update(stores)
        .set({ settings: result.data ? { ...rest, codDeposit: result.data } : rest, updatedAt: sql`now()` })
        .where(ownStore(sellerId, storeId));
      await tx.insert(storeSettingsAudit).values({
        storeId,
        sellerId,
        actorId,
        section: "payments",
        action: result.data ? "enabled" : "disabled",
        changes: { codDeposit: result.data },
      });
      return result.data;
    });
    return { success: true, data };
  } catch (error) {
    if (error instanceof StoreActionError) return { success: false, error: error.code as StoreWriteError | CodDepositChangeError };
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Round prices (ROADMAP.md F-112a). Saved in `stores.settings.priceRounding`
// (no migration); the seller price writers read it when they save (F-112b).

/**
 * Saves (or, with null, removes) the store's price rounding rule under a row
 * lock. The rule is validated again here. Not audited: `store_settings_audit`
 * only takes payments, shipping and domain rows. The caller purges the store's
 * cached profile.
 */
export async function setStorePriceRounding(
  sellerId: string,
  _actorId: string,
  storeId: string,
  rule: PriceRoundingRule | null,
  q: Queryable = db,
): Promise<StoreResult<PriceRoundingRule | null, StoreWriteError>> {
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };
  let next: PriceRoundingRule | null = null;
  if (rule !== null) {
    const parsed = priceRoundingSchema.safeParse(rule);
    if (!parsed.success) return { success: false, error: "invalid_input" };
    next = parsed.data;
  }
  try {
    const data = await q.transaction(async (tx) => {
      const [store] = await tx
        .select({ settings: stores.settings, status: stores.status })
        .from(stores)
        .where(ownStore(sellerId, storeId))
        .for("update");
      if (!store) throw new StoreActionError("not_found");
      if (store.status !== "active") throw new StoreActionError("store_read_only");

      const settings = (store.settings ?? {}) as Record<string, unknown>;
      const { priceRounding: _previous, ...rest } = settings;
      await tx
        .update(stores)
        .set({ settings: next ? { ...rest, priceRounding: next } : rest, updatedAt: sql`now()` })
        .where(ownStore(sellerId, storeId));
      return next;
    });
    return { success: true, data };
  } catch (error) {
    if (error instanceof StoreActionError) return { success: false, error: error.code as StoreWriteError };
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Product code on product pages (F-173). Saved in `stores.settings.showSku`
// (no migration); off removes the key. The caller purges the cached profile.

/** Saves the switch under a row lock; other `settings` keys are kept. */
export async function setStoreShowSku(
  sellerId: string,
  _actorId: string,
  storeId: string,
  value: boolean,
  q: Queryable = db,
): Promise<StoreResult<boolean, StoreWriteError>> {
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };
  if (typeof value !== "boolean") return { success: false, error: "invalid_input" };
  try {
    await q.transaction(async (tx) => {
      const [store] = await tx
        .select({ settings: stores.settings, status: stores.status })
        .from(stores)
        .where(ownStore(sellerId, storeId))
        .for("update");
      if (!store) throw new StoreActionError("not_found");
      if (store.status !== "active") throw new StoreActionError("store_read_only");

      const { showSku: _previous, ...rest } = (store.settings ?? {}) as Record<string, unknown>;
      await tx
        .update(stores)
        .set({ settings: value ? { ...rest, showSku: true } : rest, updatedAt: sql`now()` })
        .where(ownStore(sellerId, storeId));
    });
    return { success: true, data: value };
  } catch (error) {
    if (error instanceof StoreActionError) return { success: false, error: error.code as StoreWriteError };
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Products page filters layout (F-154e). Saved in `stores.settings.shopFilters`
// (no migration); "auto" removes the key. The caller purges the cached profile.

/** Saves the layout under a row lock; other `settings` keys are kept. */
export async function setStoreShopFilters(
  sellerId: string,
  _actorId: string,
  storeId: string,
  value: ShopFiltersSetting,
  q: Queryable = db,
): Promise<StoreResult<ShopFiltersSetting, StoreWriteError>> {
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };
  if (!isShopFiltersSetting(value)) return { success: false, error: "invalid_input" };
  try {
    await q.transaction(async (tx) => {
      const [store] = await tx
        .select({ settings: stores.settings, status: stores.status })
        .from(stores)
        .where(ownStore(sellerId, storeId))
        .for("update");
      if (!store) throw new StoreActionError("not_found");
      if (store.status !== "active") throw new StoreActionError("store_read_only");

      const settings = (store.settings ?? {}) as Record<string, unknown>;
      const { shopFilters: _previous, ...rest } = settings;
      await tx
        .update(stores)
        .set({ settings: value === "auto" ? rest : { ...rest, shopFilters: value }, updatedAt: sql`now()` })
        .where(ownStore(sellerId, storeId));
    });
    return { success: true, data: value };
  } catch (error) {
    if (error instanceof StoreActionError) return { success: false, error: error.code as StoreWriteError };
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Shipping (P3-08). Zones cover places; checkout quotes them (shipping/store-quote.ts).
// Tallaby's governorate rates, which are also the default seller-delivery rates.
// ---------------------------------------------------------------------------

export type { StoreShippingZone };

export type StoreShippingError = StoreWriteError | "overlap" | "too_many_zones" | "no_zones" | "tallaby_unavailable";

const toZone = toShippingZone;

const egp = (n: number) => n.toFixed(2);

/** Settings + zones for Store settings › Shipping, or null for a foreign store. */
export async function getStoreShipping(
  sellerId: string,
  storeId: string,
  q: Queryable = db,
): Promise<{ settings: StoreShippingSettings; zones: StoreShippingZone[] } | null> {
  const store = await getStore(sellerId, storeId, q);
  if (!store) return null;
  const rows = await q
    .select()
    .from(storeShippingZones)
    .where(eq(storeShippingZones.storeId, storeId))
    .orderBy(asc(storeShippingZones.sortOrder), asc(storeShippingZones.createdAt));
  return {
    settings: parseStoreShipping((store.settings as Record<string, unknown> | null)?.shipping),
    zones: rows.map(toZone),
  };
}

async function lockActiveStore(tx: Tx, sellerId: string, storeId: string) {
  if (!UUID_RE.test(storeId)) throw new StoreActionError("not_found");
  const [store] = await tx
    .select({ settings: stores.settings, status: stores.status })
    .from(stores)
    .where(ownStore(sellerId, storeId))
    .for("update");
  if (!store) throw new StoreActionError("not_found");
  if (store.status !== "active") throw new StoreActionError("store_read_only");
  return store;
}

async function zonesOf(tx: Tx, storeId: string) {
  return (await tx.select().from(storeShippingZones).where(eq(storeShippingZones.storeId, storeId))).map(toZone);
}

function shippingFailure(error: unknown): { success: false; error: StoreShippingError } {
  if (error instanceof StoreActionError) return { success: false, error: error.code as StoreShippingError };
  if (pgErrorCode(error) === "23P01") return { success: false, error: "overlap" };
  throw error;
}

/** Creates (zoneId null) or updates one own-delivery zone. No place key may sit in two enabled zones (a city inside a covered region is fine). */
export async function saveStoreShippingZone(
  sellerId: string,
  actorId: string,
  storeId: string,
  zoneId: string | null,
  input: unknown,
  q: Queryable = db,
): Promise<StoreResult<StoreShippingZone, StoreShippingError>> {
  const parsed = zoneInputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  if (zoneId !== null && !UUID_RE.test(zoneId)) return { success: false, error: "not_found" };
  const z = parsed.data;
  const values = {
    name: { ar: z.nameAr, ...(z.nameEn && { en: z.nameEn }) },
    places: z.places,
    governorates: [] as string[],
    price: egp(z.price),
    freeOver: z.freeOver === null ? null : egp(z.freeOver),
    deliveryDaysMin: z.deliveryDaysMin,
    deliveryDaysMax: z.deliveryDaysMax,
    codEnabled: z.codEnabled,
    enabled: z.enabled,
  };
  try {
    const data = await q.transaction(async (tx) => {
      await lockActiveStore(tx, sellerId, storeId);
      const existing = await zonesOf(tx, storeId);
      if (zoneId !== null && !existing.some((e) => e.id === zoneId)) throw new StoreActionError("not_found");
      if (zoneId === null && existing.length >= MAX_ZONES_PER_STORE) throw new StoreActionError("too_many_zones");
      const id = zoneId ?? "new";
      const next = [...existing.filter((e) => e.id !== id), { id, places: z.places, enabled: z.enabled }];
      if (findZoneOverlap(next)) throw new StoreActionError("overlap");
      // Own delivery no longer needs a zone (owner, 2026-10-21): an uncovered governorate uses the default (Tallaby) rate.

      const [row] =
        zoneId === null
          ? await tx
              .insert(storeShippingZones)
              .values({ storeId, sortOrder: existing.length, ...values })
              .returning()
          : await tx
              .update(storeShippingZones)
              .set({ ...values, updatedAt: sql`now()` })
              .where(and(eq(storeShippingZones.id, zoneId), eq(storeShippingZones.storeId, storeId)))
              .returning();
      await tx.insert(storeSettingsAudit).values({
        storeId,
        sellerId,
        actorId,
        section: "shipping",
        action: zoneId === null ? "zone_created" : "zone_updated",
        changes: { zoneId: row!.id, ...values },
      });
      return toZone(row!);
    });
    return { success: true, data };
  } catch (error) {
    return shippingFailure(error);
  }
}

/** Deletes one zone. */
export async function deleteStoreShippingZone(
  sellerId: string,
  actorId: string,
  storeId: string,
  zoneId: string,
  q: Queryable = db,
): Promise<StoreResult<{ id: string }, StoreShippingError>> {
  if (!UUID_RE.test(zoneId)) return { success: false, error: "not_found" };
  try {
    await q.transaction(async (tx) => {
      await lockActiveStore(tx, sellerId, storeId);
      const zones = await zonesOf(tx, storeId);
      const zone = zones.find((z) => z.id === zoneId);
      if (!zone) throw new StoreActionError("not_found");
      // The last zone may go: uncovered governorates use the default (Tallaby) rates.
      await tx.delete(storeShippingZones).where(and(eq(storeShippingZones.id, zoneId), eq(storeShippingZones.storeId, storeId)));
      await tx.insert(storeSettingsAudit).values({
        storeId,
        sellerId,
        actorId,
        section: "shipping",
        action: "zone_deleted",
        changes: { zoneId, name: { ar: zone.nameAr }, places: zone.places },
      });
    });
    return { success: true, data: { id: zoneId } };
  } catch (error) {
    return shippingFailure(error);
  }
}

/**
 * Store-level shipping settings. Own (seller) delivery is the default and needs
 * no zone; "tallaby" is refused while TALLABY_SERVICES_ENABLED is off.
 */
export async function updateStoreShippingSettings(
  sellerId: string,
  actorId: string,
  storeId: string,
  input: unknown,
  q: Queryable = db,
): Promise<StoreResult<StoreShippingSettings, StoreShippingError>> {
  const parsed = storeShippingSettingsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  try {
    const data = await q.transaction(async (tx) => {
      const store = await lockActiveStore(tx, sellerId, storeId);
      const settings = (store.settings ?? {}) as Record<string, unknown>;
      const before = parseStoreShipping(settings.shipping);
      // Tallaby delivery is disabled (owner, 2026-10-21); parseStoreShipping already reads a stored "tallaby" as "own".
      if (parsed.data.method === "tallaby" && !TALLABY_SERVICES_ENABLED) {
        throw new StoreActionError("tallaby_unavailable");
      }
      await tx
        .update(stores)
        .set({ settings: { ...settings, shipping: parsed.data }, updatedAt: sql`now()` })
        .where(ownStore(sellerId, storeId));
      await tx.insert(storeSettingsAudit).values({
        storeId,
        sellerId,
        actorId,
        section: "shipping",
        action: before.method === parsed.data.method ? "settings_updated" : `method_${parsed.data.method}`,
        changes: { before, after: parsed.data },
      });
      return parsed.data;
    });
    return { success: true, data };
  } catch (error) {
    return shippingFailure(error);
  }
}

/**
 * Has this store a shipping company set up: a Bosta, Wassalha or ShipBlu integration row that wasn't disconnected.
 * Same rows the Shipping page's companies card reads (getBostaOverview, getWassalhaOverview, getShipbluOverview).
 */
async function storeHasCarrier(sellerId: string, storeId: string, q: Queryable): Promise<boolean> {
  const [row] = await q
    .select({ id: storeIntegrations.id })
    .from(storeIntegrations)
    .where(
      and(
        eq(storeIntegrations.storeId, storeId),
        eq(storeIntegrations.sellerId, sellerId),
        inArray(storeIntegrations.provider, ["bosta", "wassalha", "shipblu"]),
        ne(storeIntegrations.status, "disconnected"),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/**
 * How the store delivers (owner, 2026-11-27): the saved `settings.shippingMode`, or, for a store
 * that never chose, "company" with a carrier set up, "self" with shipping zones, else null.
 * Null for a foreign or missing store too. Never cached (CLAUDE.md rule 8): two cheap reads at most.
 */
export async function getStoreShippingMode(sellerId: string, storeId: string, q: Queryable = db): Promise<ShippingMode | null> {
  if (!UUID_RE.test(storeId)) return null;
  const [store] = await q.select({ settings: stores.settings }).from(stores).where(ownStore(sellerId, storeId)).limit(1);
  if (!store) return null;
  const stored = parseShippingMode(store.settings);
  if (stored) return stored;
  const [hasCarrier, zone] = await Promise.all([
    storeHasCarrier(sellerId, storeId, q),
    q.select({ id: storeShippingZones.id }).from(storeShippingZones).where(eq(storeShippingZones.storeId, storeId)).limit(1),
  ]);
  return resolveShippingMode(null, { hasCarrier, hasZones: zone.length > 0 });
}

/**
 * Saves how the store delivers. Only the top-level `settings.shippingMode` changes:
 * zones, riders and carrier integrations stay as they are, so the seller can switch back.
 */
export async function updateStoreShippingMode(
  sellerId: string,
  actorId: string,
  storeId: string,
  input: unknown,
  q: Queryable = db,
): Promise<StoreResult<ShippingMode, StoreShippingError>> {
  const parsed = shippingModeSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const mode = parsed.data;
  try {
    const data = await q.transaction(async (tx) => {
      const store = await lockActiveStore(tx, sellerId, storeId);
      const settings = (store.settings ?? {}) as Record<string, unknown>;
      const before = parseShippingMode(settings);
      await tx
        .update(stores)
        .set({ settings: { ...settings, shippingMode: mode }, updatedAt: sql`now()` })
        .where(ownStore(sellerId, storeId));
      await tx.insert(storeSettingsAudit).values({
        storeId,
        sellerId,
        actorId,
        section: "shipping",
        action: `mode_${mode}`,
        changes: { before: { shippingMode: before }, after: { shippingMode: mode } },
      });
      return mode;
    });
    return { success: true, data };
  } catch (error) {
    return shippingFailure(error);
  }
}

const templateInputSchema = z
  .object({
    template: z.enum(SHIPPING_TEMPLATES),
    names: z
      .array(z.object({ nameAr: z.string().trim().min(1).max(60), nameEn: z.string().trim().max(60).optional() }).strict())
      .max(MAX_ZONES_PER_STORE),
    price: z.number().optional(),
    replace: z.boolean(),
  })
  .strict();

/**
 * Saves a shipping template (`templateZones`) as the store's own delivery zones.
 * Places and prices are computed here; the client sends only the translated
 * zone names, by group index. Without `replace` only a store with no zones
 * qualifies; with it the store's zones are deleted first, in the same transaction.
 */
export async function applyStoreShippingTemplate(
  sellerId: string,
  actorId: string,
  storeId: string,
  input: unknown,
  q: Queryable = db,
): Promise<StoreResult<StoreShippingZone[], StoreShippingError | "zones_exist">> {
  const parsed = templateInputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const { template, names, price, replace } = parsed.data;
  const groups = templateZones(template, { price });
  if (groups.length === 0 || names.length !== groups.length) return { success: false, error: "invalid_input" };
  try {
    const data = await q.transaction(async (tx) => {
      await lockActiveStore(tx, sellerId, storeId);
      const existing = await zonesOf(tx, storeId);
      if (existing.length > 0) {
        if (!replace) throw new StoreActionError("zones_exist");
        await tx.delete(storeShippingZones).where(eq(storeShippingZones.storeId, storeId));
      }
      const rows = await tx
        .insert(storeShippingZones)
        .values(
          groups.map((g, i) => {
            const n = names[i]!;
            return {
              storeId,
              sortOrder: i,
              name: { ar: n.nameAr, ...(n.nameEn && { en: n.nameEn }) },
              places: g.places,
              governorates: [] as string[],
              price: egp(g.price),
              freeOver: null,
              deliveryDaysMin: 1,
              deliveryDaysMax: 3,
              codEnabled: true,
              enabled: true,
            };
          }),
        )
        .returning();
      await tx.insert(storeSettingsAudit).values({
        storeId,
        sellerId,
        actorId,
        section: "shipping",
        action: "template_applied",
        changes: {
          template,
          // The deleted zones in full, so a replaced setup can be reviewed and restored.
          replaced: existing.map((z) => ({
            zoneId: z.id,
            name: { ar: z.nameAr, en: z.nameEn },
            places: z.places,
            price: z.price,
          })),
          zones: rows.map((r) => ({ zoneId: r.id, places: r.places, price: r.price })),
        },
      });
      return rows.sort((x, y) => x.sortOrder - y.sortOrder).map(toZone);
    });
    return { success: true, data };
  } catch (error) {
    if (error instanceof StoreActionError && error.code === "zones_exist") return { success: false, error: "zones_exist" };
    return shippingFailure(error);
  }
}

export { getStorefrontShippingContext } from "./shipping-context.server";
export * from "./catalog.server";
