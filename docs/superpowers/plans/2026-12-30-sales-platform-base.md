# Sales Platform, Phases 1 to 3, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Employees and their pay plans exist and are managed in Admin, salaries are private on the server, and every new merchant has a recorded origin, owner and credit.

**Architecture:** Shared logic lives in `packages/lib/src/sales`: pure rules in `*.lib.ts`, database code in `*.server.ts`, and everything that touches pay in `sales/private/`, a separate package export. Admin gets a new area, `/sales`. Attribution is written by the two existing places that create sellers, and first payments by the two existing places that confirm top-ups, each in its own savepoint.

**Tech Stack:** Postgres (hand-written SQL), Drizzle, zod 4, vitest 3, Next.js 16.5.1, react-hook-form, next-intl 4.

**Spec:** `docs/superpowers/specs/2026-12-30-sales-platform-design.md`. The owner's own words: `.superpowers/sdd/sales-platform/owner-prompt.md`.

**Later plans:** phases 4 to 8 (invites, leads, dashboards, months and reports, launch), each written when the one before it is done.

**Starts after** the partners step 1 plan is finished (its Tasks 11 to 13).

## Global Constraints

- Salary, internal total and cost are read only by `packages/lib/src/sales/private/`. Never in logs, audit text, bells, emails, caches, or any type the partner site can import.
- Money is integer piastres in code and `numeric(10,2)` in the database. No floats.
- Months and days are Africa/Cairo. A month key is `YYYY-MM`.
- Partners' commissions, links, codes and pages keep their exact behaviour. `tallaby_ref` keeps its rules: first valid link wins, 60 days.
- Nothing here may stop or slow a sign-up or a top-up: every read and write sits in its own savepoint, failures go to `logServerError` without values.
- Sellers are never refunded: no refund state, word or badge.
- Migrations: hand-written, idempotent, one transaction, `SET LOCAL lock_timeout`, additive, new tables with RLS on and no policies, mirrored in `schema.ts` and `relations.ts`. Check the next free number when the task starts (Careers is taking numbers from `0244` up at the same time) and record it in CLAUDE.md rule 6 and `docs/ops/migrations-log.md`.
- Ids from the browser are checked, never trusted. An admin can't act on their own employee record's pay, credits or months.
- Every string in Arabic and English, formal and short. WhatsApp is shown with its own logo.
- Commit by path on `main`; never push, deploy or touch the live database.

## Review Focus

1. A merchant who paid before this system tops up again: no credit (Task 5).
2. An employee link opened first, a partner link second: the partner gets the merchant (Task 4).
3. The attribution save fails during sign-up: the account is still made, and the daily job restores the owner (Task 4).
4. An admin without pay access opens, edits or saves an employee: no salary in the response, and the saved salary isn't cleared (Task 3).
5. A month with 0 targets, or a person who joined on the last day: no error, no extra bonus out of nothing (Task 1).

---

### Task 1: Roles and the bonus calculation

**Files:** Create `packages/lib/src/sales/{index.ts,roles.lib.ts,rules.lib.ts,month.lib.ts}` with tests beside them; modify `packages/lib/package.json` (`./sales`).

