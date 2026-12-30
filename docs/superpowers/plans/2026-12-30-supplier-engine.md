# Supplier Engine (stage 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the shared part of the supplier apps (F-99): import products, send an order once, follow its status, and keep supplier orders away from the store's own couriers, all proven against a fake supplier.

**Architecture:** One engine in `packages/lib/src/suppliers/` talks to a supplier only through an adapter. It keeps its connection in `store_integrations` and its order state in the order's one `shipments` row, as Bosta does. One question, "where does this order stand with a supplier?", is answered in one file, and every path that ships, edits or cancels asks it.

**Tech Stack:** TypeScript, Drizzle on Postgres, zod, Vitest. No new dependency.

**Spec:** [`docs/superpowers/specs/2026-12-30-supplier-apps-design.md`](../specs/2026-12-30-supplier-apps-design.md), approved by the owner 2026-12-30. This plan covers its stage 1 only.

**Not in stage 1:** any call to Taager; any new screen, button text or app card; sending automatically on confirm (it needs the setting's screen); copying delivery prices and the low-delivery warning; the cron route (nothing to sync yet). They are stage 2. Tallaby's own admin and shipping tools are not guarded: Tallaby ships no seller orders today.

## Global Constraints

- Work on `main` in the main checkout, no worktree or branch. Commit only the files a task names, by path. Never push, deploy, stash or `git add -A`.
- `ar.json`, `en.json` and `packages/lib/package.json` had another session's uncommitted changes on 2026-12-30. Before a task that edits one, check `git status`; if it is still dirty, do that task's other files and wait to commit that one. Never commit someone else's lines.
- Migration: hand-written, idempotent, additive, `0238` unless `CLAUDE.md` names a later number by then. Local `tallaby_test` only. **Production needs the owner's approval, and must happen before this code is deployed.**
- Money in integer piastres in code, `numeric(10,2)` in the database. No ledger or wallet entry is added or changed.
- Every query checks the seller and filters by `store_id`. `supplier_products` is never read by storefront code.
- Everything a seller could start is refused while the switch `supplier_apps` is off. The courier guards do **not** depend on the switch.
- Passwords, customer names, phones and addresses never reach logs or error text.
- Imported stock: available = 100, not available = 0, topped back up to 100 when below 50.
- `carrier` for a supplier's shipment is the provider name (`taager`).
- No changelog or public docs page: nothing is live for sellers.

**Test commands** (database suites need Docker, set up as in `docs/ops/test-database.md`):

```bash
pnpm --filter @workspace/lib exec vitest run src/suppliers            # unit; database suites skip without TEST_DATABASE_URL
pnpm --filter @workspace/lib exec vitest run src/suppliers --no-file-parallelism   # with TEST_DATABASE_URL and DATABASE_URL set
pnpm --filter @workspace/lib typecheck
```

## Review Focus

1. The order changes between the screen and the send (price edited, cancelled, paid). The send uses the order as it is under the lock, never what was loaded before. → Task 6
2. A supplier product sold inside a bundle. It counts as a supplier line mixed with the seller's own, so the order is not sent and no courier takes it by accident. → Tasks 2 and 5
3. The server stops in the middle of a send. The order becomes "unknown" and waits for the seller; it is never sent again by itself. → Tasks 6 and 7
4. Two different supplier products share a name. They stay two products; only ids that differ by option are joined. → Task 4
5. A seller adds a product again after moving it to the trash. They are told it is in the trash, not "already added", and no second copy appears. → Task 4

## Files

| File (under `packages/lib/src/suppliers/` unless a path is given) | Job |
| --- | --- |
| `packages/db/migrations/0238_supplier_products.sql`, `schema.ts`, `relations.ts` | Table and wider checks |
| `supplier.types.ts` | The adapter contract and shared types |
| `supplier-order.lib.ts` | Pure: can this order be sent, amounts, where it stands |
| `supplier-products.lib.ts` | Pure: grouping, prices, stock targets |
| `supplier-registry.server.ts` | Which adapters exist (none in stage 1) |
| `supplier-connection.server.ts` | Connect, read the account, count login failures |
| `supplier-import.server.ts`, `supplier-image.server.ts` | Search, add as drafts, unlink |
| `supplier-state.server.ts` | Database side of "where does this order stand" |
| `supplier-send.server.ts` | Send, answer an unknown, "I'll handle it myself" |
| `supplier-sync.server.ts` | Order statuses and products |
| `testing/fake-supplier.ts`, `testing/supplier-world.ts` | The fake supplier; stores, products and orders for the database suites |

---

### Task 1: Database

**Files:** Create `packages/db/migrations/0238_supplier_products.sql`. Modify `packages/db/src/drizzle/schema.ts`, `relations.ts`, `packages/lib/src/products/added-via.lib.ts`, `docs/ops/migrations-log.md`, `CLAUDE.md` (rule 6: next number and pending list). Test: `packages/lib/src/suppliers/supplier-schema.integration.test.ts`.

**Interfaces — Produces:** Drizzle table `supplierProducts`; `products.added_via` value `"supplier"`; bell types `supplier_price_low`, `supplier_disconnected`; provider `taager` allowed.

- [ ] **Step 1: Write the failing test** (database suite; copy the skip and setup of `shipping/bosta-ship.integration.test.ts`)
  - `"one supplier id once per store"`: a second row with the same (`store_id`, `provider`, `supplier_product_id`) fails with `23505`; the same id in store `a2` succeeds.
  - `"one link per product and option"`: two rows for the same product with `variant_id` NULL fail with `23505`.
  - `"deleting the product deletes its links"`: 0 rows left.
  - `"the wider checks"`: inserting `provider = 'taager'`, `added_via = 'supplier'` and both bell types succeeds; `tallaby_pay` still succeeds.
- [ ] **Step 2: Run it.** Expected: FAIL, relation `supplier_products` does not exist.
- [ ] **Step 3: Write the migration.** `SET lock_timeout = '5s'`, then:

```sql
CREATE TABLE IF NOT EXISTS public.supplier_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  provider text NOT NULL,
  supplier_product_id text NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE CASCADE,
  cost numeric(10,2) NOT NULL CHECK (cost >= 0),
  min_price numeric(10,2) NOT NULL CHECK (min_price >= 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  available boolean NOT NULL DEFAULT true,
  unlinked_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT supplier_products_store_supplier_key UNIQUE (store_id, provider, supplier_product_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS supplier_products_product_variant_key
  ON public.supplier_products (product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX IF NOT EXISTS supplier_products_sync_idx
  ON public.supplier_products (last_synced_at) WHERE unlinked_at IS NULL;
ALTER TABLE public.supplier_products ENABLE ROW LEVEL SECURITY;
```

  Name every constraint so `schema.ts` can match it. Widen the three checks from their **live definition** (`pg_get_constraintdef`), as `0222` does, and skip each when it already has the new value. Nothing is copied from `schema.ts`: its provider check is missing `tallaby_pay`, which production has. Add `tallaby_pay` there together with `taager`.
- [ ] **Step 4: Rebuild the local database, run the migration twice, run the test.** Expected: PASS, and the second run changes nothing.
- [ ] **Step 5: Log it** in `migrations-log.md` ("not on production yet") and `CLAUDE.md` (pending; "**before** its code: every order action reads its table"; next number `0239`). Run `pnpm --filter @workspace/db typecheck` and `test`.
- [ ] **Step 6: Commit** `feat(db): supplier products table (F-99)`.

---

### Task 2: The rules, as pure functions

**Files:** Create `supplier.types.ts`, `supplier-order.lib.ts`, `supplier-order.lib.test.ts`. Modify `packages/lib/src/integrations/registry.ts`, `integrations.test.ts`, `catalog.test.ts`, `apps/admin/app/(dashboard)/stores/stores.lib.tsx` (label "Taager"), `packages/lib/src/stores/platform-switches.lib.ts` and `store-scope.test.ts` (switch `supplier_apps`; a missing row is off).

**Interfaces — Produces:**

```ts
// registry.ts: category "supplier", kind "credentials", availability "soon"
export const SUPPLIER_PROVIDERS = ["taager"] as const;
export type SupplierProvider = (typeof SUPPLIER_PROVIDERS)[number];
export function isSupplierProvider(value: unknown): value is SupplierProvider;

// supplier.types.ts
export type SupplierCallError = "invalid_login" | "rate_limited" | "unavailable";
export type SupplierResult<T> = { ok: true; data: T } | { ok: false; error: SupplierCallError };
export type SupplierProduct = {
  id: string; name: string; options: { name: string; value: string }[];
  descriptionHtml: string | null; imageUrls: string[];
  minPricePiastres: number; builtInProfitPiastres: number;
  currency: string; available: boolean;
};
export type SupplierOrderRequest = {
  reference: string;               // the order's id
  customerName: string; phone: string; address: string;
  governorate: string; city: string; note: string | null;
  lines: { supplierProductId: string; quantity: number; totalPiastres: number }[];
  collectPiastres: number; currency: string;
};
export type SupplierSendResult =
  | { result: "sent"; supplierOrderId: string; orderNumber: string | null }
  | { result: "refused"; reason: string }
  | { result: "unknown" };
/** code 0 = a status the adapter doesn't recognise; its `status` is null. */
export type SupplierOrderState = { code: number; text: string; status: ShippingStatus | null; reason: string | null };
export interface SupplierAdapter {
  provider: SupplierProvider;
  imageHosts: readonly string[];
  connect(input: unknown): Promise<SupplierResult<{ secret: Record<string, string>; accountId: string; accountName: string; currency: string }>>;
  searchProducts(secret: Record<string, string>, query: { text?: string; cursor: string | null }): Promise<SupplierResult<{ products: SupplierProduct[]; nextCursor: string | null }>>;
  getProducts(secret: Record<string, string>, ids: string[]): Promise<SupplierResult<SupplierProduct[]>>;
  deliveryPrices(secret: Record<string, string>): Promise<SupplierResult<{ governorate: string; pricePiastres: number }[]>>;
  sendOrder(secret: Record<string, string>, order: SupplierOrderRequest): Promise<SupplierSendResult>;
  /** data null = the supplier has no such order. */
  getOrder(secret: Record<string, string>, supplierOrderId: string): Promise<SupplierResult<SupplierOrderState | null>>;
}

// supplier-order.lib.ts
export const SUPPLIER_CREATING = "creating"; export const SUPPLIER_UNKNOWN = "unknown";
export const SELF_HANDLED_KEY = "supplierSelfHandled";   // orders.metadata, an ISO time
export type SupplierLink = { supplierProductId: string; productId: string; variantId: string | null; provider: SupplierProvider; minPricePiastres: number; currency: string; available: boolean };
export type SupplierOrderLine = { productId: string; variantId: string | null; name: string; quantity: number; totalPiastres: number; bundleProductIds: string[] };
export type SupplierStanding = "none" | "unsent" | "held" | "released";
export function supplierStanding(input: {
  shipment: { carrier: string | null; externalId: string | null; externalState: string | null } | null;
  connected: boolean; hasSupplierLine: boolean; selfHandled: boolean;
}): SupplierStanding;
export type SupplierBlocker =
  | { code: "not_sendable" | "already_sent" | "unknown" | "self_handled" | "mixed" | "already_paid" | "awaiting_payment" | "awaiting_deposit" | "currency" | "piastres" | "total_mismatch" | "address_incomplete" }
  | { code: "below_minimum"; line: string; minimumPiastres: number }
  | { code: "not_available"; lines: string[] };
export type SupplierOrderInput = {
  status: string | null; paymentStatus: string | null; paymentMethod: string | null; depositStatus: string | null;
  walletPaid: boolean; isTest: boolean; deliveryMethod: string; currency: string; selfHandled: boolean;
  /** Everything on the order besides its lines: delivery + tax + gift wrap + payment fee. */
  extrasPiastres: number; totalPiastres: number;
  customerName: string; phone: string; address: string; governorate: string;
  lines: SupplierOrderLine[];
  shipment: { carrier: string | null; status: string; externalId: string | null; externalState: string | null; riderId: string | null } | null;
};
export function prepareSupplierOrder(order: SupplierOrderInput, links: SupplierLink[]):
  | { ok: true; provider: SupplierProvider; lines: SupplierOrderRequest["lines"]; collectPiastres: number }
  | { ok: false; blocker: SupplierBlocker };
```

- [ ] **Step 1: Write the failing tests.** Base order: 2 × product P (line total 90000), extras 5000, total 95000, EGP, `confirmed`, cash on delivery; link minimum 45000 per piece.

| Test | Change to the base order | Result |
| --- | --- | --- |
| sends | none | ok, line total 90000, collect 95000 |
| sends `pending`, `shipping_soon` | status | ok |
| closed or shipped | `delivered`, `cancelled`, `shipped`, `payment_processing` | `not_sendable` |
| test or pickup | `isTest` / `deliveryMethod: "pickup"` | `not_sendable` |
| paid | `paid`, `collected`, wallet part, deposit `paid` | `already_paid` |
| deposit due | `awaiting`, `reported` | `awaiting_deposit` |
| card or InstaPay unpaid | method not `cash_on_delivery` or `cash` | `awaiting_payment` |
| own product too | a second, unlinked line | `mixed` |
| another colour | same product, a variant with no link | `mixed` |
| bundle | unlinked line whose `bundleProductIds` has P | `mixed` |
| two suppliers | links from different providers | `mixed` |
| under the minimum | line total 89900, total 94900 | `below_minimum`, minimum 45000 |
| exactly the minimum | base | ok |
| line with piastres | lines 90050 + 90050 (two linked products), extras 4900, total 185000 | ok, lines 90000 + 90000, collect 185000 |
| rounding under the minimum | minimum 45010, line 90050 | `below_minimum` |
| total with piastres | total 95050, line 90050 | `piastres` |
| typed total | total 96000 | `total_mismatch` |
| sold out | link `available: false` | `not_available`, names listed |
| other currency | order SAR, link EGP | `currency` |
| no phone, name, address or governorate | one blank | `address_incomplete` |
| sent / in flight / unknown | `externalId` set / `creating` / `unknown` | `already_sent` / `already_sent` / `unknown` |
| a rider has it | `riderId` set | `already_sent` |
| handled by hand | `selfHandled` | `self_handled` |

  `supplierStanding`: no supplier line or connection gone → `none`; connected with a supplier line → `unsent`; self-handled → `none`; supplier carrier with `externalId` and connected → `held`; the same, not connected → `released`; `creating` or `unknown` → `held` even when not connected or self-handled; a Bosta shipment with `externalId` → `none`.
- [ ] **Step 2: Run** `src/suppliers/supplier-order.lib.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** Checks run in this order: shipment state, self-handled, order status/test/pickup, payment, mixed, currency, availability, total mismatch (`sum(line totals) + extras !== total`, exact), piastres, minimum, address. Lines are cut down with `Math.floor(x / 100) * 100`; the minimum is checked after that against `minPricePiastres × quantity`.
- [ ] **Step 4: Registry and switch.** `integrations.test.ts` lists `taager`; `catalog.test.ts` expects every provider **except** `SUPPLIER_PROVIDERS` to have an app (stage 2 adds the app and removes the exception).
- [ ] **Step 5: Run** the new test, `src/integrations`, `src/stores/store-scope.test.ts`, typecheck for lib and admin. Expected: PASS.
- [ ] **Step 6: Commit** `feat(suppliers): order rules and the supplier contract (F-99)`.

---

### Task 3: Connection and the fake supplier

**Files:** Create `supplier-registry.server.ts`, `supplier-connection.server.ts`, `testing/fake-supplier.ts`, `testing/supplier-world.ts`, `supplier-connection.integration.test.ts`.

**Interfaces — Consumes:** Task 2 types; `ownStoreStatus`, `encryptCredentials`, `decryptCredentials`, `isSwitchOn`. **Produces:**

```ts
export function getSupplierAdapter(provider: SupplierProvider): SupplierAdapter | null;   // null for every provider in stage 1
export type SupplierDeps = { adapter?: SupplierAdapter };                                  // tests pass the fake
export type SupplierAccount = { integrationId: string; storeId: string; sellerId: string; provider: SupplierProvider; status: "connected" | "error"; secret: Record<string, string>; currency: string };
export function connectSupplier(ctx: { sellerId: string; actorId: string; storeId: string }, provider: SupplierProvider, input: unknown, deps?: SupplierDeps):
  Promise<IntegrationResult<{ accountName: string }, "not_found" | "store_read_only" | "not_available" | "currency" | SupplierCallError>>;
export function getSupplierAccount(sellerId: string, storeId: string, provider: SupplierProvider): Promise<SupplierAccount | null>;
export function recordSupplierCall(account: SupplierAccount, result: "ok" | SupplierCallError): Promise<{ stopped: boolean }>;

// testing/fake-supplier.ts
export function createFakeSupplier(): { adapter: SupplierAdapter; state: {
  products: Map<string, SupplierProduct>; orders: Map<string, SupplierOrderState>; sent: SupplierOrderRequest[];
  send: "ok" | "refuse" | "timeout_after_saving" | "throw" | "slow"; login: "ok" | "invalid_login"; } };
// testing/supplier-world.ts: the isolation world, plus the switch turned on (put back in cleanup), a buyer with a Cairo address, and
// linkedProduct(storeId, opts?), ownProduct(storeId), order(storeId, lines, values?), shipmentOf(orderId), cleanup()
```

- [ ] **Step 1: Write the failing database tests.**
  - `"connects"`: one row, status `connected`, `config.accountName` and `config.currency` set, `credentials_encrypted` doesn't contain the password.
  - `"another seller, or this seller's other store, sees nothing"`: `getSupplierAccount(b.sellerId, a1, "taager")` and `(a.sellerId, a2, "taager")` are null; `connectSupplier` as B on `a1` gives `not_found`.
  - `"off"`: with the switch off, or with no adapter, `not_available`, and the adapter is not called.
  - `"wrong login"`: `invalid_login`, no row.
  - `"account in another currency than the store"`: `currency`, no row.
  - `"three login failures stop the calls"`: after 3 × `invalid_login` status is `error`, `stopped` is true, one `supplier_disconnected` bell row; an `ok` between them resets the count; connecting again gives `connected` and count 0; `unavailable` never counts.
- [ ] **Step 2: Run.** Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** The count is `config.loginFailures`, raised in SQL (`jsonb_set`), not read then written. Disconnecting uses the existing `disconnectStoreIntegration`, which deletes the row; so "connected" everywhere in this plan means "a row exists", `error` included.
- [ ] **Step 4: Run.** Expected: PASS. **Step 5: Commit** `feat(suppliers): connect a supplier account (F-99)`.

---

### Task 4: Add supplier products to a store

**Files:** Create `supplier-products.lib.ts` + test, `supplier-image.server.ts` + test, `supplier-import.server.ts` + `supplier-import.integration.test.ts`.

**Interfaces — Consumes:** Tasks 1–3; `setStockContext`, `reserveImageImport`, `countImageImportBytes`, `loadStorePriceRounding`, `roundPricePayload`, `cairoToday` (`products/preorder.lib`), `ShopifyImportDeps` for its `sanitizeHtml` and `uploadImage`. **Produces:**

```ts
export const SUPPLIER_STOCK = 100; export const SUPPLIER_STOCK_LOW = 50;
export type SupplierMargin = { kind: "none" } | { kind: "amount"; piastres: number } | { kind: "percent"; percent: number };
export function groupSupplierProducts(products: SupplierProduct[]): SupplierProduct[][];
export function supplierSalePrice(minPricePiastres: number, margin: SupplierMargin): number;   // whole pounds, rounded up
export function supplierCost(p: Pick<SupplierProduct, "minPricePiastres" | "builtInProfitPiastres">): number;   // never below 0
export function stockTarget(available: boolean, current: number): number | null;   // null = leave it
export function searchSupplierProducts(ctx, provider, query, deps?): Promise<IntegrationResult<{ groups: { products: SupplierProduct[]; added: boolean }[]; nextCursor: string | null }, "not_connected" | SupplierCallError>>;
export type SupplierImportItem = { name: string; status: "created" | "already_added" | "in_trash" | "failed"; productId?: string };
export function addSupplierProducts(ctx, provider, input: { supplierProductIds: string[]; margin: SupplierMargin; categoryId: string }, deps): Promise<IntegrationResult<SupplierImportItem[], "not_connected" | "store_read_only" | "invalid_input" | "invalid_category" | SupplierCallError>>;
export function unlinkSupplierProduct(ctx, productId: string): Promise<boolean>;
export function writeSupplierCost(tx, productId: string, costPiastres: number, currency: string): Promise<void>;
```

`ctx` is `{ sellerId, actorId, storeId }` in every function of this plan. At most 20 supplier ids per call; the browser sends the next 20.

- [ ] **Step 1: Write the failing unit tests.**
  - Grouping: same name with Red and Blue → one group of 2; same name, no options → two groups; same name and the same option twice → separate groups; more than 3 option names → separate groups; names differing only in outer spaces → one group.
  - Prices: 45000 + none = 45000; + amount 5000 = 50000; + 10% = 49500; 45050 + none = 45100; a negative margin or a percent above 1000 is refused by the input schema.
  - Cost: 45000 − 9000 = 36000; profit above the price = 0.
  - Stock: (true, 49) → 100; (true, 50) → null; (false, 3) → 0; (false, 0) → null.
  - Image: a host outside `imageHosts`, a redirect, `image/svg+xml` and a file over 2 MB are refused; a listed JPEG passes.
- [ ] **Step 2: Write the failing database tests.**
  - `"adds a draft"`: status `draft`, `added_via = 'supplier'`, SKU `taager-<first id>`, quantity 100, stock tracked, Arabic and English rows, one link, cost 360.00 in `product_costs`.
  - `"options"`: Red (cost 360) and Blue (cost 400) → one product, 2 variants with SKUs `taager-<id>`, 2 links with `variant_id`, product cost 400.00.
  - `"twice"`: the second call gives `already_added`; still one product and unchanged seller price. Two calls at the same time also leave one product.
  - `"in the trash"`: with `deleted_at` set the result is `in_trash` and nothing is created.
  - `"other stores"`: the same id can be added to `a2`; seller B on `a1` gets `not_connected`.
  - `"one bad product"`: an upload that throws gives a product without that photo; a failed insert gives `failed` and the rest are created.
  - `"unlink"`: every link of the product gets `unlinked_at`; the product is unchanged; seller B's call returns false.
- [ ] **Step 3: Run both.** Expected: FAIL.
- [ ] **Step 4: Implement**, following `integrations/shopify-import.server.ts`: photos first, then one transaction per group for product, variants, translations, links and cost. Names and texts go through `sanitizeHtml` and the same length limits. Prices are read again with `getProducts`; the browser sends only ids. `writeSupplierCost` upserts on (`product_id`, day) and writes nothing when the newest cost is the same.
- [ ] **Step 5: Run.** Expected: PASS, and `src/integrations` still passes. **Step 6: Commit** `feat(suppliers): add supplier products as drafts (F-99)`.

---

### Task 5: Keep supplier orders away from the store's couriers

**Files:** Create `supplier-state.server.ts`, `supplier-guards.integration.test.ts`. Modify:

| File | Change |
| --- | --- |
| `store-api/orders/order-flow.lib.ts` (+ its tests) | Input `supplier?: SupplierStanding` (absent = `none`) |
| `store-api/orders/seller-order-actions.server.ts` | Load it; refuse in the cancel and move transactions |
| `store-api/orders/orders.lib.ts` and the queries that feed `orderFlowOf` | Pass it for API and assistants |
| `apps/dashboard/app/[locale]/(main)/orders/orders.query.ts` | Pass it for the list, one read per page of orders |
| `shipping/bosta/bosta-ship.lib.ts`, `shipping/bosta-ship.server.ts` | Blocker `supplier_order`, in the preview, the send and the claim |
| `shipping/wassalha-export.server.ts` | Skip reason `supplier_order` |
| `apps/dashboard/actions/shipping.ts` | `loadOwnedOrder`, `applyStatusChange`, `assignRider`: error `supplierOrder` |
| `orders/order-edit.server.ts` | Refuse `held` on load and again under the row lock: `atSupplier` |
| `orders/customer-order-actions.server.ts`, `apps/ecommerce/actions/order.ts` | A shopper can't cancel a `held` order; in the first file, `carrierManaged` is also true for `held`, so a WhatsApp "confirm" is refused as it is for Bosta. (`whatsapp/enqueue.server.ts` needs no change: it runs when the order is placed, before any send) |
| `ar.json`, `en.json` in the dashboard and shop | The new error texts below |

**Interfaces — Consumes:** `supplierStanding`, `isSupplierProvider`. **Produces:**

```ts
/** For many orders at once. Two reads at most; one when no store in the list has a supplier. */
export function loadSupplierStandings(q: Queryable, orderIds: string[]): Promise<Map<string, SupplierStanding>>;
/** Inside a transaction that already holds the order's row. Throws when the supplier has it. */
export function assertNotAtSupplier(tx: Tx, orderId: string): Promise<void>;
export class OrderAtSupplierError extends Error {}
export function loadOrderSupplierLinks(q: Queryable, storeId: string, lines: SupplierOrderLine[]): Promise<SupplierLink[]>;   // active links only
```

Texts: `supplierOrder` «الأوردر ده فيه منتجات من مورد. ابعته للمورد، أو اختار إنك هتتابعه بنفسك.» / "This order has supplier products. Send it to the supplier, or choose to handle it yourself." `atSupplier` «الأوردر عند المورد، فمينفعش تعدله أو تلغيه من هنا.» / "The supplier has this order, so you can't change or cancel it here." Shopper: «طلبك بيتجهز. كلم المتجر لو عايز تلغيه.» / "Your order is being prepared. Contact the store to cancel it."

- [ ] **Step 1: Write the failing flow tests** (pure).
  - `held`: no actions, no corrections, `carrierManaged` true, even without `externalId`.
  - `released` with an `externalId`: `carrierManaged` false; the seller gets the normal actions for its stage.
  - `unsent` at `new`: `["confirm", "cancel"]`; at `to_ship`: actions `["cancel"]` and `primary` **null** (cancel must never become the main button); corrections lose `ship` and `deliver`.
  - `none` or absent: every existing expectation unchanged.
- [ ] **Step 2: Write the failing database tests.** For each path below, an order with one supplier line, one with a supplier line and an own line, and one with a **bundle** holding a supplier product are refused, and an order with only own products works as before:
  - `shipOrderWithBosta`, `tryAutoShipOrderWithBosta` (Bosta is not called), `exportWassalhaOrders`, `runSellerOrderAction("ship")`.
  - `held` order: seller cancel, order edit, WhatsApp customer confirm and cancel, and `assertNotAtSupplier` refuse; the order, its shipment and its stock are unchanged.
  - Not refused: a self-handled order; an unlinked product; a disconnected supplier; the same product's order in a store without the connection.
  - `loadSupplierStandings` on 50 orders of stores without a supplier makes one query.
- [ ] **Step 3: Run.** Expected: FAIL.
- [ ] **Step 4: Implement.** `loadSupplierStandings` first reads `store_integrations` for the orders' stores and the supplier providers, together with their supplier shipments; only when it finds something does it read lines and links. Bundle items come from `parseBundleSnapshot`. A line counts as a supplier line when its product and variant have an active link, or its bundle holds a product with one. In `cancelOrder` (seller), `cancelOrderByCustomer` and the shop's `cancelOrder`, call `assertNotAtSupplier` right after the order row is updated, so a send and a cancel can't both win; it rolls the cancel back.
- [ ] **Step 5: The rider path.** `assignRider` and `applyStatusChange` refuse `unsent` and `held`; add a dashboard test next to `shipping.ts` in the style of `apps/dashboard/app/api/bosta/labels/route.staff.test.ts` (mocked standings: `held` → `supplierOrder` and no insert; `none` → assigned).
- [ ] **Step 6: Run** the new suites plus every existing one these files have: `src/shipping`, `src/orders`, `src/store-api`, `src/whatsapp`, and the dashboard, backend and ecommerce tests and typechecks. Expected: PASS with no change to an old expectation.
- [ ] **Step 7: Commit** `feat(orders): supplier orders stay away from the store's couriers (F-99)`.

---

### Task 6: Send an order once

**Files:** Create `supplier-send.server.ts`, `supplier-send.integration.test.ts`.

**Interfaces — Consumes:** Tasks 2, 3, 5; `applySellerShipmentStatus`. **Produces:**

```ts
export type SupplierSendOutcome =
  | { ok: true; supplierOrderId: string; orderNumber: string | null }
  | { ok: false; error: "not_available" | "not_connected" | "not_found" | "in_progress" | "refused" | "unknown"; reason?: string }
  | { ok: false; error: "blocked"; blocker: SupplierBlocker };
export function sendOrderToSupplier(ctx, orderId: string, deps?: SupplierDeps): Promise<SupplierSendOutcome>;
export function previewSupplierOrder(ctx, orderId: string): Promise<{ provider: SupplierProvider; collectPiastres: number } | { blocker: SupplierBlocker } | null>;
export function answerUnknownSend(ctx, orderId: string, answer: { found: true; supplierOrderId: string } | { found: false }, deps?: SupplierDeps):
  Promise<{ ok: true } | { ok: false; error: "not_found" | "not_unknown" | "not_connected" | "no_such_order" | "number_in_use" | SupplierCallError }>;
export function handleSupplierOrderMyself(ctx, orderId: string): Promise<{ ok: true } | { ok: false; error: "not_found" | "already_sent" }>;
```

- [ ] **Step 1: Write the failing database tests.**
  - `"sends"`: the fake got one request with the right lines, cash, phone and governorate; the shipment is `assigned`, `carrier = 'taager'`, `external_id` set; one history event; no wallet entry appears.
  - `"two sends at once"` (fake `slow`): one request; the other gets `in_progress` or `already_sent`.
  - `"refused"`: reason saved in `last_error` and `needs_attention` true; the order is unchanged; sending again works.
  - `"the answer is lost"` (`timeout_after_saving`) and `"the adapter throws"`: `unknown`, state `unknown`; a second send is blocked and the fake still has one request.
  - `"a crash mid-send"`: a `creating` row 3 minutes old → `sendOrderToSupplier` answers `unknown`, saves that state and doesn't call the fake.
  - `"the order changed"`: a price edited after the preview is what gets sent; an order cancelled before the claim is `not_sendable`; a cancel during a `slow` send is refused and the order stays.
  - `"a seller-shipped pending row"` (no rider) is taken over; one with a rider is not.
  - `"it's there"`: a real number links and moves to `assigned`; an unknown number is `no_such_order`; a number on another order is `number_in_use`. `"it's not there"` clears the state and the next send works. Both on a normal order give `not_unknown`.
  - `"I'll handle it myself"`: Bosta then accepts the order and `sendOrderToSupplier` gives `self_handled`; on a sent or unknown order it gives `already_sent`.
  - `"isolation"`: seller B, and seller A with store `a2`, get `not_found` from all four functions for an order of `a1`.
  - `"switch off"`: `not_available`, no call.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement the claim.** One short transaction, then the call outside it:

```text
tx: SELECT order (id, store_id) FOR UPDATE → read lines, address, wallet payment, links, shipment
    → prepareSupplierOrder on what was just read; blocked → stop, nothing written
    → stale `creating` (older than 120 s) → write `unknown`, stop
    → insert or take over the shipment: carrier, status 'pending', external_state 'creating', create_attempts + 1
call adapter.sendOrder; anything thrown = unknown
sent    → external_id, external_state, code, event; then applySellerShipmentStatus(pending → assigned)
refused → external_state NULL, last_error, needs_attention; carrier back to 'seller'
unknown → external_state 'unknown', needs_attention
```

  Every write after the call has `WHERE external_state = 'creating'`. If the `sent` write fails, the row stays `creating` and becomes `unknown`; it must never fall back to sendable. `handleSupplierOrderMyself` and `answerUnknownSend` lock the order row the same way. `recordSupplierCall` hears `ok` after any answer.
- [ ] **Step 4: Run.** Expected: PASS. **Step 5: Commit** `feat(suppliers): send an order to a supplier once (F-99)`.

---

### Task 7: Follow orders and products

**Files:** Create `supplier-sync.server.ts`, `supplier-sync.integration.test.ts`. Modify `packages/lib/src/notifications/notifications.lib.ts` (+ its tests), `apps/dashboard/components/layout/notification-look.lib.ts`, `apps/dashboard/lib/push/push-alerts.lib.ts`, dashboard `ar.json`, `en.json`.

**Interfaces — Consumes:** Tasks 3–6; `bostaStatusPath` (already generic: the shortest legal way forward); `restoreStock`; `logServerError`. **Produces:**

```ts
export function applySupplierState(shipment: { id: string; orderId: string; sellerId: string; status: string; externalStateCode: number | null; externalState: string | null; carrier: string }, state: SupplierOrderState): Promise<{ status: string; moved: ShippingStatus[] }>;
export function syncSupplierOrders(options?: SupplierDeps & { limit?: number; staleMinutes?: number; deadlineMs?: number }): Promise<{ checked: number; moved: number; failed: number }>;   // 200, 15, 120_000
export function syncSupplierProducts(options?: SupplierDeps & { limit?: number; staleMinutes?: number; deadlineMs?: number }): Promise<{ checked: number; changed: number; failed: number }>;   // 500, 240, 120_000
```

- [ ] **Step 1: Write the failing database tests, orders.**
  - `assigned` → `out_for_delivery` → `delivered` moves order, lines and shipment once each; the same state again writes no event. A jump from `assigned` to `delivered` passes through `out_for_delivery`.
  - An earlier state after `delivered` changes nothing.
  - An unrecognised state (code 0, text "حالة جديدة") is saved as text, moves nothing and calls `logServerError` with the provider and text, no customer data.
  - `cancelled` before pickup cancels the order and puts the stock back once. `cancelled` after `out_for_delivery` moves nothing and sets `needs_attention`.
  - The supplier has no such order (`null`): `needs_attention`, no move.
  - A `creating` row older than 2 minutes becomes `unknown`; no send happens.
  - `invalid_login` stops that store's batch and the next store still runs; status `error` or no connection → not called.
- [ ] **Step 2: Write the failing database tests, products.**
  - Sold out → stock 0; back → 100; 49 left → 100; 60 left → untouched. A variant changes only its own stock.
  - Price up from 450 to 500 (profit 90): `min_price` 500, cost 410 from today, the seller's price unchanged; the seller's 480 gives one `supplier_price_low` bell, and none on the next run.
  - An id missing from a good answer is not available. A failed call changes nothing.
  - Unlinked and trashed products are skipped.
- [ ] **Step 3: Run.** Expected: FAIL.
- [ ] **Step 4: Implement.** Batches by integration, oldest `last_synced_at` first, stopping at the deadline. Stock is written under `setStockContext({ reason: "import", storeId })` with a condition on the current value, so a sale at the same moment isn't lost. The bell's dedupe key is `supplier_price_low:<productId>:<minimum piastres>`.
- [ ] **Step 5: The two bell messages** (both pushed as `account`; links: the product page, the store's Apps page).
  - `supplier_price_low`: «سعرك أقل من سعر المورد» / "Your price is below the supplier's"; «{product}: أقل سعر بقى {amount}. عدّل سعرك عشان تقدر تبعت الأوردرات.» / "{product}: the lowest price is now {amount}. Update yours so you can send orders."
  - `supplier_disconnected`: «{supplier} محتاج تسجيل دخول تاني» / "Sign in to {supplier} again"; «وقفنا تحديث المنتجات والأوردرات لحد ما تسجل دخول.» / "Products and orders stop updating until you do."
- [ ] **Step 6: Run** the suite, `src/notifications`, dashboard tests. Expected: PASS. **Step 7: Commit** `feat(suppliers): follow supplier orders and products (F-99)`.

---

### Task 8: Check it as a whole

- [ ] **Step 1: One full story as a test** (`supplier-story.integration.test.ts`): connect → add a product with 2 options → publish it → order → Bosta refuses it → send → delivered → the seller's cost for that day is the supplier's cost → disconnect → the next order of that product can go to Bosta.
- [ ] **Step 2: Run everything:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, then every database suite of `packages/lib` and `apps/backend`. Expected: all pass. Report failures that were there before separately.
- [ ] **Step 3: Read the whole diff** against the spec's §5 and CLAUDE.md rule 21: tenant checks, no secret or customer data in logs, no query per order in the orders list, nothing changed for orders without supplier lines.
- [ ] **Step 4: Record it:** `ROADMAP.md` F-99 (stage 1 built, not deployed; "no changelog"), its §6 and §7; `PLAN.md` §23; a short `docs/suppliers.md` on how to add an adapter.
- [ ] **Step 5: Commit** `docs: supplier engine, stage 1 (F-99)`. Then ask the owner about migration `0238` on production. Do not push.
