# Sales Platform, Phase 5: Leads, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin imports qualified leads from Excel or CSV and assigns them; employees contact, follow up and invite them on partners.tallaby.com; invited, registered and paid are set by the system alone.

**Architecture:** One server module, `packages/lib/src/sales/leads`, used by Admin and the partner site. Every function takes who asks and works out what they may reach by itself. A merchant's owner is still decided only by `claimsFor` in `origin.server.ts`, which learns one more claim: a lead. The file is read in the admin's browser; the server checks every row again.

**Tech Stack:** Postgres (hand-written SQL), Drizzle, zod 4, vitest 3, Next.js 16.5.1, next-intl 4, `xlsx` and `@dnd-kit` at the versions Admin already uses, Hono backend's worker.

**Spec:** `docs/superpowers/specs/2026-12-30-sales-platform-design.md` (§4, §5, §8, §10, §11, §12 "Leads", §14, §16). The owner's request: `.superpowers/sdd/sales-platform/owner-prompt.md` §8 and §10.

**Starts after** the invites plan (`2026-12-31-sales-platform-invites.md`) is finished and reviewed.

## Global Constraints

- All global constraints of the base and invites plans bind here, above all: pay is read only in `sales/private/`; partners' commissions, links and codes keep their exact behaviour; nothing may stop or slow a sign-up or a top-up.
- A specialist reaches their own leads; a manager their team's and the unassigned ones given to their team; an admin with `sales.manage` all. Every query filters by that; an id from the browser is checked, never trusted. A lead out of reach answers "not found".
- Statuses set by hand: new, contacted, no response, interested, follow-up needed, not interested. **Invited, registered and paid are set only by the system** and never go backwards by hand.
- One open lead per phone and per email, held by unique indexes on the normalised forms.
- An import holds at most 5,000 rows and 5 MB. The server takes batches and trusts nothing the browser checked.
- Contacts, follow-ups and lead counts are work numbers only: never part of a target or a bonus.
- Business contacts are personal data: never in a log, an error message, an audit text or an address bar. No export for employees; an admin's export is recorded.
- Employees stay out until `sales_team_open` is on.
- Partner site in Arabic and English, formal and short, with `content-writer`; Admin in English (ruling S10). WhatsApp shows its own logo.
- Take the next free migration number when Task 1 starts, by looking; other sessions take numbers too. New tables: RLS on, no policies, nothing granted to `anon` or `authenticated`.
- Commit by path on `main`; never push, deploy, send a real email or touch the live database.

## Review Focus

1. Phones lose their first zero in Excel, or arrive as `1.01E+09`, with Arabic digits, spaces, `+20` or `0020`: the same shop is found as one lead, and a number that can't be read is refused, never guessed (Tasks 1 and 3).
2. Two admins import overlapping files at once: no duplicate, no failed batch, and both counts are right (Task 3).
3. An employee types in a merchant after they signed up, to claim them: nothing is claimed (Task 2).
4. A lead is reassigned while the old owner has its page open: their next save is refused with a clear message, and nothing is lost of what they typed (Task 4).
5. A cell that starts with `=`, `+`, `-` or `@` comes back in an Excel download: it is text, never a formula (Task 3).

---

### Task 1: Leads in the database

**Files:** Create `packages/db/migrations/NNNN_sales_leads.sql`; `packages/lib/src/sales/leads/{leads.lib.ts,leads.server.ts,reach.server.ts,index.ts}` with tests; modify schema and relations, `sales/server.ts`, the privacy test, runbook, migrations log, CLAUDE.md rule 6.

**Tables**
- `sales_leads`: business name, contact name, email, email_key, phone, phone_key, industry (one of `INVITE_INDUSTRIES`), city, website, social links (five at most, one a line), source text, score 0 to 100, note, status, status_at, owner_member_id, team_manager_id (an unassigned lead given to a team), next_follow_up (a Cairo day), last_contacted_at, invite_id, merchant_account_id (plain uuid), import_id, created_by, created_at, updated_at. A lead needs a business or contact name, and a phone or an email.
- `sales_lead_activities`: lead_id (deleted with the lead), kind (`call`, `whatsapp`, `email`, `meeting`, `note`, `status`, `assignment`, `system`), text up to 2,000, from and to (status or member), actor (member, admin or none), created_at. Rows are only added.
- `sales_lead_imports`: file name, mapping, counts by result, who, started_at, finished_at.
- "Open" for the unique indexes: every status but not interested and paid.

