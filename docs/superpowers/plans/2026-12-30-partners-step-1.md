# Tallaby Partners, step 1: accounts and money (F-202a) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Anyone can join partners.tallaby.com, follow the merchants they brought, pass an ID check and get paid, without opening a store.

**Architecture:** A `partners` row, keyed by the login id, becomes the referrer. Today's `referrer_seller_id` values are already login ids, so the money rows keep their values and only their foreign keys move. All rules live in `packages/lib/src/partners`; `apps/partners` (sign-in copied from `apps/talent`), Admin and the seller dashboard read them. Two migrations surround the deploy, and the switch `partners_open` opens joining last.

**Tech Stack:** Next.js 16.5.1 (`cacheComponents`), React 19, next-intl 4, Tailwind 4, Drizzle, Supabase Auth, zod 4, recharts 3, vitest 3, Hono backend.

**Spec:** `docs/superpowers/specs/2026-12-30-partners-design.md` (approved by the owner on 2026-12-30).

## Global Constraints

- Work on `main` in the main worktree. Commit by path, only our own files. No push, no deploy, no production migration: each needs the owner's word.
- Load `ship-task` for every task, `content-writer` for every visible string. Read `node_modules/next/dist/docs/` before writing Next.js code.
- Rate 20 % (`REFERRAL_RATE_PERCENT`), 12 months (`REFERRAL_EARN_MONTHS`), minimum EGP 500 (`REFERRAL_MIN_PAYOUT_PIASTRES`): always from the constants, never typed.
- Integer piastres in code, `numeric(10,2)` in the database. No wallet table is touched.
- The partner id comes from the session. Every query filters by it. No partner or merchant id from the browser is trusted.
- A partner never sees a merchant's email, phone, orders, sales or customers. ID numbers and payout accounts reach a browser masked (last 4), except in Admin behind `canManageUsers`. Neither goes to logs.
- New tables: RLS on, no policies. Migrations are idempotent, with no `BEGIN`/`COMMIT`, and are mirrored in `schema.ts` and `relations.ts`.
- Arabic by default with no prefix, English under `/en`. Every string in both. Dashboard pages `noindex`. Design tokens `--s-*`, light and dark, 360 px and 1440 px.
- **Migration numbers:** `0240` and `0241` are named in another design (`2026-12-30-theme-reviews-and-creators-design.md`). When Task 1 starts, take the next two free numbers from `CLAUDE.md` rule 6 and reserve both there. This plan calls them **A** and **B**.

## Where this plan narrows or changes the spec

- **Moved to step 2, with their tables and `sellers` columns:** invites, clicks, sources, the typed code, the contact permission, the "Invited" tab, the source column, `/go/<code>` and the "trial ending" bell. Step 1 shares today's link, `tallaby.com/?ref=<code>`.
- **No staging.** The spec says "staging first", but `docs/ops/test-database.md` says staging is gone. Both migrations run on the local test database and in CI, then in a rolled-back rehearsal on production, then for real with the owner's approval.
- **Until `partners_open` is on, `/earn` keeps today's page and withdrawals**, with no ID check. So no seller loses withdrawals between the deploy and the opening.
- **Deleting a seller account:** the partner balance is lost when the login is really deleted, not on the day of the request. An admin can cancel a request for 30 days, and a cancelled request must cost nothing.

## Review Focus

1. **Top-ups from before the 20 % program or before migration B:** the repair job must never pay 20 % on them. Test in Task 4.
2. **Two withdrawals at once, or a withdrawal while the account is closing:** one request at most, and the balance is never both requested and given up. Test in Task 4.
3. **Arabic digits in the ID number, phone or account** (`٢٩٨…`): saved as Latin digits. Test in Task 2.
4. **The same name written differently** (`أحمد` / `احمد`, double spaces): accepted, as Tallaby Pay does. Test in Task 2.
5. **A signed-in seller with no partner row, a closed partner and a suspended partner opening `/overview`:** each reaches a page that explains what to do, never a loop. Test in Task 9.

## Files

| Path | Responsibility |
| --- | --- |
| `packages/db/migrations/<A>_partners.sql`, `<B>_partners_links.sql` | Before and after the deploy |
| `packages/db/scripts/check-partners-parity.sql` | Sums per referrer, run before and after A and B |
| `packages/lib/src/partners/partners.lib.ts` | Pure rules: stages, days left, ID and withdrawal rules |
| `…/partners.server.ts` | Join, read, close, reopen, code lookup |
| `…/identity.server.ts` | Submit and review the ID |
| `…/money.server.ts` | Balance, withdrawal, repair of missing commissions |
| `…/reports.server.ts` | Overview, merchants, commissions, payouts reads |
| `…/bell.server.ts` | Partner notifications and the emails waiting to go |
| `…/index.ts`, `…/server.ts` | Exports `@workspace/lib/partners` and `/partners/server` |
| `packages/lib/src/referrals/referrals.server.ts` | Keeps attribution and commissions, now over `partners` |
| `apps/partners/**` | The site, port 3006 |
| `apps/admin/app/(dashboard)/referrals/**` | Admin › Partners (the address stays) |
| `apps/backend/src/lib/emails/partner-email.ts` | Emails, sent by a loop |

---

### Task 1: Migration A, schema and the reserved address

