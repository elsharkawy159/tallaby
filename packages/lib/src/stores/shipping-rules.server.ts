/**
 * Store shipping rules data (ROADMAP.md F-150d, spec
 * docs/superpowers/specs/2026-12-16-shipping-rules-design.md §5.1, §5.6).
 *
 * Every function first checks `stores.id = storeId AND stores.seller_id =
 * sellerId` (CLAUDE.md rule 5); rule rows are always filtered by `store_id`.
 * Ids inside conditions (categories, products, brands, zones) that are not
 * this store's are dropped before saving. Writes lock the store row, so the
 * 20-rule limit and positions hold under concurrent saves, and each write
 * records a `store_settings_audit` row in section `shipping`.
 * Store-level knobs live in `stores.settings.shippingRules` only: never in
 * `settings.shipping`, whose stored schema is strict.
 */
import {
  and,
  asc,
  db,
  eq,
  inArray,
  isNull,
  products,
  sellerProductBrands,
  sellerProductCategories,
  sql,
  storeSettingsAudit,
  storeShippingRules,
  storeShippingZones,
  stores,
} from "@workspace/db";
import {
  MAX_SHIPPING_RULES_PER_STORE,
  parseShippingRulesSettings,
  parseStoredRule,
  shippingRuleInputSchema,
  shippingRulesSettingsSchema,
  type ShippingRule,
  type ShippingRuleCondition,
  type ShippingRuleInput,
  type ShippingRulesSettings,
} from "../shipping/rules.dto";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

/** `q`: a Drizzle handle (tests, callers in a transaction); `actorId`: the session user, for the audit row. */
export type ShippingRulesOptions = { q?: Queryable; actorId?: string | null };

export type SaveShippingRuleResult =
  | { ok: true; id: string }
  | { ok: false; error: "store_not_found" | "rule_not_found" | "limit_reached" | "invalid" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ownStore = (sellerId: string, storeId: string) =>
  and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt));

class RuleError extends Error {
  constructor(readonly code: "store_not_found" | "rule_not_found" | "limit_reached" | "invalid") {
    super(code);
  }
}

async function readStore(q: Queryable, sellerId: string, storeId: string) {
  if (!UUID_RE.test(sellerId) || !UUID_RE.test(storeId)) return null;
  const [row] = await q.select({ settings: stores.settings }).from(stores).where(ownStore(sellerId, storeId)).limit(1);
  return row ?? null;
}

/** Locks this seller's active store for a write; null for a foreign, deleted or archived store. */
async function lockStore(tx: Tx, sellerId: string, storeId: string) {
  if (!UUID_RE.test(sellerId) || !UUID_RE.test(storeId)) return null;
  const [row] = await tx
    .select({ settings: stores.settings, status: stores.status })
    .from(stores)
    .where(ownStore(sellerId, storeId))
    .for("update");
  return row && row.status === "active" ? row : null;
}

async function ruleRows(q: Queryable, storeId: string) {
  return q
    .select()
    .from(storeShippingRules)
    .where(eq(storeShippingRules.storeId, storeId))
    .orderBy(asc(storeShippingRules.position), asc(storeShippingRules.createdAt));
}

/** Every rule of the store, disabled ones included, in order. Empty for a foreign store. */
export async function listShippingRules(
  sellerId: string,
  storeId: string,
  { q = db }: ShippingRulesOptions = {},
): Promise<ShippingRule[]> {
  if (!(await readStore(q, sellerId, storeId))) return [];
  const rows = await ruleRows(q, storeId);
  return rows.flatMap((row) => parseStoredRule(row) ?? []);
}

