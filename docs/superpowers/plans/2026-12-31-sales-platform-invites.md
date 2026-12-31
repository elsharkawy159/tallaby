# Sales Platform, Phase 4: Invites and Employee Access, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Employees can sign in to partners.tallaby.com, employees and partners can invite a merchant by email, and the merchant opens one link, picks a password and gets a store that counts for the right person.

**Architecture:** Invites are one table and one server module, `packages/lib/src/sales/invites`, used by both kinds of sender. The emailed link opens a page on tallaby.com that makes a confirmed login and then runs today's `completeSignup`, so there is one way to make a store. Who owns the merchant is still decided only by `claimsFor` and `resolveReferrerForSignup`, which learn about invites. The partner site gets a second kind of session, the employee, beside the partner.

**Tech Stack:** Postgres (hand-written SQL), Drizzle, zod 4, vitest 3, Next.js 16.5.1, Supabase Auth, next-intl 4, React Email, Hono backend.

**Spec:** `docs/superpowers/specs/2026-12-30-sales-platform-design.md` (§4, §5, §8, §9, §13, §14) and, for partners, `docs/superpowers/specs/2026-12-30-partners-design.md` ("Invite merchant", §5, §6, §9). Where they differ on invites, the newer one (sales platform) wins.

**Starts after** the base plan (`2026-12-30-sales-platform-base.md`) is finished and reviewed.

## Global Constraints

- All global constraints of the base plan bind here, above all: pay is read only in `sales/private/`; partners' commissions, links and codes keep their exact behaviour; nothing may stop or slow a sign-up or a top-up.
- An invite link is **only ever emailed**. Its token never appears in a page, a response, a log or a list of the person who invites. Only its SHA-256 is saved.
- Token: 32 random bytes, used once. An employee's link lasts 14 days, a partner's 60 days. Sending again cancels the older link.
- Limits: 50 invites a day per employee; 20 emails a day per partner; 500 a day from all partners; one invite per address every 30 days from all partners together. All are settings in code.
- A partner never learns whether an address has an account: existing account, opted out and bounced all read "Not delivered". An employee sees "This merchant is already on Tallaby".
- Nobody but the merchant ever sees or sets the merchant's password.
- An invited merchant counts for nothing until the `sellers` row exists.
- The merchant's name in an email is plain text, 60 characters, no links. No personal message in the email.
- Employees stay out until `sales_team_open` (`platform_switches`) is on; partners' invites follow `partners_open`.
- Every string in Arabic and English, formal and short, with `content-writer`. WhatsApp shows its own logo. Admin stays English (ruling S10).
- Commit by path on `main`; never push, deploy, send a real email or touch the live database.

## Review Focus

1. A mail program opens the link before the merchant does: the link still works (Task 4).
2. The store address is taken half-way, after the login exists: the same link continues, no second login (Task 4).
3. An employee opens the merchant's link in their own signed-in browser: nothing is linked to the employee's login (Task 4).
4. A partner's invite and an employee's invite to one address: the partner wins, the conflict is recorded (Task 2).
5. One login that is both a partner and an employee: both menus are reachable, and neither shows the other's private data (Task 1).

---

### Task 1: Employees on the partner site

**Files:** Modify `apps/partners/lib/auth/session.lib.ts`, `session.server.ts`, `page-access.lib.ts`, `components/shell/nav.lib.ts`, `nav.client.tsx`, `account-menu.client.tsx`, `app/[locale]/(workspace)/layout.tsx`; create `app/[locale]/(team)/layout.tsx`, `(team)/team/page.tsx` (own link, code, what is coming), `(team)/team/settings/page.tsx`; `packages/lib/src/sales/session.server.ts` with tests; the invitation email in `packages/emails`; `apps/admin/app/(dashboard)/sales/_lib/sales.copy.ts`.

**Interfaces:**
```ts
// sales/session.server.ts, exported from ./sales/server
type TeamMember = { id: string; name: string; role: SalesRole; status: "active" | "paused" | "ended"; code: string; managerId: string | null; endedOn: string | null };
getTeamMember(userId: string): Promise<TeamMember | null>          // null while sales_team_open is off, or 90 days after the last day
sendTeamInvitation(actorId: string, memberId: string): Promise<Result>   // sales.manage; again at most once every 10 minutes
// apps/partners
requireMember(capability?: SalesCapability): Promise<TeamMember>   // redirects like requirePartner
```
Decisions: pages for employees live under `/team`; a person who is both sees a switch "Partner / Sales team" in the account menu, and lands where they were last (cookie, no authority). The invitation email holds a normal set-password link of Supabase for a login that doesn't exist yet, or asks an existing login to sign in. `linkSalesMember` stays the only thing that links (ruling S7).