**Produces:**
```ts
type SalesRole = "specialist" | "manager";
type SalesCapability = "leads.own" | "leads.team" | "leads.assign" | "merchants.own" | "merchants.team" | "invites.send" | "targets.own" | "incentives.own" | "team.performance" | "reports.own" | "reports.team";
const SALES_ROLES: Record<SalesRole, { capabilities: readonly SalesCapability[] }>;
function can(role: SalesRole, capability: SalesCapability): boolean;

type KpiKey = "registered" | "paying";
type PayRules = { maxBonus: number; kpis: { key: KpiKey; target: number; weight: number; unlock?: { key: KpiKey; min: number } }[]; extra: { key: KpiKey; groupSize: number; amount: number; cap: number | null } | null; prorate: boolean };
const payRulesSchema: z.ZodType<PayRules>;
type Counts = Record<KpiKey, number>;
type MonthResult = { kpis: { key: KpiKey; done: number; target: number; max: number; earned: number; locked: boolean; unlockLeft: number }[]; extra: { groups: number; earned: number; toNext: number | null }; incentive: number };
function calculateMonth(rules: PayRules, counts: Counts, share?: { days: number; of: number }): MonthResult;
function splitPending(rules: PayRules, approved: Counts, all: Counts, share?: { days: number; of: number }): { approved: MonthResult; pending: number };
const PART_TIME_RULES: PayRules; const FULL_TIME_RULES: PayRules;

function cairoMonth(at: Date): string;                         // "2026-12"
function monthBounds(month: string): { start: Date; end: Date }; // UTC instants, end exclusive
function nextMonth(month: string): string;
function monthShare(month: string, joinedOn: string | null, endedOn: string | null): { days: number; of: number };
```

- [ ] **Step 1: Write the failing tests**

```ts
const c = (registered: number, paying: number) => ({ registered, paying });
it("pays the owner's example", () => {
  const r = calculateMonth(PART_TIME_RULES, c(60, 30));
  expect(r.kpis.map((k) => k.earned)).toEqual([45_000, 105_000]);
  expect(r.extra).toMatchObject({ groups: 2, earned: 60_000, toNext: 5 });
  expect(r.incentive).toBe(210_000);
});
it("full-time at target", () => expect(calculateMonth(FULL_TIME_RULES, c(100, 40)).incentive).toBe(300_000));
it("locks the registration bonus one below", () => {
  expect(calculateMonth(PART_TIME_RULES, c(50, 9)).kpis[0]).toMatchObject({ earned: 0, locked: true, unlockLeft: 1 });
  expect(calculateMonth(PART_TIME_RULES, c(50, 10)).kpis[0]).toMatchObject({ earned: 45_000, locked: false });
});
it("needs a complete group", () => {
  expect(calculateMonth(PART_TIME_RULES, c(50, 24)).extra).toMatchObject({ groups: 0, toNext: 1 });
  expect(calculateMonth(PART_TIME_RULES, c(50, 25)).extra.groups).toBe(1);
});
it("never pays extra for a zero target", () => {
  const rules = { ...PART_TIME_RULES, kpis: PART_TIME_RULES.kpis.map((k) => ({ ...k, target: 0, unlock: undefined })) };
  expect(calculateMonth(rules, c(9, 9)).incentive).toBe(0);
});
it("approved and pending always add up", () => {
  const r = splitPending(PART_TIME_RULES, c(50, 9), c(50, 26));
  expect(r.approved.incentive + r.pending).toBe(calculateMonth(PART_TIME_RULES, c(50, 26)).incentive);
});
it("shares a part month: 10 of 30 days", () => {
  const r = calculateMonth(PART_TIME_RULES, c(17, 7), { days: 10, of: 30 });
  expect(r.kpis.map((k) => k.target)).toEqual([17, 7]);
  expect(r.kpis[0].max + r.kpis[1].max).toBe(50_000);
});
it("bounds a Cairo month", () => {
  expect(cairoMonth(new Date("2027-01-31T21:59:59Z"))).toBe("2027-01");
  expect(cairoMonth(new Date("2027-01-31T22:00:00Z"))).toBe("2027-02");
});
```
Also: weights that don't total 100, a repeated KPI, a negative or fractional amount and `groupSize: 0` are refused by `payRulesSchema`; `cap` limits `extra.earned`; summer time (`monthBounds("2027-05").start` is `2027-04-30T21:00:00Z`); someone who joined after the month has 0 days and earns 0; every role's capabilities.

