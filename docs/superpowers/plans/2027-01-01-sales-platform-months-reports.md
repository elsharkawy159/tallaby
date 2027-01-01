# Sales Platform, Phase 7: Months and Reports, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An admin checks each employee's month, closes it for good and marks it paid; Admin shows what every channel, person and partner brings and costs; partners see their own reports.

**Architecture:** Closing copies a month's counts, rules and amounts into saved rows: the public part in `sales_months`, salary and total in `sales_month_private`. `closedMonths()` then answers from `sales_months`, which already stops late credits, plan changes and last-day changes everywhere. Anything found later becomes a row in `sales_adjustments`, never an edit. Reports read these rows, credits and the existing money tables; they change nothing.

**Tech Stack:** Postgres (hand-written SQL), Drizzle, zod 4, vitest 3, Next.js 16.5.1, the charts Admin already uses.

**Spec:** `docs/superpowers/specs/2026-12-30-sales-platform-design.md` (§3, §4, §5, §7, §8, §12, §14, §16); partner reports: `docs/superpowers/specs/2026-12-30-partners-design.md`. The owner's request: `.superpowers/sdd/sales-platform/owner-prompt.md` §5, §6, §14, §15.

**Starts after** the dashboards plan (`2027-01-01-sales-platform-dashboards.md`) is finished and reviewed.

## Global Constraints

- All global constraints of the earlier sales plans bind here.
- **Nothing here pays anybody.** "Paid" is a mark with a date and a reference.
- Salary, total and every cost need `sales.compensation`; without it the server doesn't load them. Bonus amounts need `sales.manage`. The partner site never gets a cost, a salary or a colleague's money.
- An admin never closes, marks as paid, corrects or decides a credit in their own month, and the server refuses it.
- A closed month is never changed, reopened or calculated again in place. Its page shows what was saved, not what today's rules give.
- A month can close from the first day of the next Cairo month. Every credit of that person's month must be approved or rejected, and the salary set.
- Every change locks the person (`lockMember`) before it reads, and is in the activity log in fixed words, without amounts.
- Whole piastres; a total above what `numeric(10,2)` holds is refused, not cut.
- Money kinds are never added together: top-ups received, balances not spent (gifts apart), what wallets were charged, plans charged.
- Reports cover at most 12 months at a time, run a fixed number of queries, and leave test accounts out.
- Admin in English; partner pages in Arabic and English. Charts with `dataviz`.
- Migration numbers: the next free one, by looking, when a task starts.
- Commit by path on `main`; never push, deploy, send a real email or touch the live database.

## Review Focus

1. A payment is confirmed in the same second as the month closes: it is in the closed month or in the next one, never in both and never in neither (Task 1).
2. A credit is rejected after its month closed and then given back: the two adjustments add up to zero (Task 2).
3. Somebody left and has no open month: the difference lands on a final settlement an admin can see and mark (Task 2).
4. A month with more payments than registrations: conversion above 100 % is explained, and the cohort number beside it is right (Task 4).
5. Merchants from before the system have no origin row: they count as "unknown", and no total loses them (Task 4).

---

### Task 1: Closing a month

**Files:** Create the migration, `packages/lib/src/sales/months/{months.lib.ts,months.server.ts,index.ts}`, `sales/private/months.server.ts`, tests; modify `closed-months.server.ts`, `credits.server.ts`, `origin.server.ts`, schema, relations, privacy and boundary tests, runbook, log, CLAUDE.md rule 6.

**Tables**
- `sales_months`: member_id and month (unique together), state (`review` | `closed`), counts, share, rules (the JSON as used), each bonus, extra, adjustments total, incentive total, plus role, manager, employment type and currency as they were; reviewed_by/at, closed_by/at, paid_at, paid_reference, paid_by. No row means open. Triggers: a closed row changes only its paid fields, and is never deleted.
- `sales_month_private`: month row id, salary, total, private note. Read only in `sales/private/`.
- `sales_adjustments`: member_id, month it is paid in (null: final settlement), for_month, amount (may be negative), kind (`credit_change` | `manual`), credit_id, reason, admin_id, created_at, paid fields for a settlement. Rows are only added. One per credit decision, by a unique key.