- [ ] **Step 1: Failing tests.** "an employee without a partner row lands on /team, not /join"; "a partner who isn't an employee gets a not-found page on every /team address"; "one login with both reaches both"; "while the switch is off an employee sees the same as anybody else"; "paused: a page that says so, own past months later"; "ended 91 days ago: no access"; "no answer of these functions holds a pay field" (privacy test); "the invitation can't be sent twice within ten minutes"; every redirect case of `session.lib.test.ts` still passes unchanged.
- [ ] **Step 2:** Run them: FAIL. **Step 3:** Implement. **Step 4:** Run them, and the whole partners app suite: PASS. Look at 390 and 1440 px, Arabic and English, light and dark.
- [ ] **Step 5:** Commit `feat(partners): employees sign in to the partner site (F-202d)`.

### Task 2: Invites in the database, and who owns the merchant

**Files:** Create `packages/db/migrations/NNNN_merchant_invites.sql`, `packages/lib/src/sales/invites/{invites.lib.ts,invites.server.ts,index.ts}` with tests; modify `origin.server.ts` (`claimsFor`), `referrals.server.ts` (`resolveReferrerForSignup`), schema and relations, runbook and logs.

**Tables:** `merchant_invites` (id, sender kind `partner` | `employee`, sender id, channel `email` | `whatsapp`, merchant name, business name, email and its normalised form, phone and notes for employees only, locale, source name, token hash unique, state `queued` | `sent` | `not_delivered` | `opened` | `registered` | `cancelled`, the private reason, sent, reminded, opened, expires and registered times, merchant account id plain) and `merchant_invite_opt_outs` (hash of the address, time).

**Interfaces:**
```ts
createInvite(sender: { kind: "partner" | "employee"; id: string }, input): Promise<Result<{ inviteId: string }>>
listInvites(sender, { page, state }): Promise<{ rows: InviteRow[]; total: number }>   // no token; for partners one word for every failure
cancelInvite(sender, inviteId): Promise<Result>
readInvite(token: string): Promise<OpenInvite | { state: "invalid" }>                  // never uses it up
useInvite(tx, { inviteId, merchantAccountId }): Promise<void>                          // in the sign-up's savepoint
```
Decisions: the invite travels in `signup_origin.invite`, which exists already. A partner's invite sets `referred_by` through `resolveReferrerForSignup`, after a typed code and a saved link, and by confirmed email when the merchant signed up without the link; the oldest unexpired one wins. A failure in any of this follows Task 4 of the base plan: the store is always made.

- [ ] **Step 1: Failing tests.** "the token isn't in the database"; "sending again cancels the older link"; "50, 20 and 500 are refused at the next one, also when two arrive together"; "a second partner inviting the same address within 30 days gets Not delivered"; "existing account, opted out and bounced look the same to a partner"; "an employee is told the merchant is already on Tallaby"; "a shopper's address can be invited"; "partner's code, link, invite; then employee's invite, link: each beats the next"; "partner's and employee's invites: the partner owns, the conflict is saved"; "an expired or cancelled invite gives nothing"; "the sender's own address is refused"; "an ended employee's invites stop counting that day"; "a merchant without an invite: `referred_by` exactly as before"; "a failure inside never stops the sign-up"; "partner A can't list or cancel partner B's".
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** sales, referral, partner and seller suites on three databases, existing tests unchanged: PASS.
- [ ] **Step 5:** Commit the migration alone, then `feat(sales): invites and who they count for (F-202d)`.

### Task 3: The emails

**Files:** Create `packages/emails/src/MerchantInviteEmail.tsx` (invite and reminder, Arabic and English) with test and preview; `apps/backend/src/lib/emails/merchant-invites.ts` with test; modify `worker/loops.ts`; create `apps/marketing/app/[locale]/invite/stop/[token]/page.tsx`.

Decisions: the backend makes the token when it sends, so nothing readable is ever saved; a retry makes a new token. `sendOnce` guards doubles. One reminder after 5 days, partners' invites only, with a new link and the same end date. The unsubscribe token is its own random value, not the invite's; the page asks for one click, so a mail program can't unsubscribe anybody; it also answers the one-click header. A bounce sets `not_delivered`.