**Files:**
- Create: `packages/db/migrations/<A>_partners.sql`, `packages/db/scripts/check-partners-parity.sql`, `packages/lib/src/partners/partners-migration.integration.test.ts`
- Modify: `packages/db/src/drizzle/schema.ts`, `relations.ts`, `packages/lib/src/storefront/index.ts` (`RESERVED_SUBDOMAINS`), `packages/lib/src/storefront/platform-hosts.lib.ts`, `packages/lib/src/stores/platform-switches.lib.ts`, `CLAUDE.md` rule 6, `docs/ops/migrations-log.md`

**Interfaces — produces:**
- Tables `partners`, `partnerIdentities`, `partnerNotifications`, `partnerCloseCodes`
- `referralCommissions.merchantName: string | null`, `.merchantAccountId: string | null`; `referredSellerId` and `topUpId` nullable
- SQL `public.close_partner_account(p_id uuid)`
- `PARTNERS_SUBDOMAIN = "partners"`, `partnersOrigin(): string` (local: `http://localhost:3006`), switch key `partners_open`

**What A contains**

- `partners`: `id uuid PRIMARY KEY` (**no foreign key**: the row outlives the login), `name text NOT NULL` (1–100), `phone text` (≤ 32), `locale text NOT NULL DEFAULT 'ar'` (`ar`, `en`), `status text NOT NULL DEFAULT 'active'` (`active`, `suspended`, `closed`), `status_reason text` (≤ 500), `referral_code text NOT NULL UNIQUE` (`^[A-HJ-NP-Z2-9]{7}$`), `terms_version text`, `terms_accepted_at`, `email_merchants boolean NOT NULL DEFAULT true`, `email_payouts boolean NOT NULL DEFAULT true`, `payout_destination jsonb`, `forfeited numeric(10,2) NOT NULL DEFAULT 0` (≥ 0), `whatsapp_prompt_seen_at`, `closed_at`, `reopened_at`, `created_at`, `updated_at`.
- `partner_identities`: `partner_id` primary key → `partners`, `legal_name` (2–200), `id_type` (`national_id`, `passport`), `id_number` (`^[0-9]{14}$` or `^[A-Z0-9]{6,20}$`), `status` (`submitted`, `verified`, `rejected`), `submitted_at`, `reviewed_at`, `reviewed_by` → `users` `SET NULL`, `rejection_reason`; index on `submitted_at` where `submitted`.
- `partner_notifications`: as `seller_notifications` with `partner_id`, unique `(partner_id, dedupe_key)`, plus `emailed_at` and `email_attempts smallint NOT NULL DEFAULT 0`. Types: `merchant_signed_up`, `first_payment`, `commission_earned`, `identity_verified`, `identity_rejected`, `payout_paid`, `payout_rejected`.
- `partner_close_codes`: the columns of `seller_account_deletion_codes`, with `partner_id`.
- `referral_commissions`: the two new columns, filled for existing rows; `referred_seller_id` and `top_up_id` drop `NOT NULL` and become `ON DELETE SET NULL`. `merchant_name` is the primary live store's name, else the seller's display name.
- Drops the three foreign keys to `sellers`: `sellers_referred_by_seller_id_fkey`, `referral_commissions_referrer_seller_id_fkey`, `referral_payouts_referrer_seller_id_fkey`.
- Backfill: one `partners` row for every seller with a `referral_code` or used in one of those three columns. Name `coalesce(display_name, business_name)`, phone `support_phone`. A referrer with no code gets one. `terms_accepted_at` stays null.
- Trigger `sellers_mirror_partner`, `AFTER INSERT OR UPDATE OF referral_code ON sellers WHEN (new.referral_code IS NOT NULL)`: inserts the partner, `ON CONFLICT DO NOTHING`. An error is a warning: it never blocks a seller.
- `close_partner_account`: locks the row; adds the positive balance (earned − paid − requested − forfeited) to `forfeited`; sets `closed`, `closed_at`, name `'Closed partner'`; clears phone, `payout_destination`, `terms_accepted_at`; deletes the identity, bells and close codes; sets `destination = '{}'` on payouts that aren't `requested`. A closed partner is left as it is.
- Trigger `users_close_partner`, `AFTER DELETE ON public.users`: calls it for `old.id`.
- Bells: `notify_admin_referral_payout_requested` puts `seller_id` only when that seller exists and adds `partnerName`; `notify_admin_referral_signup` reads `referrerName` from `partners`; a new `partner_identity_submitted` bell. Widen both type checks from their **live** definition, as `0176` does.
- `is_reserved_subdomain`: the full list of `0226` plus `partner`, `partners`, with that file's lock and guard. Abort if a store uses one.

- [ ] **Step 1: Write the failing tests** (skip without `TEST_DATABASE_URL`)

```ts
it("gives every referrer a partner row with their own code", …)      // partner.referralCode === seller.referralCode
it("old code that sets a seller's code gets a partner row", …)       // plain UPDATE sellers SET referral_code → row exists
it("a second run changes nothing", …)                                // run file A twice → same counts, no error
it("deleting a merchant keeps the commission", …)                    // referredSellerId null, topUpId null, merchantName "Noon", merchantAccountId = old id, amount "100.00"
it("deleting a partner's login closes the partner and keeps the money", …)
// earned 700.00, one open request of 500.00 → status "closed", forfeited "200.00", request still "requested" with its destination
it("a withdrawal by a partner with no store rings the Admin bell", …) // sellerId null, data.partnerName "Mona"
```

