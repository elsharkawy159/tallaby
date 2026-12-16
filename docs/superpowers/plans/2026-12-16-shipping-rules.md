# Shipping rules (F-150) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sellers add ordered "if … then …" rules on top of their zone delivery prices (item count, weight, order amount, category / product / brand, zone, cash on delivery), with product + variant weight, a store default weight, price limits, a "Try a cart" tester, a cart-page estimate, and a seller "Free delivery" coupon.

**Architecture:** A pure evaluator in `packages/lib/src/shipping` (`rules.dto.ts`, `rules.lib.ts`, `weight.lib.ts`) runs after the zone price inside `resolveStorefrontShipping`, so checkout preview, `placeOrderFromCart` and manual orders share it and the server stays the source of truth. Rules live in a new server-only table `store_shipping_rules`; store-level knobs live in `stores.settings.shippingRules`. Zero rules ⇒ identical to today.

**Tech Stack:** TypeScript, Next.js 16.5.1 (dashboard, ecommerce), Drizzle + Postgres (Supabase), zod, vitest, next-intl.

**Spec:** `docs/superpowers/specs/2026-12-16-shipping-rules-design.md` (read it first; section refs below are to it).

## Global Constraints

- CLAUDE.md rules apply; especially: rule 5 (every query checks the store belongs to the session seller; explicit `storeId`; never trust client ids), rule 6 (hand-written idempotent migration `0214`, mirror in `schema.ts`/`relations.ts`, no `drizzle-kit generate`, RLS on with no policies), rule 7 (money in integer piastres, stored `numeric(10,2)`), rule 8 (shipping context stays **uncached**), rule 13 (every string in `ar.json` and `en.json`, Arabic default), rule 14 (file split `*.server.ts`, `*.lib.ts`, `*.client.tsx`, `*.dto.ts`, `*.types.ts`; never add to `apps/dashboard/actions/products.ts`), rule 15 (lint, typecheck, test), rule 16/23 (commit only your own files by path on `main`; never `git add -A`).
- Copy: short, plain words (memory: simple-clear-copy); Arabic says "Drag & Drop", never «السحب والإفلات»; never "Shopify"; never say only Bosta.
- Max **20** rules per store; max **10** conditions per rule; exactly **one** action.
- Default weight **1000 g** when `settings.shippingRules.defaultWeightGrams` is absent.
- Rule amounts, `minPrice`, `maxPrice` are in the **store's currency** (same unit as zone prices).
- Rules apply only when the quote is `kind: "zone"`; never on `tallaby_rates`, `not_covered`, `outside_egypt`, or `settings.method = "tallaby"`.
- `free_over` stays a zero price (no discount line) and wins over rules; existing waivers unchanged (largest wins).
- Units: kg ×1000, g ×1, lb ×453.592, oz ×28.3495 → integer grams (round half-up).
- Digital items (`product_type = 'digital'`) never count toward items, weight or category matching.
- Settings key is `stores.settings.shippingRules` — **never** add keys to `stores.settings.shipping` (its stored schema is `.strict()` and resets to defaults on unknown keys).

## Review Focus