**Interfaces:**
```ts
type LeadViewer = { kind: "member"; userId: string } | { kind: "admin"; userId: string };
type LeadStatus = "new" | "contacted" | "no_response" | "interested" | "follow_up" | "not_interested" | "invited" | "registered" | "paid";
const HAND_STATUSES: readonly LeadStatus[];
phoneKey(raw: unknown): string | null       // one form for every Egyptian way to write a number; other countries only with + or 00
emailKey(raw: unknown): string | null
createLead(viewer, input): Promise<LeadResult<{ leadId: string }>>            // refusals: is_lead (with "yours" or "another's", never whose), is_merchant, invalid + fields
updateLead(viewer, { leadId, seenAt, ...fields }): Promise<LeadResult>        // `changed` when somebody saved after seenAt
setLeadStatus(viewer, { leadId, status }): Promise<LeadResult>
logContact(viewer, { leadId, kind, text?, nextFollowUp?, status? }): Promise<LeadResult>   // one transaction
assignLeads(viewer, { leadIds, to: { memberId } | { teamManagerId } | null }): Promise<LeadResult<{ moved: number; skipped: number }>>  // 500 at most
listLeads(viewer, { search?, status?, ownerId?, industry?, city?, due?, sort?, page }): Promise<{ rows: LeadRow[]; total: number; counts: Record<LeadStatus, number> }>
getLead(viewer, leadId): Promise<LeadDetail | null>
```
Decisions: search by name, phone or email through the keys and a trigram index only if one is already used in the project, else a prefix search. Moving a registered or paid lead doesn't move the merchant. A person who leaves keeps nothing: their open leads become unassigned and stay with their manager's team, in the same transaction that ends them. A manager may assign only inside their own team. An employee may add 50 leads a day by hand.

- [ ] **Step 1: Failing tests.** "one phone in twelve writings is one key"; "a number that lost digits to Excel is refused"; "one open lead per phone and per email, also for two at the same moment"; "an existing merchant is refused"; "a specialist reads, changes and counts only their own; a manager their team's and its unassigned; an outsider gets not found"; "invited, registered and paid can't be set or left by hand"; "a save after somebody else's is refused"; "a contact, its follow-up and its status are saved together or not at all"; "a leaver's open leads go to their team"; "no answer holds a pay field"; "no log or error holds a phone or an email"; the migration twice, and as one transaction.
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run them and all sales suites: PASS. Show the plan of `listLeads` on 100,000 leads: every filter under 50 ms.
- [ ] **Step 5:** Commit `feat(sales): leads, their history and who may reach them (F-202d)`.

### Task 2: Leads and merchants

**Files:** Modify `origin.server.ts` (`claimsFor`, `saveAcquisition`), `invites/invites.server.ts` (`createInvite` with a `leadId`), `first-payment.server.ts`, the daily repair in `apps/backend/src/worker/loops.ts`; create `leads/system.server.ts` with tests.

**Interfaces:**
```ts
createInvite(sender, { ...TeamInviteInput, leadId?: string })      // the sender must own the lead; the lead gets "invited" once the email is sent
leadClaim(q, merchant): Promise<Claim | null>                       // method "lead", source: the first touch
markLeadFor(tx, merchantId, "registered" | "paid"): Promise<void>   // in a savepoint, never throws
repairLeads(limit?): Promise<number>                                // daily: what was missed, and leads never touched for 12 months
```
Decisions:
- The claim is number 6 of §8, after every partner, invite, typed code and link: the same **confirmed** email, the lead older than the sign-up, assigned, and a contact logged by its owner within the 60 days before the sign-up.
- A lead with the same phone but another email only makes a suggestion for Admin (Task 6).
- Whoever wins, the lead becomes registered, then paid, and shows the merchant to its owner only when the merchant is theirs; else it says "Signed up another way".
- A cancelled or undelivered invite takes the lead back to "contacted", by the system.

- [ ] **Step 1: Failing tests.** the order of §8 with a lead in every mix; "a lead made after the sign-up claims nothing"; "a contact 61 days ago claims nothing"; "a phone alone claims nothing"; "a lead's failure never stops a sign-up or a top-up"; "registered and paid once, also from the repair"; "never paid before registered"; "an invite of somebody else's lead is refused"; "untouched for 12 months is deleted with its history; one with a contact isn't".
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run them with every origin, invite, credit and referral suite: PASS. Time a sign-up before and after: no more than 5 ms.
- [ ] **Step 5:** Commit `feat(sales): a contacted lead counts for its employee (F-202d)`.

### Task 3: Import and Admin › Sales › Leads

**Files:** Create `packages/lib/src/sales/leads/{import.lib.ts,import.server.ts}` with tests; `apps/admin/app/(dashboard)/sales/leads/` (list, one lead, `import/`), its actions in the way of `sales.server.ts`.

**Interfaces:**
```ts
guessColumns(headers: string[]): Partial<Record<LeadField, number>>      // Arabic and English names
readRow(cells: unknown[], mapping): { lead: LeadInput } | { wrong: { field: LeadField; reason: string }[] }
checkImport(actorId, rows: ImportRow[]): Promise<Result<{ results: RowResult[] }>>   // new | duplicate_in_file | is_lead | is_merchant | wrong
startImport / importBatch(actorId, { importId, rows, assignTo? }) / finishImport       // 200 rows a batch, safe to send twice
exportLeads(actorId, filter): Promise<Result<{ rows: LeadExportRow[] }>>              // recorded: who, how many, which filter
```
Decisions: steps are File, Columns, Check, Import, Done. The file is read in the browser in a worker, first sheet by default with a choice, cells as text so numbers keep their digits. The check shows counts, the first rows of each result, and a download of the refused rows with the reason. Assigning at import: nobody, one person, a team, or evenly among chosen people. Closing the page half-way leaves a clear state: what is in stays, and the same file can be sent again.

