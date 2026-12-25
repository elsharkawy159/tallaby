# Admin refactor (F-156) Implementation Plan

> **For agentic workers:** the lead session runs this with subagents (CLAUDE.md rule 21): one brief per task, at most 3 at once, reviewed and committed by the lead. Steps use checkbox (`- [ ]`) syntax.

**Goal:** a safe, consistent admin with a shorter menu, one component kit and one To do page.

**Architecture:** the server code stays. Fix unsafe actions first, promote the best existing parts into one kit, then swap the menu and convert pages group by group. No URL changes.

**Tech Stack:** Next.js 16.5.1 (App Router), React 19, Drizzle, `@workspace/ui`, vitest.

**Spec:** `docs/superpowers/specs/2026-12-25-admin-refactor-design.md`, approved 2026-12-25.

## Owner decisions

- D1: this way of working and the map are approved.
- D2: an online order counts as a sale only once paid (owner: "doesn't matter … do what you recommend").
- D3: delete the switched-off pages (Templates, Sections, External orders, Pricing calculator).
- D4: the affiliate page becomes a tab in Referrals.
- Standing, 2026-10-24: admins are **not** asked to type a reason. A destructive action asks for a plain confirmation and the audit row gets `ADMIN_DEFAULT_REASON`. This overrides the spec's "asks for a reason".

## Global Constraints

- Work in the main checkout on `main`. Agents never commit, push, deploy, migrate or write to production. Other sessions edit this checkout: touch only the task's files, and never use `git add -A`, `git stash` or `git reset`.
- No migration. No change to money or ledger rules, order side effects, emails or WhatsApp messages.
- No admin URL changes. A page keeps everything it can do today.
- Every loader and action checks the admin again on the server. Never trust ids from the client.
- Theme tokens only, light and dark, 360 px and up. English only.
- Money shows as `1,234 EGP`, with piastres only when not zero. Dates use Africa/Cairo.
- Read `node_modules/next/dist/docs/` before Next.js code. Keep the `instant` export and Suspense shape of each page.
- Tests before logic. Then admin `typecheck` and `test`, and eslint with no new errors (12 older ones exist).

## Review Focus

1. An order that has wallet, payment or Tallaby Pay rows: delete refuses and says to cancel it instead; nothing is deleted.
2. A mixed selection (some deletable, some not): nothing is deleted, and the message says which orders blocked it.
3. A moderator calling a settings, user or delete action directly: refused on the server, not only hidden.
4. Arabic names in tables, filters and headings: cut at their end, never overlapping the next column.
5. One failing query in To do or the badges: the other queues still show.

---

### Task 1: Safe, audited order and catalog changes (P1)

**Files:** `packages/lib/src/admin/admin.lib.ts` (+ test), `apps/admin/actions/{orders,products,customers,categories,brands,coupons,pending-carts,affiliates}.ts`, new `apps/admin/lib/orders/order-delete.lib.ts` (+ test), new `apps/admin/lib/auth/action-permissions.test.ts`, `orders/orders.client.tsx`, `sellers/[id]/seller-admin.lib.ts` (labels), `audit/page.tsx`.

**Produces:** audit actions `set_order_status`, `set_order_payment_status`, `update_order_pricing`, `delete_order`, `approve_products`, `set_product_direct_checkout`, `set_review_status`, `create_category`, `update_category`, `delete_category`, `create_brand`, `update_brand`, `delete_brand`, `set_brand_status`, `create_coupon`, `update_coupon`, `delete_coupon`, `set_affiliate_status`; `orderDeleteBlocker(facts): 'money' | 'active' | null`.

- [ ] An order can be deleted only when it is a test order or `cancelled`, and has no wallet, payment, refund, payout or Tallaby Pay rows and isn't paid. All or nothing, in one transaction that locks the rows.
- [ ] Each change writes its audit row in the same transaction as the change; before and after hold only the changed fields, with no customer contact details.
- [ ] Permission per action: orders and carts `canManageOrders`; products, reviews, categories, brands `canManageProducts`; coupons and affiliates `canManageSettings`; customers `canManageUsers`. Deleting orders needs `canManageUsers`, so a moderator can't.
- [ ] Remove server actions that nothing calls (`deleteProducts`, `deleteCustomers` and any other with no caller).
- [ ] Audit log: Change shows changed fields as `field: before → after`, shortened, full text on click, and never overlaps Reason.

### Task 2: Remove the switched-off pages (D3)