1. **Store with zero rules after deploy:** every existing quote, place-order and manual-order test passes unchanged and order `shipping_cost` / `metadata.storeShipping` keep today's values (new keys only added when rules exist). → Task 3 test `zero rules keeps today's quote`.
2. **Rule referencing a deleted category / product / brand:** it silently stops matching; checkout never errors. → Task 2 test `unknown ids never match`.
3. **Cart mixes digital and physical items, or every physical item has no weight:** digital ignored; missing weights use the default weight. → Task 2 tests `digital lines ignored`, `default weight fills missing`.
4. **Negative and stacking results:** `add_fixed` negative, `add_percent_shipping` −100, then clamp — the price never goes below 0 and never above `maxPrice`; `free` stops later rules. → Task 2 tests `never below zero`, `free stops`, `clamp max`.
5. **Store id spoofing in dashboard actions** (another seller's `storeId`, rule id of another store, category ids of another store): refused / ignored. → Task 4 tests `rejects foreign store`, `rejects foreign rule id`, `drops foreign category ids`.

---

### Task 1: Migration 0214 and Drizzle schema

**Files:**
- Create: `packages/db/migrations/0214_store_shipping_rules.sql`
- Modify: `packages/db/src/drizzle/schema.ts`, `packages/db/src/drizzle/relations.ts`, `CLAUDE.md` (rule 6: next free `0215`, one note for 0214), `ROADMAP.md` (§4 F-150 feature block with tasks F-150a…h after F-149, §6 checklist lines, §7 log entry)

**Interfaces:**
- Produces: Drizzle table `storeShippingRules` (`id`, `sellerId`, `storeId`, `name` jsonb, `enabled`, `position`, `conditions` jsonb, `action` jsonb, `stopAfter`, `createdAt`, `updatedAt`) exported from `@workspace/db`; `productVariants.weightGrams: integer | null`.

- [ ] **Step 1:** Write the SQL: `CREATE TABLE IF NOT EXISTS public.store_shipping_rules` with FKs `seller_id → sellers(id) ON DELETE CASCADE`, `store_id → stores(id) ON DELETE CASCADE`, `name jsonb NOT NULL DEFAULT '{}'`, `enabled boolean NOT NULL DEFAULT true`, `position integer NOT NULL DEFAULT 0`, `conditions jsonb NOT NULL DEFAULT '[]'`, `action jsonb NOT NULL`, `stop_after boolean NOT NULL DEFAULT false`, timestamps `timestamptz NOT NULL DEFAULT now()`; guarded CHECKs `jsonb_typeof(conditions) = 'array'`, `jsonb_typeof(action) = 'object'`, `jsonb_typeof(name) = 'object'`; index `store_shipping_rules_store_idx (store_id, position)`; `ENABLE ROW LEVEL SECURITY` (no policies); BEFORE INSERT/UPDATE guard trigger raising unless `seller_id = (SELECT seller_id FROM stores WHERE id = NEW.store_id)`; `ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS weight_grams integer` + guarded CHECK `weight_grams IS NULL OR (weight_grams > 0 AND weight_grams <= 1000000)`. Header comment: additive, no row changes, apply on staging then production with owner approval **before** deploying (Drizzle selects every `product_variants` column). Follow the style of `0212_store_staff.sql`.
- [ ] **Step 2:** Mirror in `schema.ts` (next to `storeShippingZones` ~3229) and `relations.ts`.
- [ ] **Step 3:** Run `pnpm --filter @workspace/db typecheck` → passes. If `TEST_DATABASE_URL` is set, apply the SQL twice to the test DB → second run is a no-op.
- [ ] **Step 4:** Update CLAUDE.md rule 6 (next free `0215`; 0214 note: not applied anywhere, additive, apply before deploy) and ROADMAP.md (F-150 block, §6, §7). Commit by path: `feat(db): store_shipping_rules and variant weight (0214, F-150a)`.

---

### Task 2: Pure rules engine, weight helper, lb fix

**Files:**
- Create: `packages/lib/src/shipping/weight.lib.ts`, `packages/lib/src/shipping/rules.dto.ts`, `packages/lib/src/shipping/rules.lib.ts`
- Modify: `packages/lib/src/shipping/shipping.lib.ts` (`itemWeightToGrams` uses `weightToGrams`, keeping its `DEFAULT_ITEM_WEIGHT_GRAMS` fallback — fixes lb read as kg)
- Test: `packages/lib/src/shipping/weight.lib.test.ts`, `packages/lib/src/shipping/rules.lib.test.ts`, `rules.dto.test.ts`

**Interfaces (produces):**
```ts
// weight.lib.ts
export function weightToGrams(weight: unknown, unit: unknown): number | null; // null if missing/≤0/NaN; unit default "kg"