- [ ] **Step 2:** Run `pnpm --filter @workspace/lib test sales`. Expected: FAIL, modules missing.
- [ ] **Step 3:** Implement. Order inside `calculateMonth`: share, then maximum bonus rounded down once, then the split by weight with the last KPI taking the remainder, then `floor(max × min(done, target) ÷ target)`. Targets and unlocks round up. Reuse the Cairo helpers in `billing.lib.ts` where they fit.
- [ ] **Step 4:** Run the tests, lint and typecheck. Expected: PASS.
- [ ] **Step 5:** Commit `feat(sales): roles and the bonus calculation (F-202d)`.

### Task 2: Tables, access and private pay

**Files:** Create `packages/db/migrations/NNNN_sales_team.sql`, `packages/lib/src/sales/{access.server.ts,members.server.ts,templates.server.ts,server.ts}`, `packages/lib/src/sales/private/{pay.server.ts,index.ts}`, `packages/lib/src/sales/{migration,members,privacy}.integration.test.ts`, `packages/lib/src/sales/boundary.test.ts`; modify `schema.ts`, `relations.ts`, `packages/lib/package.json` (`./sales/server`, `./sales/private`), `admin.lib.ts` (audit actions).

**Tables** (all with created and updated times):
- `admin_grants` (user_id, permission in `sales.manage` | `sales.compensation`, granted_by; primary key on both)
- `sales_templates` (name, role, employment_type in `full_time` | `part_time` | `custom`, hours_per_day, rules jsonb, archived_at) and `sales_template_private` (template_id, monthly_salary)
- `sales_members` (id, user_id unique null, email unique on lower(email), name, phone, avatar_url, employee_number unique null, role, status in `invited` | `active` | `paused` | `ended`, manager_id, employment_type, hours_per_day, joined_on, ended_on, currency default `EGP`, referral_code unique `^E[0-9]{6}$`, locale)
- `sales_plan_versions` (id, member_id, effective_month, rules, template_id null, created_by; unique member and month) and `sales_plan_private` (version_id, monthly_salary null, notes, change_reason)

An employee code holds 0 or 1 or its length differs from a partner's, so `REFERRAL_CODE_RE` can never match it: one letter `E` and six digits, always containing at least one 0 or 1 (a check).

**Produces:**
```ts
getSalesMember(userId: string): Promise<SalesMember | null>          // no pay field in the type
linkSalesMember(userId: string, confirmedEmail: string): Promise<SalesMember | null>
hasGrant(q, userId, permission): Promise<boolean>
assertSalesAdmin(q, actorId, permission): Promise<void>              // throws SalesAccessError
rulesFor(memberId, month): Promise<PayRules | null>                  // newest version not after the month
createMember / updateMember / setMemberStatus (actorId, input): Promise<Result>
saveTemplate / applyTemplate(actorId, templateId, memberIds, month): Promise<Result>
// private:
getPay(actorId, memberId): Promise<{ salary: number | null; notes: string | null } | null>
setPay(tx, actorId, versionId, { salary, notes, reason }): Promise<void>
grantAccess / revokeAccess(actorId, userId, permission): Promise<Result>
```

- [ ] **Step 1: Write the failing tests.** Names: "a second run of the migration changes nothing"; "seeds the two templates with 3,500 and 7,000 in the private table only"; "a template change leaves existing people as they are"; "applying a template makes a version for next month"; "a version for a past month is refused"; "only pay access can grant pay access, never to oneself"; "an admin with only sales.manage can't read or write pay, and saving keeps the old salary"; "an admin can't change their own pay"; "an employee code never matches a partner code" (10,000 generated); "a person is linked only by a confirmed email, once"; "a manager must be an active manager and never the person themselves".
- [ ] **Step 2: Privacy tests.** `boundary.test.ts` walks the import graph from `apps/partners` and from `./sales/server` and fails on `sales/private`. `privacy.integration.test.ts` stores the salary 98765.43 and checks every function exported by `./sales/server` for the private field names and for the salary and salary-plus-bonus as piastres, plain, with separators and in Arabic digits.
- [ ] **Step 3:** Run them on the three private test databases (`run-int.sh`). Expected: FAIL.
- [ ] **Step 4:** Write the migration, the mirror and the code. Audit rows go through `writeAdminAudit` with `target_type = 'sales_member'` and fixed words for pay.
- [ ] **Step 5:** Run the tests, lint and typecheck. Expected: PASS.
- [ ] **Step 6:** Commit `feat(sales): team, pay plans and private salaries (F-202d)`.

