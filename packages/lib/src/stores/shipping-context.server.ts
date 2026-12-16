/**
 * Customer-side store shipping loader, kept out of `./server` so checkout
 * (`orders/place-order.ts`) can read a store's zones without pulling in the
 * store builder modules. Re-exported from `./server`. Never cached (rule 8).
 */
import { and, asc, db, eq, storeShippingRules, storeShippingZones, stores } from "@workspace/db";
import {
  parseShippingRulesSettings,
  parseStoredRule,
  type ShippingRule,
  type ShippingRulesSettings,
} from "../shipping/rules.dto";
import { parseStoreShipping, type StoreShippingSettings, type ZoneForQuote } from "../shipping/store-zones";
import { parseStoreCurrency, type StoreCurrency } from "../utils/formatPrice";

type Queryable = Parameters<Parameters<typeof db.transaction>[0]>[0] | typeof db;

export type StoreShippingZone = ZoneForQuote;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A zone row as the quote reads it; legacy governorates-only rows become `EG/<g>` places. */
export function toShippingZone(row: typeof storeShippingZones.$inferSelect): StoreShippingZone {
  const name = (row.name ?? {}) as { ar?: string; en?: string };
  return {
    id: row.id,
    nameAr: name.ar ?? "",
    nameEn: name.en ?? null,
    places: row.places.length ? row.places : row.governorates.map((g) => `EG/${g}`),
    price: Number(row.price),
    freeOver: row.freeOver === null ? null : Number(row.freeOver),
    deliveryDaysMin: row.deliveryDaysMin,
    deliveryDaysMax: row.deliveryDaysMax,
    codEnabled: row.codEnabled,
    enabled: row.enabled,
  };
}

export type StorefrontShippingContext = {
  settings: StoreShippingSettings;
  zones: StoreShippingZone[];
  currency: StoreCurrency;
  /** Enabled rules in order (F-150); empty until 0214 is applied. */
  rules: ShippingRule[];
  rulesSettings: ShippingRulesSettings;
};

let missingRulesTableLogged = false;

function pgErrorCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.cause?.code ?? e?.code;
}

/** The store's enabled shipping rules in order. A missing table (0214 not applied) reads as none. */
async function loadEnabledRules(storeId: string, q: Queryable): Promise<ShippingRule[]> {
  try {
    const rows = await q
      .select()
      .from(storeShippingRules)
      .where(and(eq(storeShippingRules.storeId, storeId), eq(storeShippingRules.enabled, true)))
      .orderBy(asc(storeShippingRules.position), asc(storeShippingRules.createdAt));
    // A row the schemas reject is skipped, never applied.
    return rows.map(parseStoredRule).filter((rule): rule is ShippingRule => rule !== null);
  } catch (error) {
    if (pgErrorCode(error) !== "42P01") throw error;
    if (!missingRulesTableLogged) {
      missingRulesTableLogged = true;
      console.warn("[shipping-rules] store_shipping_rules is missing (0214 not applied); quoting without rules");
    }
    return [];
  }
}

/**
 * The store's shipping settings, enabled zones and rules by store id alone. The
 * caller passes a server-trusted id (the cart's store, or the request host's).
 */
export async function getStorefrontShippingContext(
  storeId: string,
  q: Queryable = db,
): Promise<StorefrontShippingContext | null> {
  if (!UUID_RE.test(storeId)) return null;
  const [store] = await q.select({ settings: stores.settings }).from(stores).where(eq(stores.id, storeId)).limit(1);
  if (!store) return null;
  const rows = await q
    .select()
    .from(storeShippingZones)
    .where(and(eq(storeShippingZones.storeId, storeId), eq(storeShippingZones.enabled, true)))
    .orderBy(asc(storeShippingZones.sortOrder), asc(storeShippingZones.createdAt));
  const rules = await loadEnabledRules(storeId, q);
  const settings = store.settings as Record<string, unknown> | null;
  return {
    settings: parseStoreShipping(settings?.shipping),
    zones: rows.map(toShippingZone),
    currency: parseStoreCurrency(store.settings).currency,
    rules,
    rulesSettings: parseShippingRulesSettings(settings?.shippingRules),
  };
}