// rules.dto.ts
export const MAX_SHIPPING_RULES_PER_STORE = 20;
export const MAX_RULE_CONDITIONS = 10;
export const DEFAULT_WEIGHT_GRAMS = 1000;
type Range = { min: number | null; max: number | null }; // at least one non-null, min ≤ max
export type ShippingRuleCondition =
  | ({ type: "item_count" } & Range)               // ints ≥ 0
  | ({ type: "total_weight" } & Range)             // grams, ints ≥ 0
  | ({ type: "subtotal" } & Range)                 // money ≥ 0, piastre precision
  | { type: "contains_category" | "contains_product" | "contains_brand"; ids: string[]; mode: "any" | "all" | "only" } // 1–50 uuids
  | { type: "zone"; zoneIds: string[] }            // 1–30 uuids
  | { type: "payment_cod" };
export type ShippingRuleAction =
  | { type: "add_fixed"; amount: number }                    // −10_000…10_000
  | { type: "add_percent_shipping"; percent: number }        // −100…500
  | { type: "add_percent_subtotal"; percent: number }        // 0…100
  | { type: "per_unit_over"; unit: "item" | "kg"; over: number; amount: number; scope: "cart" | "matching" } // over ≥ 0, amount 0…10_000
  | { type: "set_price"; amount: number }                    // 0…10_000
  | { type: "free" };
export const shippingRuleConditionSchema, shippingRuleActionSchema; // zod discriminated unions, .strict()
export const shippingRuleInputSchema; // { nameAr?: string≤60, nameEn?: string≤60, enabled: boolean, conditions: Condition[] (0–10, at most one of each range type), action, stopAfter: boolean }
export type ShippingRuleInput = z.output<typeof shippingRuleInputSchema>;
export type ShippingRule = Omit<ShippingRuleInput, "nameAr" | "nameEn"> & { id: string; position: number; name: { ar: string | null; en: string | null } };
export const shippingRulesSettingsSchema; // { defaultWeightGrams: int 1…1_000_000, minPrice: money|null, maxPrice: money|null }, .strict(), min ≤ max
export type ShippingRulesSettings = z.output<typeof shippingRulesSettingsSchema>;
export function parseShippingRulesSettings(raw: unknown): ShippingRulesSettings; // invalid/absent → { defaultWeightGrams: 1000, minPrice: null, maxPrice: null }
export function parseStoredRule(row: { id; position; enabled; name; conditions; action; stopAfter }): ShippingRule | null; // invalid stored JSON → null (skipped)