### Task 3: Admin › Sales › People

**Files:** Create `apps/admin/app/(dashboard)/sales/` (`people/`, `people/new`, `people/[memberId]`, `templates/`, `access/`) in the feature split; modify the Admin navigation, `seller-admin.lib.ts` (audit labels) and the Admin messages.

**Consumes:** Tasks 1 and 2.

- List with search, role, status and manager filters. Form in eight sections: person, role (with what each role can do), employment, targets, KPIs, extra, preview, start month and notes. A template fills the rest; changed fields are marked, with "Back to the template" for one field or all. Save as a new template. Apply a template to picked people.
- The preview is a calculator: two numbers in, the result line by line, from `calculateMonth` in the browser. Expected conversion and each KPI's bonus are shown as derived values. Salary and total appear only when the server sent them.
- Without `sales.compensation`: the salary, total and notes are absent from the data, with one line saying who can see them.
- Access page: who has which access; giving and removing it.

- [ ] **Step 1: Write the failing tests:** weights of 30 and 60 show "Weights must add up to 100 %" and don't save; every action refuses a missing permission; each mistake `payRulesSchema` can find shows its own text in both languages, built from `path`, `code` and `expected` and never from the schema's English message, with the weight total shown live; a save without pay access sends no salary field and changes none; changing the template keeps the fields the admin edited only after asking; the serialized props for an admin without pay access hold no pay field.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Build it from `admin-ui` (Panel, SettingRow, SaveBar, UrlTabs), `form-field.tsx` and `DataTable`. No new package.
- [ ] **Step 4:** Run the tests, lint, typecheck and build. Take screenshots in Arabic and English at 390 and 1440 px, only against local values (ledger note R30).
- [ ] **Step 5:** Commit `feat(admin): sales people, templates and access (F-202d)`.

### Task 4: Where a merchant came from

**Files:** Create `packages/db/migrations/NNNN_merchant_origin.sql`, `packages/lib/src/sales/{origin.lib.ts,origin.server.ts}` and tests; modify `ensure-seller-account.ts`, marketplace `become-seller.server.ts`, the marketing, dashboard and marketplace `proxy.ts`, the marketing and dashboard sign-up files that carry `signup_ref`, `resolveReferrerForSignup`, the backend's daily job.

**Tables:** `merchant_acquisitions`, `merchant_acquisition_events`, `sales_credits` as in the spec, sections 7 and 8; column `sellers.signup_origin jsonb`. Account ids are plain, without a foreign key. `sales_credits` is unique on merchant account and kind.

**Produces:**
```ts
type SignupOrigin = { emp?: string; invite?: string; src?: FirstTouch };
type FirstTouch = { at: string; path: string; utm: Partial<Record<"source" | "medium" | "campaign" | "content" | "term", string>>; ref: string | null; ad: "google" | "meta" | "tiktok" | null };
function firstTouchFrom(url: URL, referrer: string | null, now: Date): FirstTouch;
function sourceOf(touch: FirstTouch | null): "paid_ads" | "organic_search" | "social" | "direct" | "other" | "unknown";
function parseSignupOrigin(raw: unknown): SignupOrigin;               // never throws, drops what it doesn't know
recordAcquisition(tx, merchantId): Promise<void>                      // reads the sellers row only
repairAcquisitions(limit?: number): Promise<number>
moveMerchant(actorId, { merchantAccountId, memberId, credit: { registered: boolean; paying: boolean }, reason }): Promise<Result>  // `paying` answers `no_payment` until Task 5 can find one
```
Cookies: `tallaby_src` and `tallaby_emp`, 60 days, the options of `tallaby_ref`, first valid value wins. Text fields are cut to 100 characters; only the click's network is kept, never its id.