- [ ] **Step 1: Failing tests.** "one invite, one email, also when the loop runs twice at once"; "a failed send is tried again with a new link, and the first link is dead"; "no reminder after a sign-up, an opt-out or a cancel"; "a name with a link or a tag is shown as plain text"; "opening the stop page changes nothing, pressing the button does"; "the log holds the invite id only".
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS; look at both emails in both languages in the preview.
- [ ] **Step 5:** Commit `feat(emails): merchant invites (F-202d)`.

### Task 4: The page the merchant opens

**Files:** Create `apps/marketing/app/[locale]/invite/[token]/{page.tsx,invite.client.tsx,invite.server.ts}` with tests; messages in `messages/marketing/`; modify `signup-complete.server.ts` only to accept the invite.

Decisions: noindex, no-store, no referrer header, no analytics on this page (the address holds the token). It shows who invites, the fixed email, password, store address and phone; then `completeSignup`. The login is made with the admin client as confirmed, because the link proves the email. An address that already shops on Tallaby is asked to sign in with that email. Used, old, cancelled and wrong links show the same page, with a normal sign-up button. Limits per address of the visitor and per token.

- [ ] **Step 1: Failing tests.** the five lines of "Review Focus" that name this task; "a used, an old and a made-up link show the same page"; "the email sent by the browser is ignored"; "signed in as somebody else: offered to sign out, nothing linked"; "two tabs submit at once: one login, one store"; "the token is in no log line"; "a partner cookie on this browser still wins over an employee's invite".
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS, then the whole journey in a browser on local copies: employee's invite, partner's invite, taken address, other browser, phone width, both languages.
- [ ] **Step 5:** Commit `feat(marketing): a merchant opens an invite and gets a store (F-202d)`.

### Task 5: Inviting, on the partner site

**Files:** Create `apps/partners/components/invite/{invite-dialog.client.tsx,invite.lib.ts}`, `actions/invites.ts` with tests, `(team)/team/invites/page.tsx`; modify the partners' top bar, Overview, Merchants (stage "Invited") and messages.

Decisions: partners get three ways (share, email, WhatsApp) as approved; the WhatsApp number never reaches the server; the WhatsApp message holds the partner's own link, never an activation link. Employees get one form: business, contact name, email, phone, industry, website, social links, notes, language. Both lists show the state in plain words and allow cancel and send again.

- [ ] **Step 1: Failing tests.** "the sender comes from the session, an id in the input is refused"; "a suspended partner and a paused employee can't invite"; "the WhatsApp number isn't in the request"; "the Invited tab counts invites nobody signed up from"; "each refusal has its own words, except the ones a partner may not tell apart".
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS; browser at 390 and 1440 px, both languages, with the keyboard only.
- [ ] **Step 5:** Commit `feat(partners): invite a merchant (F-202d)`.

### Task 6: The rest of the partners' step 2

**Files:** Migration for `partner_link_clicks`, `sellers.referral_source`, `sellers.partner_contact_consent_at`; `apps/marketing` (`/go/<code>`, the visit report, the code field and the contact box at sign-up), `apps/dashboard` (the same two fields; the switch in account settings), partner pages (phone, source, bell for a trial that ends).

Decisions: the partners design, "Clicks", "Who referred a merchant" 1 and "Phone", word for word. A typed code that doesn't exist says so and never blocks the sign-up. Employee links are counted the same way. The partner pages of an active employee say that their partner link takes no new merchants for now (sales design §4).

- [ ] **Step 1: Failing tests.** "a typed code beats a saved link"; "a wrong code: a message, and the store is made"; "`/go` never sends anybody outside tallaby.com"; "one visit per code, address and day"; "the 51st source name counts as other"; "the phone appears only with permission and disappears when it is taken back"; "one bell per merchant for a trial that ends, none for a closed or suspended partner".
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS, all sign-up suites included.
- [ ] **Step 5:** Commit `feat(partners): clicks, sources, typed code and contact permission (F-202d)`.

### Task 7: Check of the phase

- [ ] The runbook (`docs/ops/partners-setup.md`) with every new migration in order, rehearsed as printed on a fresh local copy.
- [ ] Owner's flows 4, 5 and 6 in a browser on local copies, in both languages, phone and desktop; every partner test of step 1 unchanged.
- [ ] ROADMAP.md (F-202d) and PLAN.md §23; no docs page and no changelog yet (not live).
- [ ] Commit `docs(sales): invites, records and setup steps (F-202d)`.