/** Keeps only the ids (categories, brands, products, zones) that belong to this store, in their given order. */
async function keepOwnIds(tx: Tx, storeId: string, conditions: ShippingRuleCondition[]): Promise<ShippingRuleCondition[]> {
  const byType = {
    contains_category: [sellerProductCategories.id, sellerProductCategories.storeId, sellerProductCategories],
    contains_brand: [sellerProductBrands.id, sellerProductBrands.storeId, sellerProductBrands],
    contains_product: [products.id, products.storeId, products],
    zone: [storeShippingZones.id, storeShippingZones.storeId, storeShippingZones],
  } as const;
  const out: ShippingRuleCondition[] = [];
  for (const c of conditions) {
    if (c.type === "contains_category" || c.type === "contains_brand" || c.type === "contains_product" || c.type === "zone") {
      // Postgres returns lowercase uuids: compare and store lowercase, each once.
      const wanted = [...new Set((c.type === "zone" ? c.zoneIds : c.ids).map((id) => id.toLowerCase()))];
      const [idCol, storeCol, table] = byType[c.type];
      const found = await tx
        .select({ id: idCol })
        .from(table)
        .where(and(eq(storeCol, storeId), inArray(idCol, wanted)));
      const own = new Set(found.map((r) => r.id));
      const kept = wanted.filter((id) => own.has(id));
      // A condition whose ids are all foreign could never match: refuse rather than save a dead (or, dropped, a too-wide) rule.
      if (kept.length === 0) throw new RuleError("invalid");
      out.push(c.type === "zone" ? { ...c, zoneIds: kept } : { ...c, ids: kept });
    } else {
      out.push(c);
    }
  }
  return out;
}

const nameOf = (input: ShippingRuleInput) => ({
  ...(input.nameAr ? { ar: input.nameAr } : {}),
  ...(input.nameEn ? { en: input.nameEn } : {}),
});

/**
 * Creates (`ruleId` null, placed last) or updates one rule. Foreign
 * category / brand / product / zone ids are dropped; a condition left with
 * none is `invalid`.
 */
export async function saveShippingRule(
  sellerId: string,
  storeId: string,
  rawRuleId: string | null,
  input: ShippingRuleInput,
  { q = db, actorId = null }: ShippingRulesOptions = {},
): Promise<SaveShippingRuleResult> {
  const parsed = shippingRuleInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  if (rawRuleId !== null && !UUID_RE.test(rawRuleId)) return { ok: false, error: "rule_not_found" };
  // Postgres returns lowercase uuids; compare lowercase.
  const ruleId = rawRuleId === null ? null : rawRuleId.toLowerCase();
  const rule = parsed.data;
  try {
    const id = await q.transaction(async (tx) => {
      if (!(await lockStore(tx, sellerId, storeId))) throw new RuleError("store_not_found");
      const existing = await tx
        .select({ id: storeShippingRules.id, position: storeShippingRules.position })
        .from(storeShippingRules)
        .where(eq(storeShippingRules.storeId, storeId));
      if (ruleId !== null && !existing.some((r) => r.id === ruleId)) throw new RuleError("rule_not_found");
      if (ruleId === null && existing.length >= MAX_SHIPPING_RULES_PER_STORE) throw new RuleError("limit_reached");
      const values = {
        name: nameOf(rule),
        enabled: rule.enabled,
        conditions: await keepOwnIds(tx, storeId, rule.conditions),
        action: rule.action,
        stopAfter: rule.stopAfter,
      };
      const [row] =
        ruleId === null
          ? await tx
              .insert(storeShippingRules)
              .values({
                sellerId,
                storeId,
                position: existing.reduce((max, r) => Math.max(max, r.position), -1) + 1,
                ...values,
              })
              .returning({ id: storeShippingRules.id })
          : await tx
              .update(storeShippingRules)
              .set({ ...values, updatedAt: sql`now()` })
              .where(and(eq(storeShippingRules.id, ruleId), eq(storeShippingRules.storeId, storeId)))
              .returning({ id: storeShippingRules.id });
      await tx.insert(storeSettingsAudit).values({
        storeId,
        sellerId,
        actorId,
        section: "shipping",
        action: ruleId === null ? "rule_created" : "rule_updated",
        changes: { ruleId: row!.id, ...values },
      });
      return row!.id;
    });
    return { ok: true, id };
  } catch (error) {
    if (error instanceof RuleError) return { ok: false, error: error.code };
    throw error;
  }
}

