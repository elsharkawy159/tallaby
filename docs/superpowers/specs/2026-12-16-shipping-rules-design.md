# Shipping rules (advanced delivery pricing) — design

Date: 2026-12-16 · Owner request 2026-12-16 · ROADMAP.md **F-150** · Status: approved by the owner 2026-12-16 ("agreed")

## 1. Intent

Owner: "Make shipping system very advanced … more options to make conditions shipping cost per category, products count, weight (but require adding weight for products), etc. For example more than 5 products shipping cost be higher by 20 EGP or percentage."

Why: sellers pay real delivery costs that grow with big, heavy or bulky orders. Today one flat price per zone forces them either to overcharge small orders or to lose money on big ones. Rules let the price follow the order, while staying as easy to set up as zones.

## 2. Today (checked in code 2026-12-16)

- Price = one flat `store_shipping_zones.price` for the zone picked by the address (`findZoneForPlace`, most specific wins), `quoteZone(price, freeOver ?? settings.freeShippingOver, subtotal)` in `packages/lib/src/shipping/store-zones.ts`; wrapped by `resolveStorefrontShipping` / `resolveStoreOrderShipping` in `store-quote.ts`. Inputs are place + subtotal only.
- Server recomputes at `placeOrderFromCart` (`packages/lib/src/orders/place-order.ts` ~521–605); browser numbers are never trusted. Snapshot in `orders.metadata.storeShipping`.
- Waivers: product/seller `free_delivery` (all physical items), store-wide free delivery (F-13b), platform `free_shipping` coupon. The largest waiver wins (not summed). A **seller's own free-shipping coupon is ignored** (gap).
- Weight: `products.dimensions.weight` + `weightUnit` (kg/g/lb), optional; `product_variants` has none; `itemWeightToGrams` reads `lb` as kg (bug). Weight is used only on the Tallaby-rates fallback path, Wassalha export and Bosta packages.
- `store_shipping_zones.per_kg_surcharge` exists but is unused since 0093.
- Storefront shows shipping only after an address is chosen; the cart page shows none.

## 3. Goals, non-goals, anti-goals

**Goals**
1. Sellers add ordered **rules** on top of zone prices: "If <conditions> then <action>".
2. Conditions (all must match): number of items; total weight; order amount (subtotal); cart contains a store category / product / brand; zone(s); payment method is cash on delivery.
3. Actions: add a fixed amount; add % of the delivery price; add % of the order amount; add an amount per extra item or per extra kg over a limit; set the delivery price to X; make delivery free.
4. Optional lowest and highest delivery price per store.
5. A "Try a cart" tester on the Delivery page showing the final price and one line per rule.
6. One-tap rule templates ("Big orders", "Heavy orders", "Bulky category", "Free over amount").
7. Weight on products **and variants**, units converted correctly (fix lb). A store **default weight** fills in for items with none; the page lists products with no weight and lets the seller fix them (bulk). While a weight rule is on, the product form requires weight for physical products.
8. Customers see one delivery price (no rule breakdown), and a "Delivery from X" estimate on the cart page.
9. A seller's own free-shipping coupon starts working.
10. Every order stores which rules applied and by how much.

**Non-goals**
- Carrier live rates (Bosta price into checkout). Separate feature (F-12).
- Rules on the Tallaby-rates fallback path (`otherPlaces = tallaby_rates`) and on Tallaby's own shipping (`settings.shipping.method = tallaby`). Rules apply only when the price comes from the seller's own zones (`pricedBy = 'zone'`).
- Volumetric (dimensional) weight. Dimensions stay informational.
- Marketplace (non-store) checkout pricing.
- Tallaby MCP / Mate tools for rules (later).

**Anti-goals** (a failure even if it works)
- A screen that feels like a programming tool. A rule must read as one plain sentence in Arabic and English.
- Any live store's delivery price changing on deploy. With zero rules, prices must be byte-for-byte today's (regression tests on the existing suites).
- The browser deciding the price. The server recomputes everything.
- Blocking live products from being ordered because they lack weight.

## 4. Approaches considered

1. **Rules table evaluated after the zone price (chosen).** New `store_shipping_rules` rows, pure evaluator in `packages/lib/src/shipping`, called by the existing quote functions. Keeps zones as they are; zero rules = today. Clear, testable, one place for server and preview.
2. **Extra columns on each zone** (per-item price, per-kg price, item thresholds). Simplest storage, but one condition per kind, no category rules, duplicated in every zone, and the old unused `per_kg_surcharge` shows how this aged.
3. **Rate tables per zone** (weight bands × zones matrix, like large carriers). Powerful for weight, but heavy to fill in on a phone, and category / count / COD conditions don't fit a matrix.

