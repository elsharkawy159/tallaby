# Sales Platform, Phase 6: Dashboards, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An employee sees on partners.tallaby.com how far they are from their target and what they earned, and what each of their merchants does; a manager sees the same counts for the team, without anybody's money.

**Architecture:** One server module, `packages/lib/src/sales/performance`, turns saved credits and plan versions into a month's numbers. Every function takes who asks and finds by itself whom they may see. Own money and team counts come from different functions with different types, so a team answer has no field that could hold an amount.

**Tech Stack:** Postgres, Drizzle, zod 4, vitest 3, Next.js 16.5.1, next-intl 4, the partner site's own components.

**Spec:** `docs/superpowers/specs/2026-12-30-sales-platform-design.md` (§4, §5, §7, §11, §14, §16). The owner's request: `.superpowers/sdd/sales-platform/owner-prompt.md` §2, §6, §12, §15.

**Starts after** the leads plan (`2026-12-31-sales-platform-leads.md`) is finished and reviewed.

## Global Constraints

- All global constraints of the base, invites and leads plans bind here.
- Nobody on the partner site ever gets a salary, a total with salary, a cost, a private note or the reason of a pay change. Nothing outside `sales/private/` reads `sales_pay_private`.
- **A manager never gets a colleague's money**: no bonus, maximum bonus, weight, extra amount, or a number any of them can be worked out from. Counts and count targets only.
- Counts come from `sales_credits` alone, by its `month`, never from who owns a merchant now. Rejected credits don't count.
- Amounts are whole piastres from `calculateMonth` and `splitPending`; no second formula anywhere, SQL and browser included.
- Months are Cairo months. The current month shows what is so far, and says so.
- Shopper data, sales amounts, payment details and documents of a merchant are never read. The number of orders is a count.
- Pages ask for a capability (`can`), never a role name. Every query filters by the session's member or their team; an id from the address is checked, and out of reach answers "not found".
- Employees stay out until `sales_team_open` is on. A paused or ended person reaches only their past months, for 90 days.
- Lists are paged on the server. No query per row.
- Arabic and English, formal and short, with `content-writer`; charts with `dataviz`; light and dark; 390 and 1440 px.
- No migration is expected. If an index is needed, take the next free number by looking, and measure before and after.
- Commit by path on `main`; never push, deploy, send a real email or touch the live database.

## Review Focus

1. No plan for the month, or a target of 0: the page says that no target is set, never 0 % or a division by zero (Tasks 1 and 3).
2. Somebody who joined on the 20th sees the reduced target, and why it is lower than their colleague's (Tasks 1 and 3).
3. A merchant registered on 31 January at 23:59 Cairo and paid on 2 February: one registration in January, one payment in February, on every page alike (Task 1).
4. A merchant was moved to somebody else: the earned credit stays with the first employee, the merchant is in the second one's list only (Tasks 1 and 2).
5. Somebody changes team in the middle of the month: the new manager sees them, the old one gets "not found" (Task 4).

---

### Task 1: A month's numbers

**Files:** Create `packages/lib/src/sales/performance/{performance.lib.ts,own.server.ts,team.server.ts,index.ts}` with tests; modify `sales/server.ts`, `sales/index.ts`, `sales/privacy.integration.test.ts`, `sales/boundary.test.ts`.