/** Deletes one rule of the store. */
export async function deleteShippingRule(
  sellerId: string,
  storeId: string,
  rawRuleId: string,
  { q = db, actorId = null }: ShippingRulesOptions = {},
): Promise<{ ok: boolean }> {
  if (!UUID_RE.test(rawRuleId)) return { ok: false };
  const ruleId = rawRuleId.toLowerCase();
  return q.transaction(async (tx) => {
    if (!(await lockStore(tx, sellerId, storeId))) return { ok: false };
    const [gone] = await tx
      .delete(storeShippingRules)
      .where(and(eq(storeShippingRules.id, ruleId), eq(storeShippingRules.storeId, storeId)))
      .returning({ id: storeShippingRules.id, name: storeShippingRules.name, action: storeShippingRules.action });
    if (!gone) return { ok: false };
    await tx.insert(storeSettingsAudit).values({
      storeId,
      sellerId,
      actorId,
      section: "shipping",
      action: "rule_deleted",
      changes: { ruleId, name: gone.name, action: gone.action },
    });
    return { ok: true };
  });
}

/** Sets the order; `orderedIds` must be exactly the store's rules, each once. */
export async function reorderShippingRules(
  sellerId: string,
  storeId: string,
  ids: string[],
  { q = db, actorId = null }: ShippingRulesOptions = {},
): Promise<{ ok: boolean }> {
  if (!Array.isArray(ids) || ids.length > MAX_SHIPPING_RULES_PER_STORE) return { ok: false };
  if (!ids.every((id) => typeof id === "string" && UUID_RE.test(id))) return { ok: false };
  // Postgres returns lowercase uuids; compare (and audit) lowercase.
  const orderedIds = ids.map((id) => id.toLowerCase());
  if (new Set(orderedIds).size !== orderedIds.length) return { ok: false };
  return q.transaction(async (tx) => {
    if (!(await lockStore(tx, sellerId, storeId))) return { ok: false };
    const rows = await tx
      .select({ id: storeShippingRules.id })
      .from(storeShippingRules)
      .where(eq(storeShippingRules.storeId, storeId));
    const own = new Set(rows.map((r) => r.id));
    if (own.size !== orderedIds.length || !orderedIds.every((id) => own.has(id))) return { ok: false };
    for (const [position, id] of orderedIds.entries()) {
      await tx
        .update(storeShippingRules)
        .set({ position, updatedAt: sql`now()` })
        .where(and(eq(storeShippingRules.id, id), eq(storeShippingRules.storeId, storeId)));
    }
    await tx.insert(storeSettingsAudit).values({
      storeId,
      sellerId,
      actorId,
      section: "shipping",
      action: "rules_reordered",
      changes: { order: orderedIds },
    });
    return { ok: true };
  });
}

/** `stores.settings.shippingRules`, with defaults (also for a foreign store). */
export async function getShippingRulesSettings(
  sellerId: string,
  storeId: string,
  { q = db }: ShippingRulesOptions = {},
): Promise<ShippingRulesSettings> {
  const store = await readStore(q, sellerId, storeId);
  return parseShippingRulesSettings((store?.settings as Record<string, unknown> | null)?.shippingRules);
}

/** Writes only the `shippingRules` key (jsonb_set), leaving `settings.shipping` and every other key as they are. */
export async function saveShippingRulesSettings(
  sellerId: string,
  storeId: string,
  input: ShippingRulesSettings,
  { q = db, actorId = null }: ShippingRulesOptions = {},
): Promise<{ ok: boolean }> {
  const parsed = shippingRulesSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const next = parsed.data;
  return q.transaction(async (tx) => {
    const store = await lockStore(tx, sellerId, storeId);
    if (!store) return { ok: false };
    const before = parseShippingRulesSettings((store.settings as Record<string, unknown> | null)?.shippingRules);
    await tx
      .update(stores)
      .set({
        settings: sql`jsonb_set(coalesce(${stores.settings}, '{}'::jsonb), '{shippingRules}', ${JSON.stringify(next)}::jsonb, true)`,
        updatedAt: sql`now()`,
      })
      .where(ownStore(sellerId, storeId));
    await tx.insert(storeSettingsAudit).values({
      storeId,
      sellerId,
      actorId,
      section: "shipping",
      action: "rules_settings_updated",
      changes: { before, after: next },
    });
    return { ok: true };
  });
}