// rules.lib.ts
export type RuleCartLine = { productId: string; quantity: number; unitPrice: number; categoryChain: string[]; brandId: string | null; weightGrams: number | null; digital: boolean };
export type RuleContext = { lines: RuleCartLine[]; subtotal: number; zoneId: string; paymentMethod: "cod" | "other" | null; defaultWeightGrams: number };
export type AppliedRule = { ruleId: string; deltaPiastres: number };
export type RulesResult = { amountPiastres: number; applied: AppliedRule[]; clamped: "min" | "max" | null };
export function evaluateShippingRules(basePiastres: number, rules: ShippingRule[], ctx: RuleContext, limits: Pick<ShippingRulesSettings, "minPrice" | "maxPrice">): RulesResult;
export function ruleUsesWeight(rule: Pick<ShippingRule, "conditions" | "action">): boolean; // total_weight condition or per_unit_over unit kg
export function storeRequiresWeight(rules: Pick<ShippingRule, "enabled" | "conditions" | "action">[]): boolean;
export function cartTotals(ctx: RuleContext): { items: number; grams: number }; // physical lines only
```
Semantics (spec §5.2–5.4): rules in `position` order; skip disabled; all conditions must match (empty = always). `contains_*`: `any` = some physical line matches one id; `all` = every id is present in some line; `only` = every physical line matches some id. Category match = `line.categoryChain` (the item's store category plus its ancestors) contains an id. `payment_cod` matches only when `paymentMethod === "cod"`. `per_unit_over` units = item count or `grams / 1000`; delta = `amount × ceil(units − over)` when units > over; `scope: "matching"` counts only lines matching the rule's `contains_*` conditions (all lines if it has none). Running price never below 0 after each step. `free` sets 0 and stops; `stopAfter` stops after applying. Clamp after all rules: `< minPrice` → min (`clamped: "min"`), `> maxPrice` → max. Percent results round half-up to the piastre. `deltaPiastres` = price after − price before for that rule.

- [ ] **Step 1: Write failing tests** in `weight.lib.test.ts`: `weightToGrams(2,"kg") === 2000`, `(500,"g") === 500`, `(1,"lb") === 454`, `(16,"oz") === 454`, `("1.5", undefined) === 1500`, `(0,"kg") === null`, `(null,"kg") === null`. In `rules.lib.test.ts` (base 3000 piastres = EGP 30 unless noted):
  - `item ≥ 5 adds 20`: 6 items, rule `{item_count min 5}` → `add_fixed 20` ⇒ 5000; applied `[{deltaPiastres: 2000}]`.
  - `percent of shipping`: `add_percent_shipping 10` ⇒ 3300.
  - `percent of subtotal rounds half-up`: subtotal 333.35, `add_percent_subtotal 1` ⇒ 3000 + 333 (3.3335 → 333 piastres).
  - `per extra kg`: 3 lines totalling 5.2 kg, `per_unit_over kg over 3 amount 10` ⇒ 3000 + 3×1000.
  - `matching scope`: category rule `contains_category [C] any` + `per_unit_over item over 0 amount 5 scope matching`, 2 C items + 3 other ⇒ +1000.
  - `category covers sub-categories`: line chain `[child, parent]`, rule on parent ⇒ matches.
  - `only / all modes` (one test each).
  - `unknown ids never match`.
  - `digital lines ignored` (count, weight, category).
  - `default weight fills missing`: 2 lines with `weightGrams: null`, qty 1 each, default 1000 ⇒ total 2000 g.
  - `payment_cod`: matches `"cod"`, not `"other"` nor `null`.
  - `zone condition`.
  - `never below zero`: `add_fixed −50` ⇒ 0.
  - `free stops`: `free` then `add_fixed 20` ⇒ 0, one applied entry.
  - `stopAfter stops`.
  - `set_price then clamp max`: `set_price 100`, `maxPrice 60` ⇒ 6000, `clamped: "max"`.
  - `clamp min`.
  - `disabled rule skipped`.
  - `no rules returns base`: `{amountPiastres: 3000, applied: [], clamped: null}` when limits null.
  - `storeRequiresWeight` true for a kg rule, false when that rule is disabled.
  In `rules.dto.test.ts`: rejects 11 conditions, two `item_count` conditions, `min > max`, `percent 600`, non-uuid ids, unknown keys; `parseShippingRulesSettings({})` returns defaults; `parseShippingRulesSettings({defaultWeightGrams: 0})` returns defaults.
- [ ] **Step 2:** Run `pnpm --filter @workspace/lib exec vitest run src/shipping/weight.lib.test.ts src/shipping/rules.lib.test.ts src/shipping/rules.dto.test.ts` → FAIL (modules missing).
- [ ] **Step 3:** Implement the three files; switch `itemWeightToGrams` in `shipping.lib.ts` to `weightToGrams(...) ?? DEFAULT_ITEM_WEIGHT_GRAMS`. Export the new modules from `packages/lib` the same way `store-zones`/`store-quote` are exported (check `package.json` `exports`).
- [ ] **Step 4:** Run the three test files plus `src/shipping/shipping.lib.test.ts` and `store-quote.test.ts` → PASS (if a shipping.lib test encodes lb-as-kg, update it and say so in the commit).
- [ ] **Step 5:** Commit: `feat(shipping): rules engine and weight helper (F-150b)`.

---

### Task 3: Rules in the quote, checkout and orders

**Files:**
- Create: `packages/lib/src/shipping/rule-cart.server.ts`
- Modify: `packages/lib/src/stores/shipping-context.server.ts`, `packages/lib/src/shipping/store-quote.ts`, `packages/lib/src/orders/place-order.ts` (~521–605 quote, ~909 payment method, ~1033–1062 snapshot), `packages/lib/src/orders/manual-order.server.ts` (~166), `apps/ecommerce/lib/shipping.server.ts`, the ecommerce checkout action/summary that re-quotes (`apps/ecommerce/actions/checkout.ts` ~194, ~303) so a payment-method change re-quotes when the context has a `payment_cod` rule
- Test: `packages/lib/src/shipping/store-quote.test.ts` (extend), `packages/lib/src/orders/place-order-storefront-shipping.integration.test.ts` (extend), `apps/ecommerce/lib/shipping.server.test.ts` (extend)

**Interfaces:**
- Consumes (Task 2): `evaluateShippingRules`, `parseStoredRule`, `parseShippingRulesSettings`, `RuleCartLine`, `ShippingRule`, `ShippingRulesSettings`, `weightToGrams`. (Task 1): `storeShippingRules`, `productVariants.weightGrams`.
- Produces:
```ts
// shipping-context.server.ts — return type gains:
{ ...; rules: ShippingRule[]; rulesSettings: ShippingRulesSettings }
// enabled rules only, ordered by position, createdAt; a missing table (42P01) → rules: [] (log once, never throw)