Owner picked (1) on 2026-12-16, and the store default weight (option a) for products with no weight.

## 5. Decided design

### 5.1 Data

- Migration **`0214_store_shipping_rules.sql`** (additive, idempotent; RLS on, no policies; apply on staging then production with owner approval, **before** deploying the code, since Drizzle selects every `product_variants` column):
  - `store_shipping_rules`: `id uuid pk`, `seller_id` (→ sellers, CASCADE), `store_id` (→ stores, CASCADE), `name jsonb {ar,en}` (optional label; UI generates the sentence), `enabled bool default true`, `position int`, `conditions jsonb` (array, CHECK `jsonb_typeof = 'array'`), `action jsonb` (object CHECK), `stop_after bool default false`, `created_at`, `updated_at`. Index `(store_id, position)`. Guard trigger: `seller_id = stores.seller_id`. Limit **20 rules per store** (in code).
  - `product_variants.weight_grams integer NULL` (CHECK 0 < x ≤ 1,000,000).
- Store settings (jsonb, no migration) under a **new top-level key** `stores.settings.shippingRules = { defaultWeightGrams, minPrice, maxPrice }` (default weight 1000 g when absent; prices nullable decimal strings in the store currency). Not inside `settings.shipping`: that object is parsed with a `.strict()` schema and `parseStoreShipping` falls back to defaults on any unknown key (`store-zones.ts` ~72–88), so older code (a rollback) would silently reset a store’s delivery settings.
- Product weight stays in `products.dimensions` (`weight`, `weightUnit`); one helper converts to grams (kg ×1000, g ×1, lb ×453.592, rounded). Variant `weight_grams` overrides the product's.
- Zod schemas for conditions/actions in `packages/lib/src/shipping/rules.dto.ts` (discriminated unions, versioned by `type`), shared by dashboard and server.

### 5.2 Conditions (all must match; empty list = always)

| type | params | measured on |
|---|---|---|
| `item_count` | `op` (`gte`/`lte`/`between`), `min`, `max` | sum of quantities of physical items |
| `total_weight` | `op`, `minGrams`, `maxGrams` | sum of item weight × qty (default weight where missing) |
| `subtotal` | `op`, `min`, `max` (store currency) | cart subtotal before discounts (same base as `free_over` today) |
| `contains_category` | `categoryIds[]` (store categories), `mode` `any`/`all`/`only` | a main category covers its sub-categories (`category-tree`) |
| `contains_product` | `productIds[]`, `mode` | |
| `contains_brand` | `brandIds[]`, `mode` | store brands |
| `zone` | `zoneIds[]` | the matched zone |
| `payment_cod` | — | chosen payment method is cash on delivery |

Digital items never count. Ids must belong to the same store (checked on save; unknown ids on read are ignored, so a deleted category simply stops matching).

### 5.3 Actions (exactly one per rule)

| type | params | effect on running price P |
|---|---|---|
| `add_fixed` | `amount` (may be negative = discount, floor at 0) | P + amount |
| `add_percent_shipping` | `percent` (−100…500) | P + P×% |
| `add_percent_subtotal` | `percent` (0…100) | P + subtotal×% |
| `per_unit_over` | `unit` `item`/`kg`, `over` N, `amount`, `scope` `cart`/`matching` | P + amount × ceil(units − N) when units > N; `matching` counts only items matched by the rule's category/product/brand condition |
| `set_price` | `amount` | P = amount |
| `free` | — | P = 0 and stop |

### 5.4 Evaluation order (server and preview use the same pure function)

1. Zone picked as today → base P = zone price (piastres, integer).
2. Rules in `position` order: if enabled and all conditions match, apply the action, record `{ruleId, deltaPiastres}`; if `stop_after` (or `free`), stop.
3. Clamp to store `minPrice` / `maxPrice` (when set; never below 0).
4. Then `free_over` exactly as today: when the subtotal reaches the zone/store `free_over`, the price **is 0** (no discount line; `shipping_cost = 0`), as `quoteZone` does now. The tester shows it as its own step.
5. Then today's waivers, unchanged: store-wide free delivery, product/seller free delivery, coupons; the largest wins. **New (task F-150g):** sellers get a "Free delivery" coupon type in the dashboard coupon form (today only `percentage | fixed_amount`; the DB enum already has `free_shipping`), and checkout honours a store's own `free_shipping` coupon (today `place-order.ts` ~752 requires `!coupon.sellerId`), as a discount line attributed to the store.
6. Rounding: percent results rounded half-up to the piastre; final price kept in piastres and stored in `numeric(10,2)`.

