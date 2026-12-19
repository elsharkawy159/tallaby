# Growth plan, localized pricing, weekly AI credits: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Growth plan between Free and Pro, show prices in the visitor's currency from a hand-set table, bill monthly or yearly (10 x monthly), cap Free at 1 store, and reset AI credits weekly.

**Architecture:** `@workspace/lib/plans` stays the single source of limits (new `growth` entry, weekly credits). A new pure price-table module in `@workspace/lib/billing` drives display everywhere; billing code keeps USD cents and the existing `postStoreWalletEntry` claim per period. One helper, `effectivePlanId(seller, at)`, replaces every literal `isProActive` / `plan === 'pro'` decision.

**Tech Stack:** Next.js 16 (read `node_modules/next/dist/docs/` first), Drizzle + hand-written SQL migration, next-intl, vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-growth-plan-localized-pricing-design.md`

## Global Constraints

- Plans: Free $0.03 per order, Growth and Pro no order fee. Stores 1 / 5 / 10. AI credits weekly 30 / 150 / 500, shown monthly as weekly x 4 (120 / 600 / 2,000). Campaign emails 500 / 3,000 / 10,000. Store languages 2 / 3 / unlimited. Staff seats 2 / 5 / 10. `advancedSettings` and `removeTallabyBadge` stay false for all.
- Monthly prices (minor units): EGP 499 / 1,499; USD 10 / 29; SAR 35 / 109; EUR 9 / 27; AED 37 / 107. Yearly = 10 x monthly. Unknown country falls back to USD.
- The wallet is debited only the USD price: Growth 1000 / 10000 cents, Pro 2900 / 29000 cents (monthly / yearly). Money in integer cents; every charge claims `plan:<seller>:<period start>` through `postStoreWalletEntry`.
- Upgrade (Growth to Pro, monthly to yearly): immediate, full new price, new period now, no proration. Downgrade or cancel: at period end, no refund. Failed renewal: `PLAN_GRACE_DAYS` (3) then Free, yearly gets no extra grace.
- Weekly credits: Cairo week starts Saturday 00:00, no roll-over, bought credits untouched, not-activated Free limit 3 a week.
- Existing sellers above the Free store limit keep their stores; only creating more is blocked. Nothing is deleted.
- Migration `0216`: hand-written, idempotent, additive, mirrored in `packages/db/src/drizzle/schema.ts` and `relations.ts`; never run `drizzle-kit generate`; apply on production only with the owner's go (rolled-back dry run first), before deploying.
- Every string in `ar` and `en`; prices in copy are tokens, never typed numbers. Arabic brand name طلبي. Docs pages need ar + en, new `updated` date, then `pnpm --filter @workspace/lib docs:bundle`. Work on `main`, commit own files by path only (CLAUDE.md rules 6, 7, 13, 22, 23, 24).

## Review Focus

- Seller on Free with 3 existing stores opens the dashboard: nothing is locked or hidden; only "new store" is refused.
- A yearly renewal job runs twice in the same minute: charged once ($100 or $290), not twice.
- The first Saturday after deploy: a seller who spent 100 of 120 monthly credits gets one fresh weekly grant, not two, and bought credits are unchanged.
- A visitor from an unlisted country (or no country header) sees USD, not a blank or NaN price; a cookie override survives a reload.
- Pro seller downgrades to Growth then upgrades back before period end: the pending downgrade is cleared, no double charge.

---

### Task 1: Plans module (Growth, weekly credits, Free 1 store)

**Files:**
- Modify: `packages/lib/src/plans/index.ts`
- Modify (callers of `aiCreditsMonthly` / `AI_CREDITS_MONTHLY_NOT_ACTIVATED`): `packages/lib/src/billing/ai-credits.lib.ts`, `apps/dashboard/app/[locale]/(main)/settings/plan/plan-live.client.tsx`, `apps/dashboard/components/layout/ai-points-dialog.client.tsx`, `apps/dashboard/lib/mate/mate-prompt.lib.ts`, `apps/marketing/lib/marketing/pricing.lib.ts`, `apps/marketing/lib/marketing/compare.lib.ts`, `apps/marketing/lib/marketing/llms-txt.lib.ts`, `apps/admin/app/(dashboard)/settings/page.tsx`
- Test: `packages/lib/src/plans/plans.test.ts`

**Interfaces:**
- Produces: `PlanId = "free" | "growth" | "pro"`; `PlanLimits.aiCreditsWeekly: number`; `aiCreditsMonthlyShown(plan): number` (= weekly x 4); `AI_CREDITS_WEEKLY_NOT_ACTIVATED = 3`. `aiCreditsMonthly` and `AI_CREDITS_MONTHLY_NOT_ACTIVATED` are removed; fix every caller (grep both names).

- [ ] **Step 1: Write failing tests** in `plans.test.ts`: `getPlanLimits("growth")` equals the Global Constraints values; `getMaxStores("free") === 1`; `aiCreditsMonthlyShown` returns 120 / 600 / 2000; `resolvePlanId("GROWTH") === "growth"`; unknown still `"free"`; `canCreateStore("free", 3) === false` and `canCreateStore("free", 0) === true`.
- [ ] **Step 2: Run** `pnpm --filter @workspace/lib test plans` and confirm they fail.
- [ ] **Step 3: Implement** the `growth` entry and `aiCreditsWeekly` in `PLANS`, `aiCreditsMonthlyShown`, `AI_CREDITS_WEEKLY_NOT_ACTIVATED`; update the callers listed above to compile (display callers use `aiCreditsMonthlyShown`).
- [ ] **Step 4: Run** `pnpm --filter @workspace/lib test plans` and `pnpm typecheck`; expected pass (credit logic callers get fixed in Task 6, so keep them compiling with the weekly value for now).
- [ ] **Step 5: Commit** the changed files by path: `feat(plans): Growth plan, weekly AI credits, Free 1 store`.

### Task 2: Prices, intervals and the effective plan

**Files:**
- Modify: `packages/lib/src/billing/billing.lib.ts`
- Create: `packages/lib/src/billing/plan-prices.lib.ts`
- Test: `packages/lib/src/billing/billing.lib.test.ts`, `packages/lib/src/billing/plan-prices.lib.test.ts`

**Interfaces:**
- Produces in `plan-prices.lib.ts`: `type PaidPlanId = "growth" | "pro"`; `type PlanInterval = "monthly" | "yearly"`; `type PriceCurrency = "EGP" | "USD" | "SAR" | "EUR" | "AED"`; `PLAN_LOCAL_PRICES: Record<PriceCurrency, Record<PaidPlanId, number>>` (monthly, minor units); `planUsdCents(plan: PaidPlanId, interval: PlanInterval): number`; `planLocalPrice(currency, plan, interval): number` (yearly = 10 x monthly); `currencyForCountry(countryCode: string | null | undefined): PriceCurrency` (EG→EGP, SA→SAR, AE→AED, eurozone countries→EUR, else USD).
- Produces in `billing.lib.ts`: `GROWTH_MONTHLY_USD_CENTS = 1000`; `PlanDates` gains `planInterval?: PlanInterval | null`; `effectivePlanId(seller: PlanDates & { plan: string | null }, at?: Date): PlanId` (replaces the boolean logic of `isProActive`, which stays as `effectivePlanId(...) !== "free"` renamed `isPaidActive`; update its callers); `addPeriod(from: Date, interval: PlanInterval): Date`.

- [ ] **Step 1: Write failing tests**: `planUsdCents("growth","monthly") === 1000`, `("pro","yearly") === 29000`; for every currency `planLocalPrice(c,p,"yearly") === 10 * planLocalPrice(c,p,"monthly")`; every currency has both plans; `currencyForCountry("EG")==="EGP"`, `("DE")==="EUR"`, `("BR")==="USD"`, `(undefined)==="USD"`; `effectivePlanId` returns `"growth"` for an active Growth seller, `"free"` when expired past grace, the paid plan during grace; `addPeriod(d,"yearly")` is one year later (Feb 29 handled like `addOneMonth`).
- [ ] **Step 2: Run** `pnpm --filter @workspace/lib test billing` and confirm failure.
- [ ] **Step 3: Implement** the signatures above; `PRO_MONTHLY_USD_CENTS` stays exported and equals `planUsdCents("pro","monthly")`.
- [ ] **Step 4: Run** the same tests plus `pnpm typecheck`; pass.
- [ ] **Step 5: Commit** `feat(billing): plan prices table, intervals and effectivePlanId`.

### Task 3: Migration 0216 and schema

**Files:**
- Create: `packages/db/migrations/0216_growth_plan.sql`
- Modify: `packages/db/src/drizzle/schema.ts`, `packages/db/src/drizzle/relations.ts` (only if the table's relations change)

**Interfaces:**
- Produces: `sellers.plan_interval text NOT NULL DEFAULT 'monthly'` (guarded CHECK `monthly | yearly`); `sellers.plan_next text NULL` (guarded CHECK `free | growth | pro`) and `sellers.plan_next_interval text NULL` (same interval CHECK): the plan that takes over at period end; the existing `sellers.plan` check widened to allow `growth` (rebuild from its live definition, guarded). Drizzle fields `planInterval`, `planNext`, `planNextInterval`.

- [ ] **Step 1: Read** the live definition of the `sellers.plan` check (migration `0050` and any later widening; `grep -rn "sellers_plan" packages/db/migrations`) and write the SQL idempotently (`ADD COLUMN IF NOT EXISTS`, `DO $$ ... IF NOT EXISTS` for constraints).
- [ ] **Step 2: Dry run** against a database that is not production: `BEGIN; \i 0216...; ROLLBACK;` then twice for idempotency. Production is not touched in this task.
- [ ] **Step 3: Mirror** the columns in `schema.ts`.
- [ ] **Step 4: Run** `pnpm typecheck`.
- [ ] **Step 5: Commit** `feat(db): 0216 Growth plan columns` and update the "next free number" in `CLAUDE.md` rule 6 to `0217` with a one-line `0216` note (not applied anywhere).

### Task 4: Plan billing: start, schedule change, renew

**Files:**
- Modify: `packages/lib/src/billing/plan-billing.server.ts`, its callers (`grep -rn "startProPlan\|setProCancelAtPeriodEnd"`: dashboard plan actions, the renewal cron route)
- Test: `packages/lib/src/billing/plan-billing.integration.test.ts` (runs only with `TEST_DATABASE_URL`)

**Interfaces:**
- Consumes: `planUsdCents`, `addPeriod`, `effectivePlanId` (Task 2); columns from Task 3.
- Produces: `startPaidPlan(sellerId: string, actorId: string, plan: PaidPlanId, interval: PlanInterval): Promise<PlanActionResult>` (replaces `startProPlan`; charges immediately and starts a new period for an upgrade or a first purchase; same-plan same-interval returns `already_on_plan`); `scheduleDowngrade(sellerId: string, next: { plan: PlanId; interval?: PlanInterval } | null): Promise<PlanActionResult>` (replaces `setProCancelAtPeriodEnd`; `null` clears; `next.plan === "free"` also sets `planCancelAtPeriodEnd`); `renewOnePlan` charges `planUsdCents(plan, interval)` and applies `planNext` when due. `PlanActionResult` error union adds `"already_on_plan"` (keep the old names working for the dashboard).
- Charge claim, description and metadata carry the plan and interval.

- [ ] **Step 1: Write failing integration tests**: Growth monthly charges 1000 cents once; an upgrade Growth to Pro charges 2900 immediately and starts a new period with no credit for the old one; renewing twice in a row charges once; yearly renewal charges 29000 and moves expiry one year; `scheduleDowngrade` Pro to Growth keeps Pro until expiry and then renews as Growth at 1000; upgrading back before expiry clears `planNext`; insufficient balance returns `insufficient_balance` and changes nothing; renewal with too little balance enters grace for `PLAN_GRACE_DAYS` then ends on Free.
- [ ] **Step 2: Run** the file with `TEST_DATABASE_URL` set (local/test DB only); confirm failure.
- [ ] **Step 3: Implement** the functions above inside the existing transaction/lock pattern; Admin grant and end functions (`grantProPlan`, `endProPlan`) keep their names and also reset `planInterval`, `planNext`, `planNextInterval`.
- [ ] **Step 4: Run** the integration tests and `pnpm typecheck`; pass.
- [ ] **Step 5: Commit** `feat(billing): Growth and yearly plans, scheduled downgrades`.

### Task 5: Replace every Pro check with the effective plan

**Files:**
- Modify: every file from `grep -rn "isProActive\|plan === ['\"]pro['\"]\|plan: ['\"]pro['\"]\|\"pro\"" packages apps --include=*.ts --include=*.tsx` that decides a limit or a fee (known: `place-order.ts`, `order-lock.lib.ts`, `app-billing.server.ts`, `souq-sql.server.ts`, `souq-seller.server.ts`, `store-scope.server.ts`, `stores/server.ts`, `store-health.*`, `seller-broadcast.server.ts`, `seller-view.server.ts`, `mate-prompt.lib.ts`, `ai-credits.server.ts`, the agent meter)
- Test: update each file's existing test; add `packages/lib/src/orders/platform-fee-growth.test.ts`

**Interfaces:**
- Consumes: `effectivePlanId`, `PLANS`.
- Produces: no new exports. Rule per call site (spec "Growth elsewhere"): a check about the order fee or any limit reads `PLANS[effectivePlanId(...)]`; a check that gates a feature Pro alone had gives Growth Free's behaviour; Souq SQL keeps its own plan filter and treats Growth like the paid plans only if it concerned the order fee. Record the decision for each site in the commit body.

- [ ] **Step 1: Write failing tests**: a Growth seller's order places with fee 0 (like Pro) and a Free seller's with 3 cents; the order-lock treats Growth as unlocked like Pro; `getMaxStores` for Growth is 5.
- [ ] **Step 2: Run** `pnpm --filter @workspace/lib test` for those files; confirm failure.
- [ ] **Step 3: Implement** the replacements site by site; list the sites changed and any left deliberately in the commit message.
- [ ] **Step 4: Run** `pnpm lint`, `pnpm typecheck`, `pnpm test`; pass.
- [ ] **Step 5: Commit** `refactor(billing): read the effective plan everywhere`.

### Task 6: Weekly AI credits

**Files:**
- Modify: `packages/lib/src/billing/ai-credits.lib.ts`, `packages/lib/src/billing/ai-credits.server.ts`, `packages/lib/src/billing/billing.lib.ts`, `apps/dashboard/components/layout/ai-points-dialog.client.tsx`, the credits cron or reset code found by `grep -rn "monthly_grant\|monthlyPeriod"`
- Test: `packages/lib/src/billing/ai-credits.lib.test.ts` (create if absent), `ai-credits.integration.test.ts`

**Interfaces:**
- Produces: `cairoWeekKey(at?: Date): string` (format `YYYY-Www` where the week starts Saturday 00:00 Cairo); `nextWeekResetAt(at?: Date): Date`; `aiCreditAllowance` returns weekly allowances (the `month` input becomes `week`); `seller_ai_credits.monthly_*` columns are reused unchanged for the weekly pool (no migration; `reference` of the ledger grant is the week key); `AiCreditState` gains `resetsAt: string` (ISO) which the dialog renders as "resets in N days" plus the date and time in the seller's locale.
- Switch-over: the first call in a new period key grants the new week's allowance once (capped, never added to leftover month credits); bought credits untouched.

- [ ] **Step 1: Write failing tests**: `cairoWeekKey` is stable within a Saturday-to-Friday week and changes at Saturday 00:00 Cairo (test both sides of the boundary and a DST change in Egypt); `nextWeekResetAt` is the next Saturday 00:00 Cairo; a seller with 20 of 120 monthly credits left on the deploy day ends with exactly the weekly allowance after one call and again after a second call (one ledger row); a Growth seller gets 150; a not-activated Free seller gets 3; bought credits are unchanged; the dialog shows the reset text (component test or a pure formatter test).
- [ ] **Step 2: Run** and confirm failure.
- [ ] **Step 3: Implement** the signatures above; the legacy `YYYY-MM` period key reads as "previous period" so the switch grants once.
- [ ] **Step 4: Run** the tests, `pnpm typecheck`; pass.
- [ ] **Step 5: Commit** `feat(ai-credits): weekly reset with visible reset time`.

### Task 7: Currency detection and the price formatter

**Files:**
- Create: `apps/marketing/lib/marketing/currency.lib.ts`, `apps/marketing/lib/marketing/currency.server.ts`
- Modify: `apps/marketing/lib/marketing/exchange-rate.server.ts` (`getMarketingPriceVars` path), `apps/marketing/lib/marketing/pricing.lib.ts`
- Test: `apps/marketing/lib/marketing/currency.lib.test.ts`

**Interfaces:**
- Consumes: `currencyForCountry`, `planLocalPrice` (Task 2).
- Produces: `PRICE_CURRENCY_COOKIE = "tl_currency"` (domain `.tallaby.com`, 1 year); `resolveCurrency(input: { cookie?: string | null; country?: string | null }): PriceCurrency` (a valid cookie wins, else country, else USD); `formatPlanPrice(currency, minor, locale): string` (symbol and digits per locale, Latin digits like the site); `getVisitorCurrency(): Promise<PriceCurrency>` in the `.server.ts` file reading the cookie and the request country header (the same source `packages/lib/src/http/client-ip.lib.ts` or the marketing geo code already uses; find it before writing).
- Pricing pages that call `getVisitorCurrency()` are dynamic per visitor; no shared cache of the rendered price across countries.

- [ ] **Step 1: Write failing tests**: `resolveCurrency({cookie:"SAR",country:"EG"})==="SAR"`; `({cookie:"XXX",country:"EG"})==="EGP"`; `({country:null})==="USD"`; `formatPlanPrice("EGP",49900,"ar")` and `("USD",1000,"en")` equal the expected strings you pin from the site's existing formatter style.
- [ ] **Step 2: Run** `pnpm --filter marketing test currency`; confirm failure.
- [ ] **Step 3: Implement** the signatures above.
- [ ] **Step 4: Run** the tests and `pnpm typecheck`; pass.
- [ ] **Step 5: Commit** `feat(marketing): visitor currency and plan price formatter`.

### Task 8: Pricing page, compare table and copy

**Files:**
- Modify: `apps/marketing/app/[locale]/(marketing)/(site)/pricing/page.tsx`, `apps/marketing/components/marketing/pricing/plan-cards.tsx`, `compare-plans.tsx`, `compare-plans.lib.ts`, `compare-plans.test.ts`, the pricing messages in `apps/marketing/messages/marketing/` (`pricing.ar.json`, `pricing.en.json`; confirm names), `apps/marketing/components/marketing/site/json-ld.tsx`, `apps/marketing/lib/marketing/llms-txt.lib.ts`
- Create: `apps/marketing/components/marketing/pricing/billing-switch.client.tsx` (monthly / yearly toggle with a "2 months free" badge), `apps/marketing/components/marketing/pricing/currency-switch.client.tsx`

**Interfaces:**
- Consumes: Tasks 1, 2, 7.
- Produces: `PlanCards` renders three cards (Free, Growth, Pro) with the price for the selected interval and currency (yearly shows the per-month equivalent and the total); `COMPARE_GROUPS` rows become `{ id, free, growth, pro }` cells; `rowDiffers` compares all three; the plan bar and every `<table>` get a third column (`COLS` classes updated for three plan columns); the AI credits row shows monthly figures (`aiCreditsMonthlyShown`); the signup trigger accepts `plan="growth"`.
- Copy: both locales, short everyday words per the `content-writer` skill (load it); Arabic "Drag & Drop" rule and no "Shopify" in copy; competitor-name rules unchanged. JSON-LD offers list three plans in USD.

- [ ] **Step 1: Write failing tests** in `compare-plans.test.ts`: every row has a `growth` cell; `rowDiffers` is true for a row where only Growth differs; every `compare.rows.<id>` key exists in both locale files; the three-plan card test (render or data test) shows Growth and Pro yearly price = 10 x monthly in EGP.
- [ ] **Step 2: Run** `pnpm --filter marketing test compare`; confirm failure.
- [ ] **Step 3: Implement** the cards, switches, table and strings; row values for stores, AI credits, emails, languages, staff and order fee come from `PLANS`, not typed numbers.
- [ ] **Step 4: Run** the marketing tests, `pnpm lint`, `pnpm typecheck`, then open `/pricing` in the dev server at 360, 768 and 1440 px in `ar` and `en` and check three columns and RTL.
- [ ] **Step 5: Commit** `feat(marketing): Growth plan, local prices and yearly billing on pricing`.

### Task 9: Dashboard plan page

**Files:**
- Modify: `apps/dashboard/app/[locale]/(main)/settings/plan/` (page, `plan-live.client.tsx`, its server actions calling `startPaidPlan` / `scheduleDowngrade`), `apps/dashboard/messages/ar.json`, `en.json`
- Test: the page's existing test file or a new `plan.lib.test.ts` for the pure formatter

**Interfaces:**
- Consumes: Tasks 2, 4, 7 (move `formatPlanPrice`'s pure part to `@workspace/lib/billing/plan-prices.lib.ts` if the dashboard needs it).
- Produces: the page lists Free, Growth, Pro with a monthly / yearly switch; local price from the seller's saved currency (default from the IP country once, stored on the seller preference already used for locale if one exists, else a cookie), with the USD debit shown next to it ("you are charged $10"); buttons Upgrade, Downgrade at period end, Cancel, Undo; wallet shortfall opens the existing top-up flow; actions take the session seller only.

- [ ] **Step 1: Write failing tests** for the pure display logic: yearly Growth in EGP shows 4,990 and the debit $100; a Pro seller sees "Downgrade to Growth" scheduled text with the period end date; insufficient balance maps to the top-up prompt.
- [ ] **Step 2: Run** `pnpm --filter dashboard test plan`; confirm failure.
- [ ] **Step 3: Implement** the page and actions.
- [ ] **Step 4: Run** tests, `pnpm lint`, `pnpm typecheck`; click through upgrade, schedule, undo on a dev store (Free, Growth, Pro seller) in `ar` and `en`.
- [ ] **Step 5: Commit** `feat(dashboard): Growth and yearly plan picker`.

### Task 10: Docs, changelog and records

**Files:**
- Modify: docs pages under `apps/marketing/content/docs/{ar,en}/` for plans, AI credits and store limits (find with `grep -rln "Pro" apps/marketing/content/docs`), `packages/lib/src/docs/docs-bundle.generated.json`, `ROADMAP.md`, `PLAN.md` (§13.1 note, §22 checklist, §23 log)
- Create: changelog entry files under `apps/marketing/content/changelog/{ar,en}/` via the `changelog-entry` skill

- [ ] **Step 1: Update** each docs page in Arabic and English with a new `updated` date; short, answer first.
- [ ] **Step 2: Run** `pnpm --filter @workspace/lib docs:bundle` and the docs tests; pass.
- [ ] **Step 3: Add** the ROADMAP.md feature with status, §6 tasks and §7 log (migration `0216` noted as not applied anywhere), and the PLAN.md §13.1 note that Growth, weekly credits and the Free 1-store limit were approved on 2026-12-19.
- [ ] **Step 4: Changelog:** load the `changelog-entry` skill and follow it only after the owner says the feature is live; until then leave the entry out (rule 24: nothing not live yet).
- [ ] **Step 5: Run** `pnpm lint`, `pnpm typecheck`, `pnpm test`; pass. Commit `docs: Growth plan, weekly credits, localized prices`.

## Release (owner gate, not a task)

Dry-run `0216` on production in a rolled-back transaction, apply it with the owner's go, then deploy. The code tolerates the new columns only after `0216`, since Drizzle selects every `sellers` column.