// rule-cart.server.ts
export async function loadRuleCartLines(
  storeId: string,
  items: { productId: string; variantId: string | null; quantity: number; unitPrice: number }[],
  q?: Queryable,
): Promise<RuleCartLine[]>;
// ONE products⋈variants query filtered by product ids AND products.store_id = storeId (foreign ids dropped),
// weight = variant.weightGrams ?? weightToGrams(product.dimensions.weight, .weightUnit),
// categoryChain via loadCategoryChains(sellerCategoryIds) from store-sites/category-tree.server.ts,
// brandId = products.sellerBrandId, digital = productType === 'digital'

// store-quote.ts — resolveStorefrontShipping input gains optional:
rules?: { list: ShippingRule[]; settings: ShippingRulesSettings; lines: RuleCartLine[]; paymentMethod: "cod" | "other" | null };
// zone result gains: basePrice: number; rules: AppliedRule[]; clamped: "min" | "max" | null
// resolveStoreOrderShipping context type gains optional rules + rulesSettings and passes them through.
```
Order in the `found` branch: `quoteZone` as today; if `free` ⇒ 0, `rules: []`; else `evaluateShippingRules(toPiastres(zone.price), …)` with `zoneId: zone.id`; `shippingCost = amountPiastres / 100`; `free = amountPiastres === 0 && applied.length > 0 ? false : free` (a rule-made 0 is not "free over"). When `input.rules` is absent or `list` empty ⇒ exactly today's object plus `basePrice = zone.price`, `rules: []`, `clamped: null`.

- [ ] **Step 1: Failing tests.** `store-quote.test.ts`: `zero rules keeps today's quote` (deep-equal today's fields); `rule adds to zone price`; `free_over wins over rules` (subtotal ≥ freeOver with an add rule ⇒ 0, `rules: []`); `rules ignored on tallaby_rates`. Integration (`place-order-storefront-shipping`, needs `TEST_DATABASE_URL`): store with zone 30 + rule `item_count min 5 → add_fixed 20`, cart of 6 ⇒ `orders.shipping_cost = 50.00` and `metadata.storeShipping.rules[0].deltaPiastres = 2000`; same cart of 2 ⇒ 30.00 and **no** `rules` key change vs today's snapshot shape except `rules: []`; COD rule applies only when the order's final method is cash on delivery; a product of another store in the rule's ids never matches.
- [ ] **Step 2:** Run them → FAIL.
- [ ] **Step 3:** Implement. In `placeOrderFromCart`, resolve the final payment method (incl. admin overrides) before the store quote, or compute the `"cod" | "other"` flag early from the same inputs; call `loadRuleCartLines` only when `context.rules.length > 0`. Snapshot adds `basePiastres`, `rules: applied.map(({ruleId, deltaPiastres}) => ({id: ruleId, deltaPiastres}))`, `clamped`. Manual orders and `getStorefrontShippingQuote` pass `paymentMethod` when known, else `null`.
- [ ] **Step 4:** Run `pnpm --filter @workspace/lib test` and `pnpm --filter ecommerce test` → PASS (all existing shipping and order tests unchanged).
- [ ] **Step 5:** Commit: `feat(shipping): apply store rules at checkout and on orders (F-150c)`.