- [ ] **Step 2: Run them.** `pnpm --filter @workspace/lib exec vitest run partners-migration.integration.test --no-file-parallelism`. Expected: FAIL, relation "partners" does not exist.
- [ ] **Step 3: Write A, the schema mirror, the reserved names, the host helper and the switch.** `schema.ts` shows the **final** state, with the three keys to `partners`. The tests that need the state between A and B drop those keys inside a transaction that rolls back.
- [ ] **Step 4: Write the parity script.** One row per referrer: `referrer_id, referrals, earned, reversed, paid, requested`, ordered by id. Read only.
- [ ] **Step 5: Recreate the test database** (`docs/ops/test-database.md`) and run step 2 again. Expected: PASS. Then run `referrals.integration.test` too. Expected: PASS except where a test inserts a referrer without a partner row; fix that in `makeSeller`.
- [ ] **Step 6: Commit** `feat(partners): partner accounts in the database (F-202a)`.

---

### Task 2: Pure rules

**Files:** Create `packages/lib/src/partners/partners.lib.ts`, `partners.lib.test.ts`, `index.ts`; modify `packages/lib/package.json` (exports).

**Interfaces — produces:**

```ts
export type MerchantStage = "on_trial" | "trial_ended" | "active" | "quiet";
export function merchantStage(m: { now: Date; trialEndsAt: Date; lastPaidAt: Date | null; plan: string; planExpiresAt: Date | null }): MerchantStage;
export function earningDaysLeft(signedUpAt: Date, now: Date): number;       // 0 = "Year ended"
export function needsFollowUp(m: { stage: MerchantStage; trialEndsAt: Date; earningDaysLeft: number; now: Date }): boolean;

export type PartnerStatus = "active" | "suspended" | "closed";
export type IdentityState = "missing" | "submitted" | "rejected" | "verified";
export type PartnerWithdrawBlock = "suspended" | "open_request" | "below_minimum" | "id_required" | "id_pending" | "id_rejected" | "name_mismatch";
export function partnerWithdrawBlock(i: {
  partnerStatus: PartnerStatus; sellerStatus: string | null; available: number; hasOpenRequest: boolean;
  identityRequired: boolean; paidBefore: boolean; identity: { state: IdentityState; legalName: string | null }; holderName: string | null;
}): PartnerWithdrawBlock | null;

export const identitySchema;                                                // zod: { legalName, idType, idNumber }
export type IdentityInput = z.output<typeof identitySchema>;
export function maskIdNumber(value: string): string;                        // "••••1234"
export const joinSchema;                                                    // zod: { name, phone, acceptTerms: true }
export const PARTNER_TERMS_VERSION = "2026-12-30";
export const PARTNERS_WHATSAPP_GROUP = "https://chat.whatsapp.com/LTAE7xfLLDWITsuts488ci";
```

Reuse `holderMatchesLegalName` from `tallaby-pay/payouts.lib.ts`; don't copy it. `partnerWithdrawBlock` answers in the order of its type. `sellerStatus` null means no store; any value but `approved` blocks, as today. `holderName` null skips the name check (the page asks before a form is filled in). The identity is needed only when `identityRequired && !paidBefore`.

- [ ] **Step 1: Write the failing tests**

```ts
// merchantStage, now = 2027-01-31T12:00Z
expect(stage({ trialEndsAt: "2027-02-01", lastPaidAt: null })).toBe("on_trial");
expect(stage({ trialEndsAt: "2027-01-31T12:00Z", lastPaidAt: null })).toBe("trial_ended");
expect(stage({ lastPaidAt: "2026-12-02T12:00Z", plan: "free" })).toBe("active");        // 60 days exactly
expect(stage({ lastPaidAt: "2026-12-02T11:59Z", plan: "free" })).toBe("quiet");
expect(stage({ lastPaidAt: "2026-06-01", plan: "pro", planExpiresAt: "2027-06-01" })).toBe("active");
expect(stage({ lastPaidAt: null, plan: "pro", planExpiresAt: null, trialEndsAt: "2027-02-05" })).toBe("on_trial"); // a gifted plan is not a payment
// earningDaysLeft
expect(earningDaysLeft(new Date("2026-02-01T10:00Z"), new Date("2027-01-31T12:00Z"))).toBe(1);
expect(earningDaysLeft(new Date("2026-01-31T12:00Z"), new Date("2027-01-31T12:00Z"))).toBe(0);
// needsFollowUp: trial ends in 5 days → true, 6 → false; ended 30 days ago → true, 31 → false; quiet with 1 day left → true, 0 → false
// partnerWithdrawBlock
expect(block({ available: 49_999 })).toBe("below_minimum");
expect(block({ available: 50_000, identityRequired: true })).toBe("id_required");
expect(block({ available: 50_000, identityRequired: true, paidBefore: true })).toBeNull();
expect(block({ available: 50_000, identityRequired: false })).toBeNull();
expect(block({ verifiedAs: "أحمد علي", holderName: "احمد  علي" })).toBeNull();
expect(block({ verifiedAs: "أحمد علي", holderName: "Mona Said" })).toBe("name_mismatch");
expect(block({ partnerStatus: "closed", available: 0 })).toBe("suspended");
// identitySchema: "٢٩٨٠١٠١٠١٢٣٤٥٦" → "29801010123456"; 13 digits refused; passport " a1234567 " → "A1234567"
```

- [ ] **Step 2: Run.** `pnpm --filter @workspace/lib exec vitest run partners.lib.test`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** `earningDaysLeft` adds 12 calendar months, then rounds the rest up to whole days.
- [ ] **Step 4: Run again.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(partners): stages, earning year and withdrawal rules (F-202a)`.

---

### Task 3: Partner accounts

**Files:** Create `packages/lib/src/partners/partners.server.ts`, `server.ts`, `partners.integration.test.ts`; modify `packages/lib/package.json`, `packages/lib/src/referrals/referrals.server.ts` (`getOrCreateReferralCode`).

**Interfaces — produces:**

```ts
export type Partner = { id: string; name: string; phone: string | null; locale: "ar" | "en"; status: PartnerStatus; statusReason: string | null;
  code: string; termsAccepted: boolean; emailMerchants: boolean; emailPayouts: boolean; whatsappPromptSeen: boolean };