- [ ] Delete `(dashboard)/{templates,sections,external-orders,pricing-calculator}`, `(builder)/{templates,sections}`, their actions, validations, tests and menu entries. Move what the order invoice needs (`arabic-invoice*`, `PlacedExternalOrderResult`) to `orders/[id]/invoice/`.
- [ ] Keep `(builder)/stores` working: move out anything it imports first.
- [ ] `/templates`, `/sections`, `/external-orders` and `/pricing-calculator` redirect to `/`. `/integration-errors` keeps its redirect.
- [ ] Delete the unused files named in the spec §2.4 and empty files, each after a grep, and dependencies nothing imports (lockfile updated).

### Task 3: Paid online orders only (D2) and the admin kit (P2)

**Files:** `lib/analytics/{overview,overview-money,analytics}.server.ts`; new `apps/admin/components/admin-ui/*`; new `docs/admin-design.md`; Home, Analytics, Stores.

**Produces** (all from `@/components/admin-ui`):
- `AdminPage({ title, description?, actions?, tabs?, width?: 'default' | 'narrow', children })`
- `Panel`, `PanelHeader`, `PanelBody`, `Note`, `StatGrid`, `StatCard({ label, value, unit?, hint?, icon?, delta?, spark?, href? })`
- `StatusBadge({ kind, status })` over one map `statusMeta(kind, status): { label, tone }`, kinds `order | payment | site | store | wallet | topUp | payout | domain | integration | request | product`; `Pill({ tone })` for anything else
- `FilterBar({ search?, filters, param state in the URL })`, `EmptyState`, `LoadError`, `PageSkeleton`, `ConfirmAction`
- `format.ts`: `money(egp, currency?)`, `number`, `percent`, `date`, `dateTime`, `ago`

- [ ] One shared SQL condition: an order in `payment_processing` counts only when `payment_status = 'paid'`. Used by GMV, orders, average, chart, active stores, top stores, buyers, products and categories. Order outcomes still show every order.
- [ ] Kit with tests for `format` and `statusMeta`; an unknown status shows its own text in a neutral tone.
- [ ] `docs/admin-design.md`: tokens, the four page patterns, each part with one example.
- [ ] A test that fails when a file outside its list uses fixed palette classes (`bg-green-100` and similar); the list starts at today's files.
- [ ] Home, Analytics and Stores use the kit. Stores: one template filter instead of the button wall.

### Task 4: Menu, tab bars, To do, search (P3) — after tasks 1–3

**Files:** `_components/layout/*`, new `_components/section-tabs.tsx`, new `todo/`, new `account-deletions/`, new `_components/layout/command-search.client.tsx`.

- [ ] Menu exactly as the spec §4 (28 links); titles come from the menu config, one per page; browser tab `<page> · Tallaby Admin`.
- [ ] Shared tab bars: Wallets + To review; Shipping + Fulfillment; Apps (Integrations + App requests); Marketing (Ad campaigns + Media buyers); AI (Usage + Mate questions); Roadmap + Theme requests; Categories + Brands; Referrals + Affiliates.
- [ ] `/todo`: rows from every queue in the spec, oldest first, each loader guarded on its own; its total is the menu badge. No badge for new sellers, new customers or carts.
- [ ] `/account-deletions`: read-only list of requests with the date due. Cancelling waits for a review of the seller's own cancel path.
- [ ] Search with `Ctrl K`: pages, sellers, stores and orders; server action, admin only, at most 8 of each, 2 characters or more.
- [ ] Tests: every old link and every bell link resolves to a page; one active link per page.

### Task 5: List pages (P4)

Three commits: **5a** Sellers, Customers, Domains, Audit; **5b** Orders, Carts, Coupons, Payments; **5c** Products, Categories, Brands, Wallets.

- [ ] Kit header, stats, filter bar, table, badges and formatters; page changes from the spec §6.
- [ ] Before starting, list what each page can do; check the list again after.

### Task 6: Detail pages (P5)

Two commits: **6a** seller, store; **6b** order, customer, product.

- [ ] Pattern 2 of the spec. The seller page opens with contact, stores and whether they are live, days left, wallet, last order and last sign-in; plan controls move to a Plan tab.

### Task 7: Review queues and settings (P6)

Two commits: **7a** Top-ups, Tallaby Pay, Referrals and Affiliates, Media buyers, Theme and App requests, Ads, Fulfillment; **7b** WhatsApp, Billing, Health, Settings, Blog, Roadmap, Messages, AI, Shipping, Integrations.

- [ ] The colour test's list ends empty, apart from print-only invoice styles.
- [ ] Final check of every page at 360 and 1440 px, light and dark, then update `docs/admin-saas.md` §2.1 and the roadmap.