---

### Task 4: Rules data and dashboard actions

**Files:**
- Create: `packages/lib/src/stores/shipping-rules.server.ts`, `apps/dashboard/app/[locale]/(main)/stores/[storeId]/shipping/rules.server.ts` (server actions), `apps/dashboard/app/[locale]/(main)/stores/[storeId]/shipping/rule-templates.lib.ts`
- Test: `packages/lib/src/stores/shipping-rules.integration.test.ts`, `apps/dashboard/lib/shipping/shipping-actions.staff.test.ts` (extend), `rule-templates.lib.test.ts`

**Interfaces:**
- Consumes (Task 2): schemas and types.
- Produces:
```ts
// shipping-rules.server.ts — every fn first checks stores.id = storeId AND stores.seller_id = sellerId
export async function listShippingRules(sellerId: string, storeId: string): Promise<ShippingRule[]>; // all, incl. disabled
export async function saveShippingRule(sellerId: string, storeId: string, ruleId: string | null, input: ShippingRuleInput): Promise<{ ok: true; id: string } | { ok: false; error: "store_not_found" | "rule_not_found" | "limit_reached" | "invalid" }>;
// drops category/brand/product/zone ids not belonging to this store before saving; new rule gets position = max+1
export async function deleteShippingRule(sellerId: string, storeId: string, ruleId: string): Promise<{ ok: boolean }>;
export async function reorderShippingRules(sellerId: string, storeId: string, orderedIds: string[]): Promise<{ ok: boolean }>; // ids must be exactly the store's rules
export async function getShippingRulesSettings(sellerId: string, storeId: string): Promise<ShippingRulesSettings>;
export async function saveShippingRulesSettings(sellerId: string, storeId: string, input: ShippingRulesSettings): Promise<{ ok: boolean }>; // jsonb_set(settings,'{shippingRules}',…) only
// each write records store_settings_audit section 'shipping' like saveShippingZone does

// rule-templates.lib.ts
export const RULE_TEMPLATES: readonly { key: "big_orders" | "heavy_orders" | "bulky_category" | "free_over_amount" | "cod_fee"; build(input?: { categoryIds?: string[] }): ShippingRuleInput }[];
// big_orders: item_count min 5 → add_fixed 20; heavy_orders: per_unit_over kg over 3 amount 10 scope cart;
// bulky_category: contains_category any → per_unit_over item over 0 amount 15 scope matching; free_over_amount: subtotal min 1000 → free; cod_fee: payment_cod → add_fixed 10
```
Server actions in `rules.server.ts` mirror `shipping.server.ts`: same session/staff permission check as `saveShippingZone`, explicit `storeId`, zod parse, call the lib, `revalidatePath` of the delivery page.

- [ ] **Step 1: Failing tests.** Integration: `rejects foreign store`, `rejects foreign rule id`, `drops foreign category ids`, `limit_reached at 21`, `reorder rejects partial list`, `settings save keeps settings.shipping untouched`. Staff test: a staff role without delivery permission is refused for each action. Templates: each `build()` passes `shippingRuleInputSchema`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** `pnpm --filter @workspace/lib test`, `pnpm --filter dashboard test` → PASS.
- [ ] **Step 5:** Commit: `feat(shipping): store shipping rules data and actions (F-150d)`.

---

### Task 5: Delivery page Rules UI, tester, limits, default weight

**Files:**
- Create in `apps/dashboard/app/[locale]/(main)/stores/[storeId]/shipping/`: `rules.client.tsx` (card: list, Drag & Drop order, switch, edit, delete, add, "Use a ready rule"), `rule-sheet.client.tsx` (When / Then form, sentence preview, stop switch), `rule-sentence.lib.ts`, `try-cart.client.tsx`, `rules-settings.client.tsx` (lowest/highest price, default weight), `no-weight-notice.tsx`
- Modify: `settings/delivery/page.tsx` (load rules, settings, zones, store categories/brands, no-weight count), `apps/dashboard/messages/ar.json`, `en.json`
- Test: `rule-sentence.lib.test.ts`