export function getPartner(partnerId: string, q?: Queryable): Promise<Partner | null>;
export function joinPartners(userId: string, input: unknown): Promise<{ success: true; partner: Partner } | { success: false; error: "invalid_input" | "not_open" | "closed" }>;
export function ensureSellerPartner(sellerId: string, q?: Queryable): Promise<{ code: string } | null>;
export function updatePartnerSettings(partnerId: string, input: unknown): Promise<{ success: boolean }>; // name, phone, locale, two email switches
export function markWhatsappPromptSeen(partnerId: string): Promise<void>;
export function createCloseCode(partnerId: string, secret: string): Promise<{ id: string; code: string } | "rate_limited" | null>;
export function closePartner(partnerId: string, code: string, secret: string): Promise<{ success: true } | { success: false; error: "wrong_code" | "no_code" }>;
```

- `joinPartners`: a person with a row (a seller) only accepts the terms, whatever the switch says. A new person needs `isSwitchOn("partners_open")`. A `closed` row answers `closed` (support reopens it).
- `ensureSellerPartner` is what `getOrCreateReferralCode` now calls. It writes the code to `partners` **and** to `sellers.referral_code`, in one transaction, because old apps still read the second during the deploy.
- The close code works like `createAffiliateSignInCode` (`store-affiliates/affiliate-portal.server.ts`): 6 digits, HMAC, 10 minutes, 5 tries, 3 an hour. HMAC text `partner-close:<id>:<code>`. `closePartner` uses the code and calls `close_partner_account` in one transaction.

- [ ] **Step 1: Write the failing tests**

```ts
it("joins a person with no store", …)                 // switch on → code matches REFERRAL_CODE_RE; no sellers, stores or seller_wallet row
it("refuses a new person while joining is closed", …) // "not_open"
it("lets a seller accept the terms while joining is closed, keeping the code", …)
it("joining twice makes one row and one code", …)     // Promise.all of two calls
it("a seller's first visit writes the same code in both places", …)
it("closing gives up the balance and nothing else", …) // the same login's seller row and store are unchanged
it("a wrong code five times ends the code", …)         // 6th try with the right code → "no_code"
```

- [ ] **Step 2: Run** `pnpm --filter @workspace/lib exec vitest run partners.integration.test --no-file-parallelism`. Expected: FAIL.
- [ ] **Step 3: Implement.** On a code collision (23505) retry up to 5 times, as today.
- [ ] **Step 4: Run again, with `referrals.integration.test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(partners): join, settings and closing an account (F-202a)`.

---

### Task 4: Money: attribution, commissions, withdrawals and the repair

**Files:** Create `packages/lib/src/partners/money.server.ts`, `money.integration.test.ts`, `identity.server.ts` (only `getIdentityState`, as Task 5 describes it); modify `referrals.server.ts`, `ensure-seller-account.ts` and `apps/ecommerce/components/onboarding/become-seller.server.ts` (pass the email), `referrals.integration.test.ts`.

**Interfaces**
- Consumes: Task 2 rules, `isSwitchOn("partners_open", tx)`.
- Produces:

```ts
export function resolveReferrerForSignup(q, input: { referralCode: unknown; userId: string; phone: string; email?: string | null }): Promise<string | null>; // unchanged name
export type PartnerBalance = { earned: number; paid: number; requested: number; forfeited: number; available: number };      // piastres
export function getPartnerBalance(q: Queryable, partnerId: string): Promise<PartnerBalance>;
export function requestPartnerPayout(partnerId: string, input: unknown): Promise<{ success: true; amount: string } | { success: false; error: PartnerWithdrawBlock | "invalid_input" | "not_found" }>;
export function repairMissingCommissions(q?: Queryable): Promise<{ posted: number }>;
```

Decisions:
- **Attribution** looks the code up in `partners`. `closed` is ignored; `suspended` still counts, as today. The same login, phone (normalized) or login email (`auth.users`, lower case) is ignored.
- **`postReferralCommission`** keeps its signature. It also stops for a `closed` partner and writes `merchantName` and `merchantAccountId`. The insert and the bell run in a savepoint: an error is logged (`logServerError("referrals", …)`) and the answer is `{ posted: false }`. The read before it stays outside.
- **`requestPartnerPayout`** replaces `requestReferralPayout`: locks the `partners` row, sets `identityRequired` from the switch, saves the destination as `payout_destination`, inserts the request. `getReferralOverview` uses the same balance.
- **The repair** posts the 20 % for succeeded top-ups that have no commission row, through `postReferralCommission`. Only those whose wallet entry (`seller_wallet_top_ups.transaction_id` → `wallet_transactions.created_at`) is **at or after** `changed_at` of the row `partners_commission_repair` in `platform_switches`. Migration B writes that row. No row: it does nothing. For a partner who was reopened, only entries at or after `reopened_at`: what merchants paid while the account was closed never earns. At most 200 a run.

- [ ] **Step 1: Write the failing tests**

```ts
it("a partner with no store earns, withdraws and is paid", …)        // top-up 2500.00 → commission "500.00" → request "500.00"
it("a repeated top-up event posts one commission", …)
it("a commission that fails never stops the top-up", …)               // drop the FKs, referrer without a row, FK restored NOT VALID → top-up "succeeded", posted false
it("the repair posts it once", …)                                      // run twice → posted 1, then 0
it("the repair ignores top-ups credited before the start time", …)     // entry 1 ms before → 0
it("the repair does nothing without the start row", …)
it("a reversed commission is not posted again by the repair", …)
it("the repair pays nothing for the time an account was closed", …)      // closed, top-up, reopened → 0
it("two withdrawals at once give one request", …)                      // Promise.all → one success, one "open_request"
it("a withdrawal and a close at once never lose or double the money", …) // requested + forfeited === 700.00
it("asks for the ID only when partners_open is on", …)
it("a closed partner earns nothing and brings no new merchant", …)
it("ignores a partner's own phone or email", …)
```

- [ ] **Step 2: Run** `… vitest run money.integration.test --no-file-parallelism`. Expected: FAIL.
- [ ] **Step 3: Implement**, and move the old withdrawal tests to `requestPartnerPayout`.
- [ ] **Step 4: Run** `partners`, `referrals`, `store-wallet` and `top-up` integration tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(partners): partners earn and withdraw (F-202a)`.