- [ ] **Step 1: Failing tests.** Arabic headers; a file with a title line above the headers; duplicates inside the file and against leads and merchants; the Review Focus cases 1, 2 and 5; a batch sent twice; 5,001 rows; a file that isn't what its name says; "even sharing differs by at most one"; "an admin without `sales.manage` gets nothing, also from each action"; "an export is recorded without the contacts".
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run them and Admin's suites: PASS. Import a real 5,000-row file in the browser, with bad rows, in Arabic and English.
- [ ] **Step 5:** Commit `feat(admin): import and assign leads (F-202d)`.

### Task 4: An employee's leads

**Files:** Create `apps/partners/app/[locale]/(team)/team/leads/{page.tsx,leads.data.tsx,[leadId]/page.tsx}`, `components/leads/*`, `actions/leads.ts`; modify the team menu, `team/page.tsx`, both message files.

Decisions: the list opens on "To follow up today" (overdue first), then newest. Search, filters and pages live in the address without the search text. The lead page: contact details, buttons for WhatsApp, call and email that open the app and then offer "Record the contact" with outcome, note and next follow-up in one short form; history below; "Invite" opens today's invite window, filled in. Refused saves keep what was typed. On a phone the list is cards and the three contact buttons are within reach of a thumb. A day with nothing to follow up says so, with the way to all leads.

- [ ] **Step 1: Failing tests.** each action as owner, colleague, manager, partner, paused and signed-out; the Review Focus case 4; "the search text isn't in the address or a log"; every status has its text in both languages; a phone opens the right WhatsApp address.
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run them and the app's suites: PASS. Look at 390 and 1440 px, both languages, light and dark, and by keyboard.
- [ ] **Step 5:** Commit `feat(partners): employees work their leads (F-202d)`.

### Task 5: Board, many at once, and the manager

**Files:** Create `components/leads/board.client.tsx`, `components/leads/bulk.client.tsx`, `team/leads/assign/page.tsx`; modify the list, `apps/partners/package.json` (`@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`).

Decisions: list and board are two views of the same filters. A column shows 50 cards and "Show more". The system's columns take no drops and say why. Every card has a "Move to" menu, which is the way for phones, keyboards and screen readers. Many at once (100 at most, on the page): status, follow-up day; for a manager also assign. The answer says how many were changed and why the rest weren't. A manager's page: unassigned leads of the team, each person's open and overdue counts, assign to one or share evenly.

- [ ] **Step 1: Failing tests.** a drop into and out of a system column; a refused move puts the card back and says so; many at once with some out of reach; "a manager can't assign to another team"; "a specialist gets not found on the assign page"; right-to-left columns.
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run them: PASS. Look as in Task 4; move a card by mouse, touch and keyboard.
- [ ] **Step 5:** Commit `feat(partners): lead board and assigning for managers (F-202d)`.

### Task 6: Conflicts and requests in Admin

**Files:** Create a migration for `sales_merchant_requests` (member, merchant email or store address as typed, reason, state, decided by, when, why); `packages/lib/src/sales/requests.server.ts` with tests; `apps/admin/app/(dashboard)/sales/conflicts/`; an "Ask for a merchant" form on the partner site.

**Interfaces:**
```ts
askForMerchant(userId, { merchant, reason }): Promise<Result>   // the same answer whether or not the merchant exists; 10 a day
listCases(actorId, { kind?: "conflict" | "phone_match" | "request" | "left", page }): Promise<Result<{ rows: CaseRow[]; total: number }>>
decideCase(actorId, { caseId, give: boolean, credit?, doubleReward?, reason }): Promise<Result>   // giving goes only through moveMerchant
```
Decisions: four kinds of case in one list: a partner won over an employee; a lead with the merchant's phone; an employee's request; an unpaid merchant of somebody who left. The page shows both sides and what giving would credit, before the button. The reason is needed. Nobody decides a case of their own (self-approval rule). The employee sees "Asked", "Given to you" or "Not given" with the reason. Admin › To do counts open cases.

- [ ] **Step 1: Failing tests.** "asking tells nothing about whether a merchant exists"; "two admins decide one case: one decision"; "own case refused"; "a double reward needs its own reason"; "giving twice credits once"; "a decided case never comes back".
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run them with every origin and credit suite: PASS. Look at both pages in a browser.
- [ ] **Step 5:** Commit `feat(admin): conflicts and requests for merchants (F-202d)`.

### Task 7: Check of the phase

- [ ] The runbook with every new migration in order, rehearsed as printed on a fresh local copy.
- [ ] Owner's flow 3 (import and assign), then 5 to 7 from a lead to a paying merchant, in both languages, phone and desktop; every test of the phases before unchanged.
- [ ] What the server really sends to a specialist and a manager on every page, searched for pay, admin notes and other people's leads.
- [ ] ROADMAP.md (F-202d) and PLAN.md §23; the privacy page's line on where business contacts come from goes on the launch plan's list; no docs page and no changelog yet.
- [ ] Commit `docs(sales): leads, records and setup steps (F-202d)`.