**Interfaces:**
```ts
type KpiCount = { done: number; pending: number; target: number | null };   // pending: registrations only when an admin reopened one; target: after the month's share, rounded up; null: none, or 0
type MonthCounts = { month: string; registered: KpiCount; paying: KpiCount; share: { days: number; of: number; prorated: boolean } };   // prorated: a target is lower because of the days
type OwnMonth = MonthCounts & {
  money: null | {                                  // null: no plan in this month; all but `approved` and `pending` include waiting payments
    bonus: { registered: number; paying: number }; maxBonus: { registered: number; paying: number };
    extra: number; approved: number; pending: number;
    unlock: null | { bonus: KpiKey; key: KpiKey; needs: number; left: number }[];   // one for each bonus that has an unlock; left: 0 once it is open
    nextExtra: null | { key: KpiKey; left: number; amount: number };   // null: no extra rule, or its cap is reached
  };
  cohort: { registered: number; paidSince: number };      // of this month's registrations, how many have paid by now
};
getOwnMonth(userId, month): Promise<LeadResult<{ month: OwnMonth }>>
listOwnMonths(userId, { year? }): Promise<LeadResult<{ months: OwnMonth[]; years: number[] }>>   // newest first, from the joining month
getTeamMonth(userId, month): Promise<LeadResult<{ people: TeamPerson[]; total: MonthCounts; funnel: TeamFunnel }>>
getTeamPerson(userId, memberId): Promise<LeadResult<{ person: TeamPerson; months: MonthCounts[] }>>
type TeamPerson = { memberId: string; name: string; avatarUrl: string | null; status: SalesMemberStatus; month: MonthCounts; leads: { open: number; dueToday: number; late: number; contactedThisMonth: number } };
type TeamFunnel = { given: number; contacted: number; invited: number; registered: number; paid: number };   // leads given to one of its people in the month, by how far they got after that (D-6)
```
- `done` of paying holds approved and pending together, as progress; `pending` says how many of them still wait.
- The registration unlock counts approved payments for `approved`, and all for `pending`, as `splitPending` does.
- Conversion isn't a field: pages show "paid this month ÷ registered this month" and the `cohort` pair under two different names, because the first can pass 100 %.
- A closed month will be read from its saved row (phase 7). Keep the read of one month in one function, `readMonth`, so that phase changes one place.

- [ ] **Step 1: Failing tests.** The reference case (part-time, 60 and 30: 450 + 1,050 + 600, approved 2,100); 30 payments of which 12 pending, against a plain calculation in the test; exactly at target, one below the unlock, one below a group, an extra with a cap; no plan; target 0; joined on the 20th; the 31 January case; a rejected credit; a credit moved to a later month; a moved merchant; a plan version that starts next month; a person who changes manager; a paused and an ended person on day 90 and 91; the switch off.
- [ ] **Step 2: Privacy tests.** Each function joins the list in `privacy.integration.test.ts` (salary 98,765.43 in every form). A new test gives each team member different bonuses and walks the whole team answer: none of their amounts, weights or maximums is in it, by name or by value.
- [ ] **Step 3: Build.** Two queries for a team month however many people it has; the test counts them.
- [ ] **Step 4:** All sales suites, types, lint. Times for a team of 30 with 20,000 credits and 50,000 leads in the report.
- [ ] **Step 5: Commit** `feat(sales): a month's numbers for an employee and a team (F-202d)`

### Task 2: Merchants of an employee and a team

**Files:** Create `packages/lib/src/sales/performance/merchants.server.ts` with tests; `apps/partners/app/[locale]/(team)/team/merchants/{page.tsx,merchants.data.tsx}`; modify `nav.lib.ts`, messages.

**Interfaces:**
```ts
type SalesMerchant = {
  merchantId: string; name: string; industry: string | null; registeredAt: string; source: AcquisitionSource;
  payment: "none" | "waiting" | "counted" | "rejected"; paidAt: string | null; paidWith: "top_up" | "subscription" | null;
  plan: string; published: boolean; products: number; orders: number; lastActivityAt: string | null;
  contact: { phone: string | null; email: string | null } | null;   // null: in a team list, or the merchant deleted their account
  owner: { memberId: string; name: string } | null;                 // team list only
};
listSalesMerchants(userId, { scope: "own" | "team"; memberId?; stage?: "no_store" | "trial" | "no_payment" | "paying"; search?; page }): Promise<LeadResult<{ rows: SalesMerchant[]; total: number; counts: Record<string, number> }>>
```
- Who owns a merchant is `merchant_acquisitions.owner_member_id` now. Industry: the lead's, else the invite's, else empty.
- `rejected` shows without the typed reason. `lastActivityAt` is the newest of sign-in, product change and order; if no cheap source exists for one, leave it out and say so in the report.
- The amount of the first payment isn't in the answer.
- Order counts leave out cancelled orders, over all the seller's stores.