---

### Task 5: ID check and notifications

**Files:** Create `bell.server.ts`, `identity.integration.test.ts`; modify `identity.server.ts`, `referrals.server.ts`, `ensure-seller-account.ts`, `become-seller.server.ts`.

**Interfaces — produces:**

```ts
export function getIdentityState(q: Queryable, partnerId: string): Promise<{ state: IdentityState; legalName: string | null; idLast4: string | null; reason: string | null; from: "partner" | "tallaby_pay" | null }>;
export function submitIdentity(partnerId: string, input: unknown): Promise<{ success: true } | { success: false; error: "invalid_input" | "pending" | "verified" }>;
export type PartnerBell = "merchant_signed_up" | "first_payment" | "commission_earned" | "identity_verified" | "identity_rejected" | "payout_paid" | "payout_rejected";
export function ringPartner(tx: Tx, input: { partnerId: string; type: PartnerBell; data: Record<string, unknown>; dedupeKey: string }): Promise<void>; // savepoint, never throws
export function listPartnerBells(partnerId: string): Promise<PartnerBellRow[]>;  // newest 50
export function markPartnerBellsRead(partnerId: string): Promise<void>;
export function takePartnerMail(limit?: number): Promise<PartnerMail[]>;          // claims rows for the backend
export function finishPartnerMail(id: string, sent: boolean): Promise<void>;
```

- The person's own verified ID counts first. Else `tallaby_pay_kyc` with `status = 'verified'` **and** `id_type = 'national_id'`, read live, so a later refusal there removes the pass. `commercial_register` never counts.
- Keys: `merchant_signed_up:<merchant id>`, `first_payment:<merchant id>`, `commission_earned:<Cairo day>` (adds up, like `notifyCommissionEarned`), `identity_<decision>:<submitted_at ms>`, `payout_<decision>:<payout id>`.
- `merchant_signed_up` rings right after the seller row is created, in the same transaction, and `first_payment` with the first commission of that merchant. Seller bells stay for partners who are sellers, and are skipped without an error for the others.
- Emails: `merchant_signed_up` and `first_payment` follow `email_merchants`; ID and payout decisions follow `email_payouts`; `commission_earned` has none. `takePartnerMail` claims with `SKIP LOCKED`, at most 3 attempts, and only rows younger than 24 hours.

- [ ] **Step 1: Write the failing tests**

```ts
it("a Tallaby Pay check with a national ID passes, a commercial register doesn't", …)
it("a later refusal in Tallaby Pay removes the pass", …)
it("can't send a new ID while one is waiting; can after a refusal", …)
it("rings once for a sign-up and once for the first payment", …)
it("a failing bell never stops a sign-up", …)
it("two workers never take the same email", …)
it("an email switched off is never taken", …)
```

- [ ] **Step 2: Run** `… identity.integration.test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run it with Task 4's suites.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(partners): ID check and partner notifications (F-202a)`.

---

### Task 6: Migration B and the time between the two

**Files:** Create `packages/db/migrations/<B>_partners_links.sql`; extend `partners-migration.integration.test.ts`; modify `CLAUDE.md` rule 6, `docs/ops/migrations-log.md`.

