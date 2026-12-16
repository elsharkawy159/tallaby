import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as DB_SCHEMA from "@workspace/db/schema";
import { createIsolationWorld, type IsolationWorld } from "./isolation.fixtures";
import {
  deleteShippingRule,
  getShippingRulesSettings,
  listShippingRules,
  reorderShippingRules,
  saveShippingRule,
  saveShippingRulesSettings,
} from "./shipping-rules.server";
import { updateStoreShippingSettings } from "./server";
import { MAX_SHIPPING_RULES_PER_STORE, type ShippingRuleInput } from "../shipping/rules.dto";

/** Store shipping rules (ROADMAP.md F-150d): store-scoped, foreign ids dropped, capped, audited. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const rule = (over: Partial<ShippingRuleInput> = {}): ShippingRuleInput => ({
  enabled: true,
  conditions: [{ type: "item_count", min: 5, max: null }],
  action: { type: "add_fixed", amount: 20 },
  stopAfter: false,
  ...over,
});

describe.skipIf(!TEST_DATABASE_URL)("store shipping rules (integration)", () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4 });
  const db = drizzle(client, { schema: DB_SCHEMA });
  const opts = { q: db };
  let w: IsolationWorld;
  let ownCategory = "";
  let foreignCategory = "";
  let a2Category = "";

  beforeAll(async () => {
    w = await createIsolationWorld(db);
    const insertCategory = async (sellerId: string, storeId: string, name: string) => {
      const [row] = await db.insert(DB_SCHEMA.sellerProductCategories).values({ sellerId, storeId, name }).returning({ id: DB_SCHEMA.sellerProductCategories.id });
      return row!.id;
    };
    ownCategory = await insertCategory(w.a.sellerId, w.a.a1, "Sofas");
    a2Category = await insertCategory(w.a.sellerId, w.a.a2, "Sofas A2");
    foreignCategory = await insertCategory(w.b.sellerId, w.b.b1, "Sofas B");
  }, 60_000);
  afterAll(async () => {
    await w?.cleanup();
    await client.end();
  });

  it("rejects foreign store", async () => {
    expect(await saveShippingRule(w.b.sellerId, w.a.a1, null, rule(), opts)).toEqual({ ok: false, error: "store_not_found" });
    expect(await saveShippingRule(w.a.sellerId, w.b.b1, null, rule(), opts)).toEqual({ ok: false, error: "store_not_found" });
    expect(await listShippingRules(w.b.sellerId, w.a.a1, opts)).toEqual([]);
    expect(await reorderShippingRules(w.b.sellerId, w.a.a1, [], opts)).toEqual({ ok: false });
    expect(await saveShippingRulesSettings(w.b.sellerId, w.a.a1, { defaultWeightGrams: 500, minPrice: null, maxPrice: null }, opts)).toEqual({ ok: false });
  });

  it("creates, lists (with disabled) and audits a rule", async () => {
    const a = await saveShippingRule(w.a.sellerId, w.a.a1, null, rule({ nameAr: "كبيرة" }), opts);
    const b = await saveShippingRule(w.a.sellerId, w.a.a1, null, rule({ enabled: false }), opts);
    if (!a.ok || !b.ok) throw new Error("save failed");
    const list = await listShippingRules(w.a.sellerId, w.a.a1, opts);
    expect(list.map((r) => [r.id, r.position, r.enabled])).toEqual([
      [a.id, 0, true],
      [b.id, 1, false],
    ]);
    expect(list[0]!.name).toEqual({ ar: "كبيرة", en: null });
    const audit = await db
      .select()
      .from(DB_SCHEMA.storeSettingsAudit)
      .where(and(eq(DB_SCHEMA.storeSettingsAudit.storeId, w.a.a1), eq(DB_SCHEMA.storeSettingsAudit.action, "rule_created")));
    expect(audit.length).toBe(2);
    expect(audit[0]!.section).toBe("shipping");
  });

  it("rejects foreign rule id", async () => {
    const other = await saveShippingRule(w.b.sellerId, w.b.b1, null, rule(), opts);
    if (!other.ok) throw new Error("save failed");
    expect(await saveShippingRule(w.a.sellerId, w.a.a1, other.id, rule(), opts)).toEqual({ ok: false, error: "rule_not_found" });
    expect(await deleteShippingRule(w.a.sellerId, w.a.a1, other.id, opts)).toEqual({ ok: false });
    expect(await listShippingRules(w.b.sellerId, w.b.b1, opts)).toHaveLength(1);
  });

  it("drops foreign category ids", async () => {
    const res = await saveShippingRule(
      w.a.sellerId,
      w.a.a1,
      null,
      rule({ conditions: [{ type: "contains_category", ids: [ownCategory, a2Category, foreignCategory], mode: "any" }] }),
      opts,
    );
    if (!res.ok) throw new Error(res.error);
    const saved = (await listShippingRules(w.a.sellerId, w.a.a1, opts)).find((r) => r.id === res.id)!;
    expect(saved.conditions).toEqual([{ type: "contains_category", ids: [ownCategory], mode: "any" }]);

    // Every id foreign: the condition can never match, so the rule is refused.
    const none = await saveShippingRule(
      w.a.sellerId,
      w.a.a1,
      null,
      rule({ conditions: [{ type: "contains_category", ids: [foreignCategory], mode: "any" }] }),
      opts,
    );
    expect(none).toEqual({ ok: false, error: "invalid" });
  });

  it("reorder rejects partial list", async () => {
    const ids = (await listShippingRules(w.a.sellerId, w.a.a1, opts)).map((r) => r.id);
    expect(await reorderShippingRules(w.a.sellerId, w.a.a1, ids.slice(1), opts)).toEqual({ ok: false });
    expect(await reorderShippingRules(w.a.sellerId, w.a.a1, [...ids, ids[0]!], opts)).toEqual({ ok: false });
    const reversed = [...ids].reverse();
    expect(await reorderShippingRules(w.a.sellerId, w.a.a1, reversed, opts)).toEqual({ ok: true });
    expect((await listShippingRules(w.a.sellerId, w.a.a1, opts)).map((r) => r.id)).toEqual(reversed);
  });

  it("limit_reached at 21", async () => {
    const have = (await listShippingRules(w.a.sellerId, w.a.a2, opts)).length;
    for (let i = have; i < MAX_SHIPPING_RULES_PER_STORE; i++) {
      const res = await saveShippingRule(w.a.sellerId, w.a.a2, null, rule(), opts);
      expect(res.ok).toBe(true);
    }
    expect(await saveShippingRule(w.a.sellerId, w.a.a2, null, rule(), opts)).toEqual({ ok: false, error: "limit_reached" });
    // Editing an existing rule at the limit still works.
    const first = (await listShippingRules(w.a.sellerId, w.a.a2, opts))[0]!;
    expect((await saveShippingRule(w.a.sellerId, w.a.a2, first.id, rule({ enabled: false }), opts)).ok).toBe(true);
  });

  it("deletes an own rule", async () => {
    const before = await listShippingRules(w.a.sellerId, w.a.a1, opts);
    expect(await deleteShippingRule(w.a.sellerId, w.a.a1, before[0]!.id, opts)).toEqual({ ok: true });
    expect(await listShippingRules(w.a.sellerId, w.a.a1, opts)).toHaveLength(before.length - 1);
  });

  it("settings save keeps settings.shipping untouched", async () => {
    const own = { method: "own", handlingDays: 2, freeShippingOver: 750, otherPlaces: "tallaby_rates" };
    expect((await updateStoreShippingSettings(w.a.sellerId, w.a.sellerId, w.a.a1, own, db)).success).toBe(true);
    const [before] = await db.select({ settings: DB_SCHEMA.stores.settings }).from(DB_SCHEMA.stores).where(eq(DB_SCHEMA.stores.id, w.a.a1));

    expect(await getShippingRulesSettings(w.a.sellerId, w.a.a1, opts)).toEqual({ defaultWeightGrams: 1000, minPrice: null, maxPrice: null });
    const next = { defaultWeightGrams: 750, minPrice: 10, maxPrice: 200 };
    expect(await saveShippingRulesSettings(w.a.sellerId, w.a.a1, next, opts)).toEqual({ ok: true });
    expect(await getShippingRulesSettings(w.a.sellerId, w.a.a1, opts)).toEqual(next);

    const [after] = await db.select({ settings: DB_SCHEMA.stores.settings }).from(DB_SCHEMA.stores).where(eq(DB_SCHEMA.stores.id, w.a.a1));
    const b = before!.settings as Record<string, unknown>;
    const a = after!.settings as Record<string, unknown>;
    expect(a.shipping).toEqual(b.shipping);
    expect(a.shippingRules).toEqual(next);
    const { shippingRules: _r, ...restAfter } = a;
    const { shippingRules: _b, ...restBefore } = b;
    expect(restAfter).toEqual(restBefore);

    expect(await saveShippingRulesSettings(w.a.sellerId, w.a.a1, { defaultWeightGrams: 750, minPrice: 50, maxPrice: 10 }, opts)).toEqual({ ok: false });
  });
});