**Interfaces:**
- Consumes: Task 4 actions and `RULE_TEMPLATES`; Task 2 `evaluateShippingRules` (tester runs it client-side, display only); Task 6's `countProductsWithoutWeight` (if Task 6 is not merged yet, add that one query function here in `packages/lib/src/products/weight.server.ts` and Task 6 reuses it).
- Produces: `export function ruleSentence(rule: Pick<ShippingRule,"conditions"|"action">, t: (key: string, values?: Record<string, string | number>) => string, names: { zones: Map<string,string>; categories: Map<string,string>; brands: Map<string,string>; products: Map<string,string> }, currency: string): string`.

- [ ] **Step 1:** Failing tests for `ruleSentence` with a stub `t` that echoes keys: `item_count min 5 + add_fixed 20` ⇒ contains the keys for "items 5 or more" and "add 20"; empty conditions ⇒ "every order".
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement sentence + UI with the dashboard's existing sheet, switch, select and drag components used by `zone-sheet.client.tsx` / `shipping.client.tsx`; mobile-first. Load the `content-writer` skill for the ar/en copy. Tester inputs: zone select, item count, total weight (kg), order amount, cash-on-delivery toggle, optional product picker; output: base price, a line per applied rule (sentence + delta), limit line, free-over line, final price. Rules card hidden when `settings.shipping.method !== "own"`, with a one-line note.
- [ ] **Step 4:** `pnpm --filter dashboard lint typecheck test` → PASS. Manual check on the dev server: create, edit, reorder, toggle, delete a rule; tester shows the same price as a storefront checkout for the same cart (record in ROADMAP §7).
- [ ] **Step 5:** Commit: `feat(dashboard): shipping rules card, tester and limits (F-150e)`.

---

### Task 6: Product and variant weight

**Files:**
- Create: `packages/lib/src/products/weight.server.ts`
- Modify: dashboard product form (`products/add/sections/shipping-section.tsx`, `add-product.schema.ts` ~142–159, the variants editor and its save path), the products list filters (add "No weight"), a bulk "Set weight" action in the products list, `messages/ar.json`, `en.json`
- Test: `packages/lib/src/products/weight.integration.test.ts`, the product save action's existing tests (extend)

**Interfaces:**
- Consumes: Task 1 `productVariants.weightGrams`; Task 2 `weightToGrams`, `storeRequiresWeight`; Task 4 `listShippingRules`.
- Produces:
```ts
export async function countProductsWithoutWeight(sellerId: string, storeId: string): Promise<number>; // physical, not in Trash, no positive product weight
export async function setProductsWeight(sellerId: string, storeId: string, productIds: string[], grams: number): Promise<{ updated: number }>; // merges dimensions {weight: grams, weightUnit: "g"}; only this store's products; ≤ 500 ids
export async function storeRequiresProductWeight(sellerId: string, storeId: string): Promise<boolean>;
```
- [ ] **Step 1:** Failing tests: count excludes digital and trashed; `setProductsWeight` ignores another store's ids and keeps other `dimensions` keys; product save returns field error `weight_required` for a physical product with no weight only while `storeRequiresProductWeight` is true (both create and edit); a variant weight saves to `weight_grams`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; the requirement is enforced server-side in the save action and mirrored in the form (required marker + message). File import, AI autofill, Shopify import, MCP and API paths are **not** changed.
- [ ] **Step 4:** `pnpm --filter @workspace/lib test`, `pnpm --filter dashboard lint typecheck test` → PASS.
- [ ] **Step 5:** Commit: `feat(products): variant weight, no-weight list and bulk weight (F-150f)`.

---

### Task 7: Seller "Free delivery" coupon

**Files:**
- Modify: `apps/dashboard/app/[locale]/(main)/coupons/_components/coupons.lib.ts` (~33, add `free_shipping`), the coupon form (hide the value field for this type), coupon save validation, `packages/lib/src/orders/place-order.ts` (~751–756), the storefront coupon validation/summary path that applies coupons in checkout, `messages/*`
- Test: `packages/lib/src/orders/store-offers.integration.test.ts` (extend), coupon lib tests