**What B does, in this order:** locks `sellers`, `referral_commissions`, `referral_payouts` in `SHARE ROW EXCLUSIVE`; adds missing partner rows (A's rule); fills empty `merchant_name` and `merchant_account_id`; **raises an exception with the count** if any of the three columns holds an id with no partner, or a seller's code differs from the partner's; adds the three foreign keys to `partners` with `ON DELETE RESTRICT`; drops `sellers_mirror_partner` and its function; inserts `('partners_commission_repair', true, now())` into `platform_switches`, `ON CONFLICT DO NOTHING`.

- [ ] **Step 1: Write the failing tests**

```ts
it("stops when a referrer has no partner row and none can be made", …)   // id with no seller → /no partner/
it("fills the commissions the old code wrote between A and the deploy", …)
it("keeps every sum equal", …)                                            // parity rows before A, after A and after B are deep-equal
it("a second run changes nothing, the repair start time included", …)
```

- [ ] **Step 2: Run.** Expected: FAIL, file not found.
- [ ] **Step 3: Write B.** Log both migrations as "not on production" with their order: **A before the deploy, B after every app runs the new code.**
- [ ] **Step 4: Recreate the test database; run every `referrals`, `partners`, `store-wallet` and `sellers` integration test.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(partners): link the money records to partners (F-202a)`.

---

### Task 7: Admin › Partners

**Files:** Modify `packages/lib/src/admin/referrals-admin.server.ts`, `admin.lib.ts` (audit actions), `todo.server.ts`, `packages/lib/src/notifications/notifications.lib.ts`; `apps/admin/app/(dashboard)/referrals/**`, `todo/todo.lib.ts`, `_components/layout/sidebar.config.ts`, `notification-bell.lib.ts`, `sellers/[id]/seller-admin.lib.ts`; create `packages/lib/src/admin/partners-admin.integration.test.ts`.

**Interfaces — produces** (each asserts the actor inside its transaction and is audited):

```ts
listPartnersForAdmin(): Promise<AdminPartnerRow[]>                 // everyone who joined, replaces listReferrersForAdmin
getPartnerDetailForAdmin(partnerId): Promise<AdminPartnerDetail | null> // replaces getReferrerDetailForAdmin; merchants who deleted their account are listed too
listPartnerIdentitiesForAdmin(): Promise<AdminIdentityRow[]>       // waiting ones; sameIdPartners: number
verifyPartnerIdentity(actorId, { partnerId })                      // audit partner_identity_verified
rejectPartnerIdentity(actorId, { partnerId, reason })              // partner_identity_rejected
setPartnerStatus(actorId, { partnerId, status: "active" | "suspended", reason }) // partner_suspended | partner_reopened
reverseReferralCommissions(actorId, { merchantAccountId, reason }) // also after the merchant is gone
reverseReferralCommission(actorId, { commissionId, reason })       // one row, referral_commission_reversed
```

- Every audit row here has `sellerId: null`, `targetType: "partner"`, `targetId: <partner id>`: a row with a seller is deleted with that seller.
- Payouts join `partners`, and `sellers` only on the left. A row shows the checked legal name beside the holder, or "No checked name" as a warning. Deciding a **closed** partner's request also sets its `destination` to `{}`.
- `reverseReferralCommissions` still sets `sellers.referral_excluded_at` when that seller exists.
- Reopening a closed partner sets `active` and `reopened_at`, and leaves the terms unaccepted, so `/join` asks for the name again. `forfeited` stays.
- Menu label "Partners", address `/referrals` unchanged. Tabs: Withdrawal requests, ID checks, Paid & rejected, Partners. A waiting ID is also in To do.
- The full ID number is loaded only on the ID checks tab, behind `canManageUsers`.

- [ ] **Step 1: Write the failing tests**

```ts
it("pays a partner with no store and keeps the record after their login is deleted", …) // audit row still there
it("lists a partner with no store in the withdrawal requests", …)
it("cancels the commissions of a merchant who deleted their account", …)                 // earned → reversed, reversedAmount "100.00"
it("warns when two partners use one ID number", …)                                       // sameIdPartners 1
it("a suspended partner can't withdraw and still earns", …)
it("refuses someone who isn't an admin", …)                                              // each write → "not_admin"
```

- [ ] **Step 2: Run** `… partners-admin.integration.test`. Expected: FAIL.
- [ ] **Step 3: Implement the lib, then the pages**, with the existing `ReviewCard`, `AdminTable` and `UrlTabs`.
- [ ] **Step 4: Run the lib and admin tests, `pnpm --filter admin typecheck` and `lint`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(admin): partners, ID checks and withdrawals (F-202a)`.

---

### Task 8: Emails and the repeating work

**Files:** Create `packages/emails/src/PartnerEmail.tsx`, `PartnerEmail.test.ts`, `apps/backend/src/lib/emails/partner-email.ts`, `partner-email.integration.test.ts`; modify `packages/emails/src/index.ts`, `apps/backend/src/lib/email-delivery.ts`, `routes/emails.ts`, `worker/loops.ts`, `packages/lib/src/emails/email-policy.lib.ts` (`"keep"` for each new type), `packages/lib/src/orders/notify.ts`, `docs/email-inventory.md`.

**Interfaces — produces:** `sendPartnerEmails(): Promise<void>`, `sendPartnerCloseCodeEmail(params: { codeId: string; code: string; locale: string }): Promise<EmailResult>`, `partnerEmailSubject(kind, locale)`.

- Kinds: the six emailed bells and `close_code`, Arabic and English by `partners.locale`. An email names the store, never the merchant's email or phone.
- Loops: emails every 60 s; `repairMissingCommissions` once a day and 5 minutes after a start. A repair that posts anything logs a warning with the count.
- The close-code route re-reads the open code and mails the login's own address, as `affiliate-sign-in-code` does.

- [ ] **Step 1: Write the failing tests**: every kind has a subject and a body in both languages with no `undefined`; one notification gives one email over two passes; a failed send is tried again and stops after 3; a used close code sends nothing.
- [ ] **Step 2: Run** `pnpm --filter @workspace/emails test` and `pnpm --filter backend test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run again, with `pnpm --filter backend build:node`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(partners): emails and the daily commission check (F-202a)`.

---

### Task 9: The app: sign-in, joining and the frame

**Files:** Create `apps/partners/**`. Copy from `apps/talent` and rename: config files, `Dockerfile`, `instrumentation.ts`, `proxy.ts`, `i18n/`, `supabase/`, `actions/auth.ts`, `actions/locale.ts`, `lib/auth/`, `lib/i18n/`, `components/auth/`, `components/ui/` (only what is used), `components/shell/`, `(auth)` pages, `api/auth/callback`, `api/health`, `robots.ts`, error pages. Leave out chat, files, images, sides and public lists. Don't change `apps/talent`.

**Interfaces — produces:**

```ts
// lib/auth/session.server.ts
export type Entry = "signed_out" | "join" | "closed" | "ready";
export function entryFor(partner: Partner | null, signedIn: boolean): Entry;   // pure, in session.lib.ts
export function requirePartner(): Promise<Partner>;                            // redirects by entryFor
export function requireFreshPartner(): Promise<Partner>;                       // also asks Supabase (getUser): money and ID changes
// lib/own-action.server.ts
export function ownAction<T>(what: string, work: (partnerId: string) => Promise<T>, options?: { fresh?: boolean; whenSuspended?: "allow" | "refuse" }): Promise<T | { error: "signed_out" | "rate_limited" | "suspended" | "generic" }>;
```

- Port 3006. Rate-limit names start with `partners-`. Emails and Google return to `partnersOrigin()`.
- `nextPath` allows only `/overview`, `/merchants`, `/commissions`, `/payouts`, `/settings`, `/join`, `/reset-password`; the default is `/overview`.
- `entryFor`: no row or terms not accepted → `join`; `closed` → `closed` (`/join` shows "Contact support to open it again"); `suspended` → `ready`, with a banner and its reason.
- `/join`: someone with a partner row sees only the terms. A new person while `partners_open` is off sees "Joining opens soon". `/` signed out: a short page with 20 %, one year, Join and Sign in; indexed only when the switch is on.
- Menu: Overview, Merchants, Commissions, Payouts, Settings. The account menu has the WhatsApp group, language, theme and sign out. Phones: a bottom bar with the five pages. A bell in the top bar.

- [ ] **Step 1: Write the failing tests**

```ts
expect(entryFor(null, false)).toBe("signed_out");
expect(entryFor(null, true)).toBe("join");
expect(entryFor({ ...p, termsAccepted: false }, true)).toBe("join");
expect(entryFor({ ...p, status: "closed", termsAccepted: false }, true)).toBe("closed");
expect(entryFor({ ...p, status: "suspended" }, true)).toBe("ready");
expect(nextPath("https://evil.example")).toBe("/overview");
expect(nextPath("//evil.example")).toBe("/overview");
expect(pageRedirect("/payouts", false)).toBe("/login");
expect(pageRedirect("/join", true)).toBeNull();
// messages.test.ts: ar.json and en.json have the same keys and placeholders
```

- [ ] **Step 2: Run** `pnpm install`, then `pnpm --filter partners test`. Expected: FAIL.
- [ ] **Step 3: Build the shell, sign-in and `/join`.**
- [ ] **Step 4: Run** `pnpm --filter partners test`, `typecheck`, `lint`, `build`. Expected: PASS.
- [ ] **Step 5: Look at it** at 360 and 1440 px, both languages, light and dark, on the local database: join with a new email; sign in as a seller and accept the terms.
- [ ] **Step 6: Commit** `feat(partners): partners.tallaby.com sign-in and joining (F-202a)`.

---

### Task 10: Overview, Merchants, Commissions and the WhatsApp pop-up

**Files:** Create `packages/lib/src/partners/reports.server.ts`, `reports.integration.test.ts`; `apps/partners/app/[locale]/(workspace)/{overview,merchants,commissions,notifications}/`, `components/whatsapp-prompt.client.tsx`, `components/calculator.client.tsx`, `lib/calculator.lib.ts` with its test.

**Interfaces — produces:**

```ts
getPartnerOverview(partnerId, days: 7 | 30): Promise<{ signUps: number; converted: number; activeMerchants: number; earnedAllTime: string; earnedThisMonth: string; available: string; months: { month: string; earned: string }[]; days: { day: string; signUps: number; firstPayments: number }[]; followUp: PartnerMerchant[] }>
listPartnerMerchants(partnerId, { stage?: MerchantStage; search?: string; page: number }): Promise<{ rows: PartnerMerchant[]; counts: Record<MerchantStage | "all", number>; total: number }>
type PartnerMerchant = { id: string; name: string; stage: MerchantStage; notCounted: boolean; plan: string; published: boolean; signedUpAt: string; trialEndsAt: string; totalPaid: string; commission: string; earningDaysLeft: number }
listPartnerCommissions(partnerId, { month?: string; merchantId?: string; status?: "earned" | "reversed"; page: number }): Promise<{ rows: PartnerCommission[]; total: number }>
```

- Trial end is `trialEndSql(sellers.created_at)`; stages are worked out by the Task 2 rule, never again in SQL. Totals paid use `toppedUpEgpSql`. Days and months are Cairo time.
- Conversion is `converted ÷ signUps` for people who signed up in the range, shown as "—" when nobody did. Accounts marked fake appear in the list as "Not counted" and count in no number.
- Money is never cached. 25 rows a page.
- The calculator takes prices from the plans module and `REFERRAL_RATE_PERCENT`; no price is typed.
- A new partner sees three steps (copy your link, tell a merchant, get paid) in place of empty charts. Read `dataviz` before drawing the two charts.
- Pop-up: as the spec's "WhatsApp group pop-up", on `/overview` only. Join, Not now, Escape and Close each save `markWhatsappPromptSeen`. It waits while another dialog is open.

- [ ] **Step 1: Write the failing tests**

```ts
it("partner A never sees partner B's merchants or commissions", …)
it("returns no email or phone", …)                          // JSON of every read has neither
it("counts a sign-up at 00:30 Cairo in that Cairo day", …)
it("keeps a deleted merchant's commission in the list with its name", …)
it("shows a fake account as not counted and leaves it out of every number", …)
it("search treats % as a character", …)
```

- [ ] **Step 2: Run** `… reports.integration.test`. Expected: FAIL.
- [ ] **Step 3: Implement the reads, then the pages.**
- [ ] **Step 4: Run** the lib and partners tests, typecheck and lint. Expected: PASS. With 200 merchants, `getPartnerOverview` runs at most 6 queries.
- [ ] **Step 5: Look at it** as in Task 9, with no merchants, one, and 200. The pop-up opens once and never again after a reload or in a second browser.
- [ ] **Step 6: Commit** `feat(partners): overview, merchants and commissions (F-202a)`.

---

### Task 11: Payouts, ID form and Settings

**Files:** Create `apps/partners/app/[locale]/(workspace)/{payouts,settings}/`, `actions/{payouts,identity,settings,close}.ts`, with tests beside the actions.

- Payouts: the balance; a checklist (EGP 500, ID, no open request), each with its state; the ID form; the withdraw form, filled in from the last destination (masked; typed again to change it); the history with status, reference or reason. The error for `name_mismatch` shows the checked name.
- `requestPayout`, `submitId` and `closeAccount` use `{ fresh: true }`, 5 tries in 10 minutes. The first refuses a suspended partner.
- A partner paid before the check existed sees "No ID needed".
- Close partner account: shows the amount that will be lost and any open request that will still be paid, then asks for the emailed code. Then sign out **only** when the login has no store; otherwise go to `/join`.

- [ ] **Step 1: Write the failing action tests** with a mocked session: signed out → `signed_out`; suspended → `suspended`; a `partnerId` in the form data is ignored; no answer contains the full ID or account number.
- [ ] **Step 2: Run** `pnpm --filter partners test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** tests, typecheck, lint. Expected: PASS.
- [ ] **Step 5: Walk the whole path** on the local database with the switch on: join → a seller signs up from the link → top-up 2,500 → commission 500 → ID sent → accepted in Admin → withdraw → paid in Admin → the history shows the reference.
- [ ] **Step 6: Commit** `feat(partners): payouts, ID check and settings (F-202a)`.

---

### Task 12: The seller dashboard

**Files:** Modify `apps/dashboard/app/[locale]/(main)/earn/{page.tsx,earn.data.tsx,earn.server.ts,earn.client.tsx}`, `settings/account/delete/{page.tsx,delete-account.data.ts,delete-account.client.tsx}`, `messages/{ar,en}.json`.

- `/earn` with `partners_open` **off**: today's page; its withdrawal calls `requestPartnerPayout`. **On**: a short card with earned, available, the link and "Open partner dashboard" (`partnersOrigin()/overview`), and the withdraw action refuses.
- Delete account: when the partner balance is above zero, a line says that the partner account closes too, the amount is lost when the account is deleted, and an open withdrawal is still paid.

- [ ] **Step 1: Write the failing tests**: with the switch on, `requestWithdrawal` returns `{ success: false, error: "moved" }`; with it off it still creates a request; the delete page data includes `partnerBalance: "700.00"`.
- [ ] **Step 2: Run** `pnpm --filter dashboard test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** dashboard tests, typecheck, lint. Expected: PASS.
- [ ] **Step 5: Commit** `feat(dashboard): the affiliate page leads to the partner dashboard (F-202a)`.

---

### Task 13: Build pipeline, runbook and records

**Files:** Create `.github/workflows/partners-image.yml`, `docs/ops/partners-setup.md`; modify `.github/workflows/uptime.yml` (a commented line, as Talent's), `PROJECT.md`, `ROADMAP.md` (F-202a, §6, §7), `PLAN.md` §13 and §23 (search, never read whole), `docs/wallet.md` if it names the old foreign keys.

- The workflow is `talent-image.yml` with `partners`, `tallaby-partners`, `COOLIFY_PARTNERS_APP_UUID` and `COOLIFY_PARTNERS_DEPLOY_TOKEN`.
- `partners-setup.md` holds the opening steps below, the environment table and the undo.

**Opening, each step only with the owner's word:**

1. Confirm that the 20 % program (F-37i) is live. If it isn't, it goes live in the same deploy; say so to the owner.
2. Save the parity output. Rehearse A on production in a transaction that rolls back, then run A. Compare the parity output.
3. Add `https://partners.tallaby.com/**` to Supabase's redirect list.
4. Push. Create the Coolify app, then the domain, then the two GitHub settings.
5. Check that marketing, dashboard, storefront, admin, backend and partners all run the pushed commit.
6. Rehearse B, run B, compare the parity output again.
7. On production: sign up, Google sign-in and password reset on partners.tallaby.com; a seller opens the dashboard and accepts the terms.
8. The same day as opening: update the help page `settings/affiliate-program` (both languages, `docs:bundle`), the program terms, the privacy page (ID details, payout details of a closed account) and the changelog entry. Deploy them, then turn on `partners_open`.
9. From here, never return an app to an older version: fix forward.

- [ ] **Step 1: Write the files.**
- [ ] **Step 2: Build the image locally** if Docker is running: `docker build -f apps/partners/Dockerfile .`. Expected: it builds and `/robots.txt` answers.
- [ ] **Step 3: Run everything:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, then every integration suite. Expected: PASS. Record the counts in `PLAN.md` §23.
- [ ] **Step 4: Review the whole diff** against the spec's anti-goals and `CLAUDE.md` rule 21.
- [ ] **Step 5: Commit** `docs(partners): setup and opening steps (F-202a)`.