- [ ] **Step 1: Failing tests:** own, team, somebody else's (not found), a partner's merchant (never listed), a deleted merchant (no contact, name "Deleted account"), each stage, search by name, phone and email only within reach, pages, and a count of queries that doesn't grow with rows.
- [ ] **Step 2: Build the function and the page**: a table on a computer, short cards on a phone; call, WhatsApp and email buttons as in Leads; a link to the lead when there is one. Empty states say what to do next.
- [ ] **Step 3: The menu.** Overview, Leads, Merchants, Performance, Invites, Requests, Settings; Team first for a manager. On a phone: four places and "More". The nav test covers both roles.
- [ ] **Step 4:** Suites, types, lint, build, browser.
- [ ] **Step 5: Commit** `feat(partners): an employee's merchants (F-202d)`

### Task 3: The employee's overview and performance

**Files:** Modify `team/page.tsx`; create `team/performance/{page.tsx,performance.data.tsx,export/route.ts}`, `components/performance/*`; messages; modify the ended and paused page.

- **Overview,** in this order: today's follow-ups (as now); two progress cards, registrations and paying merchants, "12 of 20"; one line for the next step ("3 more paying merchants open the registration bonus", else "2 more for the next EGP 300", else what is left to the target); this month's bonus, approved and waiting, with what "waiting" means (14 days); conversion; the newest five leads; own link and code.
- **Performance:** a chart of registrations and payments against target for the last 12 months, and a table by month: counts, targets, each bonus, extra, approved, waiting. A month opens to how its bonus was worked out, in plain sentences. The state of a month is "So far" or "Not closed yet" until phase 7.
- **CSV** for the year: own numbers only, UTF-8 with a mark so Excel shows Arabic, cells safe against formulas; the address carries a year and nothing else; not cached. **Print** hides menu and buttons.
- **No plan yet:** counts without a target, and "Your target for this month isn't set yet. Ask your manager."
- **Paused or ended:** the page that says so, with past months below it for 90 days.
- No pay total and no word "salary" anywhere, in either language.

- [ ] **Step 1: Failing tests:** each state of the next-step line; the CSV (formula cell, Arabic, another person's year); access by status and day; no "salary" or «راتب» in the messages of these pages.
- [ ] **Step 2: Build.** Nothing above the fold moves while data loads.
- [ ] **Step 3:** Suites, types, lint, build; browser at 390 and 1440 px, both languages, light and dark; the print view.
- [ ] **Step 4: Commit** `feat(partners): an employee's targets, bonuses and months (F-202d)`

### Task 4: The manager's pages

**Files:** Create `team/people/{page.tsx,people.data.tsx}`, `team/people/[memberId]/page.tsx`; extend `team/merchants`; `team/people/export/route.ts`; messages.

- **Team:** month picker; registered and paying of the whole team against the sum of targets; the funnel of leads; a table of people (counts against targets, open leads, late follow-ups), sorted by any column; leads that wait to be assigned, with a link to the page that assigns them.
- **One person:** their counts by month, leads by status, and links to their leads and merchants. No money, and a line that says managers don't see it.
- **Merchants** gets "My merchants / My team's". **CSV** of a team month: counts and targets only.
- A manager's own money stays on their own Overview and Performance.
- A person without a target is shown as such and left out of the team's target sum, and the page says how many.

- [ ] **Step 1: Failing tests:** a specialist gets "not found" on every one of these addresses and answers; another team's person; a person who moved team; a manager who is in nobody's team; the CSV holds no amount.
- [ ] **Step 2: Build.**
- [ ] **Step 3:** Suites, types, lint, build; browser as in Task 3.
- [ ] **Step 4: Commit** `feat(partners): a manager's team pages (F-202d)`

### Task 5: The whole part together

- [ ] The journey in a browser with made-up people: an admin sets a part-time person's plan, they work a lead, the merchant signs up and pays through the real top-up code, the person's and the manager's pages change, the payment is approved after 14 days (by moving the clock in the data), and the bonus moves from waiting to approved.
- [ ] Every server answer of these pages and exports, as employee, manager, partner, paused, ended and signed out, searched for every private value, and for colleagues' amounts.
- [ ] Every existing partner and seller dashboard test unchanged and green.
- [ ] Records: ROADMAP F-202d and its log, `PLAN.md` §23, the runbook if anything changed.
- [ ] **Commit** `docs(sales): checks of the dashboards (F-202d)`