**Interfaces:** none new; the order's shipping discount line for a store coupon uses the existing free-shipping coupon discount type with the store's coupon id.

- [ ] **Step 1:** Failing tests: a store's own `free_shipping` coupon on its storefront ⇒ shipping discount = shipping cost; the same coupon code on another store ⇒ rejected as today; a platform free-shipping coupon behaves as today; `free_shipping` coupons save with value 0.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (allow `coupon.sellerId` when the coupon belongs to the cart's store; still the largest waiver wins). **Step 4:** lib + dashboard + ecommerce tests → PASS.
- [ ] **Step 5:** Commit: `feat(coupons): free delivery coupons for stores (F-150g)`.

---

### Task 8: Cart page "Delivery from X"

**Files:**
- Modify: `apps/ecommerce/lib/shipping.server.ts` (add estimate), the store cart page data + component, `apps/ecommerce/messages/*` (or the storefront messages file the cart uses)
- Test: `apps/ecommerce/lib/shipping.server.test.ts` (extend)

**Interfaces:**
- Produces: `export async function getStorefrontDeliveryEstimate(storeId: string, items: OrderShippingCartItem[]): Promise<{ fromPrice: number; free: boolean } | null>` — null when no enabled zones, method not `"own"`, or digital-only cart; otherwise the lowest final price over enabled zones with rules applied, `paymentMethod: null`, subtotal-based free-over applied.
- [ ] **Step 1:** Failing tests: two zones 30 and 50 + rule `+20 for ≥5 items`, 6 items ⇒ `fromPrice 50`; free-over reached in the cheaper zone ⇒ `{fromPrice: 0, free: true}`; no zones ⇒ null.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (one context load, one `loadRuleCartLines`), render "Delivery from X" / "Free delivery" under the cart subtotal. **Step 4:** `pnpm --filter ecommerce lint typecheck test` → PASS.
- [ ] **Step 5:** Commit: `feat(storefront): delivery estimate on the cart page (F-150h)`.

---

### Task 9: Docs, docs bundle, roadmap, changelog

**Files:**
- Modify/Create: `apps/marketing/content/docs/{ar,en}/orders/shipping.md` (rules summary + link), new `apps/marketing/content/docs/{ar,en}/orders/shipping-rules.md`, the product docs page that covers weight, the coupons docs page (Free delivery type), `packages/lib/src/docs/docs-links.ts` (Rules card link), `packages/lib/src/docs/docs-bundle.generated.json` (regenerated), changelog entry per the `changelog-entry` skill (`apps/marketing/content/changelog/{ar,en}/shipping-rules.md`, `roadmap: F-150`), `ROADMAP.md` (F-150 Status, §6, §7 with verification), `PLAN.md` §23 log line
- [ ] **Step 1:** Write docs per `docs/superpowers/specs/2026-12-03-docs-site-design.md` (one question per page, answer first, `updated: 2026-12-16`).
- [ ] **Step 2:** Run `pnpm --filter @workspace/lib docs:bundle`, then `pnpm --filter @workspace/lib test` and `pnpm --filter marketing test` → PASS.
- [ ] **Step 3:** Changelog via the `changelog-entry` skill (card images via `pnpm --filter marketing changelog:card shipping-rules`).
- [ ] **Step 4:** Final full run: `pnpm lint`, `pnpm typecheck`, `pnpm test` → PASS (record known pre-existing failures, if any, with evidence).
- [ ] **Step 5:** Commit: `docs(shipping): shipping rules docs, changelog and roadmap (F-150)`.

## Execution order

Tasks 1, 2 and 7 in parallel (max 3 agents, CLAUDE.md rule 21) → 3 and 4 → 5 and 6 → 8 → 9. Each task is reviewed against its brief and its diff, checks re-run, then committed on `main`. No push, no deploy; migration 0214 waits for the owner's approval for staging/production.