**Interfaces:**
```ts
type MonthRow = { memberId: string; name: string; month: string; state: "open" | "review" | "closed"; counts: Counts; approved: number; pending: number; adjustments: number; waiting: number; paidAt: string | null; problems: MonthProblem[] };
type MonthProblem = "credits_waiting" | "no_plan" | "no_salary" | "not_over" | "own_month" | "credit_outside_days" | "payment_without_credit";
listMonths(actorId, { month, managerId?, state?, page }): Promise<Result<{ rows: MonthRow[]; total: number }>>
startReview(actorId, { memberId, month }) / reopenReview(...)          // review is a label: a credit arriving puts it back to open
closeMonth(actorId, { memberId, month, seen }): Promise<Result>        // `seen`: the revision shown; `changed` when anything moved since
markPaid(actorId, { memberId, month, paidOn, reference }): Promise<Result>   // sales.compensation; can be corrected with a reason, logged
```
- `addCredit`, the nightly approval, `moveMerchant`, `savePlan` and the last-day changes take the person's lock before asking `closedMonths`, so closing and crediting wait for each other.
- `payment_without_credit`: a rewardable first payment in the month whose owner then was this person, with no credit. Shown, and doesn't block. `credits_waiting`, `no_plan`, `no_salary`, `not_over` and `own_month` block.
- A person who never worked in a month has no row for it.

- [ ] **Step 1: Failing tests:** the reference case closed and read back equal; each problem; a template, plan, salary and name changed after closing leave the saved month as it was; two admins at once; closing beside a payment, an approval, a move and a plan change, in both orders; total too large; every trigger; a manager who is also the admin.
- [ ] **Step 2: Build.** Migration run twice, after all earlier ones, and with the runbook's boxes.
- [ ] **Step 3:** All sales, referral, wallet and top-up suites; types; lint.
- [ ] **Step 4: Commit** `feat(sales): closing a month (F-202d)`

### Task 2: Corrections

**Files:** Create `months/adjustments.server.ts` with tests; modify `credits.server.ts` (`decideCredit`), `working-days.server.ts`.

- `decideCredit` on a closed month recalculates that month from its **saved** rules and the live credits, and adds the exact difference to what was saved and already corrected, in the next open month, or as a final settlement for somebody who has left. Zero difference: no row.
- A manual adjustment: amount, month it is for, reason of 3 to 500 characters, `sales.compensation`, never for oneself.
- A change of working days that would touch a closed month is refused as today.
- Left over from the leads plan, and needed before the push: what is forgotten with a merchant also covers `sales_credits.reason`, and never a lead or invite tied to another live merchant; a top-up that started in time and still waits counts as "the partner still earns" when a partner is reopened or a merchant is moved.

- [ ] **Step 1: Failing tests:** reject, take back, reject again (sums equal a full recalculation each time); a rejection that closes the unlock and drops an extra group; two rejections at once; a leaver; random histories against a plain calculation.
- [ ] **Step 2: Build; suites, types, lint.**
- [ ] **Step 3: Commit** `feat(sales): corrections after a month is closed (F-202d)`

### Task 3: Months, credits and settings in Admin; closed months for the employee

**Files:** Create `apps/admin/app/(dashboard)/sales/{months,credits,settings}/`; modify Admin's To do, the partner site's `readMonth`, performance page and CSV; texts.