Zero rules and no min/max ⇒ identical to today (guarded by the existing quote and place-order tests).

### 5.5 Where it plugs in

- `resolveStorefrontShipping` gains a cart input (lines: productId, variantId, qty, unit price, category ids, brand id, weight grams, digital flag) and the payment method; `getStorefrontShippingContext` loads the store's enabled rules and `settings.shippingRules`. **Not cached**, like the zones today (`shipping-context.server.ts` and `apps/ecommerce/lib/shipping.server.ts` read uncached on purpose); no new cache tag.
- All amounts (rule amounts, min/max) are in the **store's currency**, the same unit as its zone prices; no conversion.
- Payment method: `placeOrderFromCart` quotes shipping (~564) before it resolves `resolvedPaymentMethod` (~909). Resolve the method (including admin overrides) before the quote, or pass it in, so `payment_cod` sees the final method.
- `placeOrderFromCart` passes the cart lines and payment method; snapshot `metadata.storeShipping.rules = [{id, name, deltaPiastres}]`, `minMaxClamped`.
- Checkout re-quotes when the payment method changes (only matters when a `payment_cod` rule exists).
- Missed orders (`store_checkout_leads.shipping`) and the order-link/manual order paths that call the same resolver get rules automatically; no separate work.

### 5.6 Seller UI (Delivery page, `stores/[storeId]/settings/delivery`)

- New **Rules** card under Zones: list of rule sentences ("If items are 5 or more → add 20 EGP"), drag to reorder (Drag & Drop wording), switch on/off, edit, delete, "Add rule" and "Use a ready rule" (templates).
- Rule sheet: "When" (add conditions from a short list, each with plain fields and pickers for zones, categories, products, brands) and "Then" (one action). Live sentence preview at the top. "Stop other rules after this one" switch.
- **Try a cart**: pick a zone, set item count and weight, or pick real products; shows base price, each rule line, clamp, waivers, final price. Uses the same pure function client-side (no server trust needed; display only).
- **Price limits**: lowest / highest delivery price fields; **Default weight** field.
- **Products with no weight** notice: count of physical products in this store with no weight, link to the products list filtered to them, and a bulk "set weight" action there.
- Product form: weight field on each variant (optional, falls back to the product's); product weight required **in the dashboard product form only** (create and edit) for physical products while the store has an enabled rule using `total_weight` or `per_unit_over` by kg. File import, AI autofill, Shopify import, MCP and the public API are not blocked; their products use the default weight and appear in the "no weight" list.
- Mobile-first; copy short and plain (content-writer skill); every string in `ar.json` and `en.json`.
- Permissions: same as zones (owner, managers, and staff roles that can edit delivery today); every action takes explicit `storeId` and checks ownership (rule 5). Changes written to `store_settings_audit` section `shipping`.

### 5.7 Storefront

- Checkout: one delivery line, as today.
- Cart page: "Delivery from X" — the lowest final price over enabled zones for the current cart (rules applied, no payment-method condition), hidden when the store has no zones or uses Tallaby shipping; "Free delivery" when that is 0.

### 5.8 Docs and records

- Docs pages (ar + en, new `updated`): `orders/shipping.md` (rules section) and a new `orders/shipping-rules.md`; product weight note on the product docs page; `docs-links.ts` link for the Rules card; `pnpm --filter @workspace/lib docs:bundle`.
- ROADMAP.md F-150 (§4 feature, §5 intake, §6 checklist, §7 log); CLAUDE.md rule 6 migration note for 0214.
- Changelog entry only on the day it goes live (rule 24).

## 6. Left to the builder

- Exact component split and file names inside the feature folder (follow rule 14).
- Cart-line loading query shape, as long as it is one query per checkout (no N+1) and store-scoped.
- How template rules are worded and their default numbers (keep them editable).
- Visual design of the rule sheet and tester, within the dashboard's existing components.

## 7. Calls made by the lead (owner can override)

- Rules apply only to seller zone pricing, not the Tallaby-rates fallback or Tallaby shipping.
- Rules run before the existing free-over / free-delivery / coupon waivers; those still win, as today.
- 20 rules per store; default weight 1 kg when the seller sets none.
- Variant weight stored as integer grams in a new column; product weight stays in `dimensions`.
- `add_fixed` may be negative (a discount on delivery), floored at 0.
- Rule amounts are in the store currency; free-over stays a zero price (not a discount line); no new caching; new settings under `settings.shippingRules`.
- Weight required only in the dashboard product form; other creation paths fall back to the default weight.
- The seller "Free delivery" coupon type is in scope as the last task (F-150g), since the owner agreed seller free-shipping coupons should work and sellers cannot create one today.