- [ ] **Step 1: Write the failing tests.** "partner link beats employee link, in both orders"; "an employee link alone gives the employee a registered credit in the Cairo month"; "no credit for their own email or phone"; "a sign-up survives a failing save, and the repair restores the same owner and month"; "confirming the email in another browser keeps the origin"; "metadata with unknown keys, long text or a code that doesn't exist is dropped"; "an active employee's partner link takes no new merchants, a former employee's does"; "an ended person's link gives nothing, a paused person's does"; "a registration on the last day counts, the day after doesn't"; "an approved claim credits only what the admin ticked, and writes the event"; "deleting the merchant keeps the acquisition and the credit"; plus the whole existing referral suite, unchanged.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Invites and leads (order 3, 4 and 6 of the spec) are read through one function, `claimsFor(merchant)`, that later phases extend.
- [ ] **Step 4:** Run the suites, lint, typecheck of every app touched, and a real local sign-up in the browser for each path.
- [ ] **Step 5:** Commit `feat(sales): where every merchant came from (F-202d)`.

### Task 5: First payments

**Files:** Create `packages/db/migrations/NNNN_first_payments.sql`, `packages/lib/src/sales/first-payment.server.ts` and tests; modify `top-up.server.ts` (after the commission), `admin/top-ups.server.ts` (the same), the daily job.

**Table:** `merchant_first_payments` (merchant account id primary key, name, amount, kind in `top_up` | `subscription`, credited_at, top_up_id unique, rewardable, created_at). The migration fills it from history with `rewardable = false`.

**Produces:**
```ts
recordFirstPayment(tx, merchantId): Promise<void>        // earliest succeeded top-up ≥ the threshold; owner from the acquisition; makes the paying credit
approveDueCredits(now?: Date): Promise<number>           // pending → approved after validationDays, unless flagged
decideCredit(actorId, { creditId, decision: "approve" | "reject" | "reopen", reason }): Promise<Result>
repairFirstPayments(limit?: number): Promise<number>
```
Threshold and waiting days are settings (`sales_settings`, one row: 30000 piastres, 14 days), editable with `sales.manage` and audited.

- [ ] **Step 1: Write the failing tests.** "an old customer's next top-up gives no credit"; "EGP 300 counts, 299.99 doesn't"; "buying Plus at 499 counts as a subscription"; "a plan paid from a gift doesn't count"; "the same event twice gives one row and one credit"; "two top-ups at once give one"; "a missed first payment is repaired with the first, not the second, top-up"; "registered on 31 January 23:59 Cairo and paid on 2 February: January and February"; "a transfer approved in February is a February payment"; "a payment the day after the owner's last day gives them no credit"; "a failure inside never stops the top-up or the commission"; "Tallaby's own and test accounts don't count"; "approved on day 14, not before"; "a merchant who deleted the account is flagged, not approved"; "nobody approves or rejects their own credit".
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement; every read is inside the savepoint.
- [ ] **Step 4:** Run the wallet, top-up, referral, partner and sales suites on the three databases. Expected: PASS, with no change in any existing test.
- [ ] **Step 5:** Commit `feat(sales): first payments and bonus credits (F-202d)`.

### Task 6: Phase check

- [ ] Run lint, typecheck, unit and database suites for `lib`, `db`, `backend`, `admin`, `partners`, `dashboard`, `marketing` and `ecommerce`.
- [ ] Check in the browser, on local data: an admin adds an employee from the part-time template and changes the salary, a target and the extra; a second admin without pay access sees no salary in the page or its network responses; a merchant signs up from the employee's link and tops up EGP 300; the credit is pending.
- [ ] Review the whole phase against `owner-prompt.md` sections 2 to 6, 8, 11 and 15; list what later phases still owe.
- [ ] Update `ROADMAP.md` (F-202d) and `PLAN.md` §23, and write the go-live order into `docs/ops/partners-setup.md`: the three migrations before the deploy, then the first pay grant for the owner.