- **Months:** month and team picker, one row a person with what blocks them, and one page a person: counts, how each bonus came about, adjustments, credits, and with pay access salary and total. Buttons: review, close (says that it can't be undone), mark as paid, add an adjustment.
- **Credits:** waiting, flagged, rejected; approve, reject, take back, with a reason. Merchant, payment day and who decided.
- **Settings:** smallest first payment, days to wait, days a lead's contact counts, through `saveSalesSettings`.
- **To do:** months ready to close, and flagged credits.
- **The employee** sees "So far", "Under review", "Closed" and "Paid on", adjustments with their reason for a credit, and "Adjustment by Tallaby" for a manual one, never its typed reason. A bell when a month is closed and when it is marked as paid, without the amount.

- [ ] **Step 1: Failing tests** of access for each page and action (no grant, `sales.manage`, `sales.compensation`, own month), and of the texts an employee gets.
- [ ] **Step 2: Build; suites, types, lint, builds; browser at 390 and 1440 px.**
- [ ] **Step 3: Commit** `feat(admin): months, credits and settings of the sales team (F-202d)`

### Task 4: Sales reports in Admin

**Files:** Create `packages/lib/src/sales/reports/` and `sales/private/costs.server.ts` with tests; `apps/admin/app/(dashboard)/sales/reports/`.

- **Filters:** dates, source, role (partner, employee), person, team, industry, payment type. They live in the address.
- **Merchants:** registered and paying by source, person, team, industry, payment type.
- **Conversion:** "paying this month ÷ registered this month" and, apart from it, "of those who registered in the month, paid within 30, 60, 90 days", each with one line that explains it. A cohort that isn't old enough yet says so and isn't counted as zero.
- **Still active** 30, 60 and 90 days after registering. Active: a sign-in, an order or a product change in the 30 days before that day; if the data can't answer that for the past, count from what it can and name the gap on the page.
- **Costs,** with pay access only: salaries, bonuses, extras, adjustments, partner commissions; per registered and per paying merchant. Open months are marked as estimates. Nobody to divide by: "—".
- **Money:** the four kinds of the constraints, each under its own name, with plan income per month.
- Contribution margin is left out, and the page says why.
- **CSV** of each table, safe against formulas; costs only with pay access; every export is logged.

- [ ] **Step 1: Failing tests** against a plain calculation over random data: every filter alone and two together; the sum over sources equals all merchants; 31 January and 2 February; a moved merchant; a merchant with a partner's commission and an approved double reward (one merchant, two costs); before go-live; deleted merchants; no pay access gives no cost field.
- [ ] **Step 2: Build.** Times at 50,000 merchants and 500,000 wallet rows, under 1 second a page; indexes if needed.
- [ ] **Step 3: Suites, types, lint, build; browser.**
- [ ] **Step 4: Commit** `feat(admin): sales reports and costs (F-202d)`

### Task 5: Reports for partners and managers

**Files:** Create `apps/partners/app/[locale]/(workspace)/reports/`, `packages/lib/src/partners/link-reports.server.ts` with tests; extend the manager's pages and `getSalesLinkClicks` use on the employee's performance page; texts.

- **Partner:** visits → sign-ups → stores → paying, by link name and by month, up to 12 months; commissions by month; CSV. Visits say that they are counted once a day per visitor and prove nothing for a payment. Names past the 50 a partner may have show as "Other" in visits.
- **Employee:** the same for their own link. **Manager:** counts by person and month with CSV, no money.

- [ ] **Step 1: Failing tests:** own data only; a name in the sign-ups that visits call "Other"; a month without visits; each partner's own percentage is used for nothing here, as commissions are read as written.
- [ ] **Step 2: Build; suites, types, lint, build; browser in both languages.**
- [ ] **Step 3: Commit** `feat(partners): reports (F-202d)`

### Task 6: The whole part together

- [ ] A full month in a browser with made-up people: counted, reviewed, closed, marked as paid, a credit rejected afterwards, the adjustment in the next month, and every report before and after.
- [ ] Every new answer and export searched for private values, as each kind of person.
- [ ] The runbook's boxes for the new migrations, as printed, on a copy at production's state.
- [ ] Records: ROADMAP, `PLAN.md` §23, migrations log, runbook.
- [ ] **Commit** `docs(sales): checks of months and reports (F-202d)`
