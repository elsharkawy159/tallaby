# Tallaby Partners: partners.tallaby.com (F-202, grows F-37)

Date: 2026-12-30. Status: **approved by the owner on 2026-12-30.** Nothing is built yet. Step 1's plan, with the few places where it narrows this design: [`2026-12-30-partners-step-1.md`](../plans/2026-12-30-partners-step-1.md). A reviewer checked it against the code on 2026-12-30.

"Owner" marks what the owner asked for or chose. "Call" marks my choice, which the owner can change; the main ones are in §3.

## 1. Why

Today only a Tallaby seller can refer other sellers, from one page in the seller dashboard (`/earn`). The people who meet many merchants (agencies, media buyers, freelancers, developers, creators) would have to open a store they don't need, and they see only totals and one list.

**Owner:** a separate dashboard at partners.tallaby.com with all numbers, analytics and reports, similar to partners.vondera.app; an "Invite merchant" feature; 20 % of what a merchant pays, for one year; **anyone can join**; an ID check before the first payout.

**It works if** a person with no store can join, share a link, follow each merchant from invite to payment, and get paid, without asking us anything.

### Goals

- Partner accounts that need no store.
- See every merchant's stage, every commission and every payout.
- Invite a merchant from the dashboard and know what happened next.
- Know which channel brings merchants who pay.

### Non-goals (now)

- Tiers and different rates. The rate stays one number in code (`REFERRAL_RATE_PERCENT`).
- Partners who refer partners, team members inside a partner account, a partner API.
- Automatic transfers. An admin still pays by hand and records the reference.
- Store affiliates (F-199, `affiliate.tallaby.com`) and the marketplace `affiliates` tables: a different product, untouched.

### Anti-goals (a failure even if it "works")

- A merchant's top-up fails because of anything in this feature.
- A commission is posted twice, lost, or moved to someone else.
- A partner sees a merchant's sales, orders, customers, email, or a phone number the merchant didn't agree to share.
- Tallaby's email address becomes a way to send spam.
- A page promises something the code doesn't do.

## 2. Approaches

| | For | Against |
| --- | --- | --- |
| **A. A new app, `apps/partners`, with sign-in copied from `apps/talent`** (picked) | Its own deploy and pages; sign-in for people without a store is already built; one session shared with the dashboard | One more app to host |
| B. More pages in the seller dashboard | No new deploy | Every page there expects a seller and a store, so "anyone can join" doesn't fit |
| C. Pages in `apps/marketing` on the partners host, like themes and apps | No new deploy | That app is public and cached; it would mix private money pages with it |

**Who joins:** the owner picked **anyone**, over sellers only. It costs a careful change to the money records (§5).

## 3. Choices for the owner to check

1. **ID check: legal name and ID number, no photos.** Tallaby Pay asks sellers for the same kind of details today. A withdrawal to an account in another name is **refused**, as Tallaby Pay does. Vondera asks for photos of both sides. Photos prove more, but we would have to store and protect them.
2. **The check covers everyone who was never paid before**, current sellers included. A seller verified for Tallaby Pay **with a national ID** passes at once, for as long as that check stays valid. One verified with a commercial register fills in the ID form, because that record names a company, not a person.
3. **The seller dashboard's `/earn` page becomes a short card** with the totals, the link and an "Open partner dashboard" button. Withdrawals happen in one place only.
4. The minimum stays EGP 500 for the whole balance, with no hold. Methods stay bank account and Vodafone Cash.
5. **Invite emails use our fixed text.** A partner can add the merchant's name, not a message of their own. That keeps our email address from being used for spam or tricks.
6. **A typed code beats the saved link.** If a merchant opened one partner's link, then types another partner's code at sign-up, the typed code counts. Between two links, the first still wins, as today.
7. **A merchant who deletes their account doesn't erase what the partner earned.** In today's database it would. An admin can still cancel those commissions if the merchant was fake.
8. **A partner who closes their account gives up the balance they didn't withdraw**, after a clear warning that shows the amount. A withdrawal already requested is still paid. A closed account earns nothing more.

## 4. Pages

Arabic has no prefix, English is under `/en`. Arabic is the default.

| Route | Page |
| --- | --- |
| `/` | Signed out: the landing page. Signed in: goes to `/overview` |
| `/signup`, `/login`, `/forgot-password`, `/reset-password` | Email and password, or Google |
| `/join` | For someone signed in who isn't a partner yet (every current seller): name, phone, accept the terms. A seller who already has a code sees only the terms, once, before the dashboard. Their link keeps working and earning meanwhile |
| `/go/<code>` | The link partners share. Goes to `tallaby.com/?ref=<code>`; `?l=instagram` names the source |
| `/overview`, `/merchants`, `/reports`, `/commissions`, `/payouts`, `/kit`, `/settings` | The dashboard. Never indexed |

### Overview

```
Welcome back, Omar                          [7 days | 30 days]  [+ Invite merchant]
┌ Your link  partners.tallaby.com/go/K7Q2XNP   [Copy] [WhatsApp] [Share]  Code K7Q2XNP ┐
├ Sign-ups ─┬ Active merchants ─┬ Earned (all time) ─┬ Available ─┬ Conversion ────────┤
└ Monthly earnings (12 months) ─────────┬ Sign-ups and first payments ─────────────────┘
  Needs a follow-up (5 newest)          │ This month · Available · [Withdraw]
  Earnings calculator
```

Cards for sign-ups and conversion follow the 7/30-day switch; money cards don't, and say so. A new partner sees three steps instead of empty charts: copy your link, invite a merchant, get paid.

### WhatsApp group pop-up

**Owner (2026-12-30):** the dashboard shows a pop-up inviting partners to the **Tallaby Affiliate** WhatsApp group, for news and updates: `https://chat.whatsapp.com/LTAE7xfLLDWITsuts488ci`.

- Opens on the partner's first visit to `/overview`, current sellers included. Two buttons: "Join the group" (opens WhatsApp in a new tab) and "Not now". Escape and the close button work too.
- **Call:** either answer means it never opens by itself again, on any device (`partners.whatsapp_prompt_seen_at`). We can't know whether the person really joined, so we never say they did.
- The link stays in the partner kit and the account menu. It is one constant in code, shown only to signed-in partners, never on the landing page.
- Never on top of another window, such as Invite merchant.

### Merchants

One page for Vondera's Leads and Merchants, because it is one journey. Tabs with counts: All, Invited, On trial, Active, Quiet, Trial ended. Search by store name.

| Stage | Meaning |
| --- | --- |
| Invited | An invite was sent and nobody signed up from it yet |
| On trial | Signed up, never paid, the trial hasn't ended (`trialEndSql`) |
| Trial ended | Signed up, never paid, the trial is over |
| Active | Has a paid plan now, or paid in the last 60 days |
| Quiet | Paid before, but not Active |

Columns: store name, stage, plan, store published or not, sign-up date, trial end, total paid, my commission, source, and **days left in the earning year** ("Year ended" after it). An account an admin marked as fake is shown as "Not counted".

"Needs a follow-up": trials ending within 5 days, ended trials of the last 30 days, and Quiet merchants with time left in the year.

Every signup creates a store by itself, so Vondera's "No store yet" stage doesn't exist here. "Published" is the useful step instead.

**Phone:** shown only when the merchant ticked "Let the partner who invited me contact me" at sign-up (off by default, shown only when a partner is attached). The merchant can switch it off in their account settings, and the number disappears at once.

### Invite merchant

A window opened from the top bar, Overview and Merchants:

1. **Share:** link, code, WhatsApp, Facebook, and a source name for the link.
2. **Email:** merchant's name (optional), email, Arabic or English. Tallaby sends it: who invites them, what Tallaby is, one button, and "Don't email me again".
3. **WhatsApp:** name and number. It opens WhatsApp with a ready message that the partner sends. **The number is never saved**, only the name.

Each invite shows: sent, reminded, signed up, paying, or not delivered.

- **One reminder**, 5 days later, only by email and only if nobody signed up.
- **Limits:** 20 emails a day per partner, 500 a day for everyone (settings in code), and one invite per address every 30 days from all partners together.
- An address that already has a Tallaby account, asked not to be emailed, or bounced shows the same "Not delivered". We never say which, so nobody can test who has an account.
- An invite lasts 60 days, like the link.

### Reports

Range: 7, 30, 90 days, this year, or custom (up to 12 months). Days and months are Cairo time.

1. **Journey:** clicks → sign-ups → published → paid at least once. Counted for merchants who signed up in the range.
2. **By source:** the same numbers and the commission for each source name.
3. **By sign-up month:** merchants, how many paid, total paid, commission.
4. **Earnings by month and by merchant.**

Each table exports to CSV that opens correctly in Excel, Arabic included. Clicks start on the day this goes live, and the page says so.

### Commissions

Every row: date, store, what they paid, 20 %, commission, and earned or cancelled (with the reason). Old EGP 100 rewards are listed as "Sign-up reward". Filters: month, merchant, state.

### Payouts

Available balance, what is still missing before a withdrawal (ID check, EGP 500, an open request), the ID form, the withdraw form, and the history with status, reference or reason.

### Partner kit

Logos, ready posts in Arabic and English, two PDFs in both languages ("Tallaby for merchants" and "How to explain Tallaby"), links to the help pages, the Tallaby Affiliate WhatsApp group, and support on WhatsApp. Every price in the PDFs and posts comes from code when they are made, and the owner approves the PDFs before they go up.

### Settings

Name, phone, language, password; which emails to receive (merchant activity, payouts); the saved payout account; and **Close partner account**.

- Closing needs a code sent by email, like deleting a seller account today. It ends the partner account only: a store on the same login keeps working.
- Deleting the **seller** account blocks the whole login today, so it closes the partner account too. That screen must say so and show the partner balance before the person confirms.
- Someone who comes back after closing asks support; an admin can reopen the account. The balance given up stays given up.

### Landing page

Hero with the 20 %, how it works, the calculator, what the dashboard shows (real screens with sample data marked as sample), who it is for, the terms, questions, sign-up. No invented numbers or testimonials. When it goes live, `tallaby.com/affiliates` redirects here (308).

## 5. Data

`sellers.id` is the same id as the person's login. So today's `referrer_seller_id` values are already login ids, and **every existing commission, payout and referral keeps its row and its value**. Only what the columns point to changes.

### New tables (server-only: RLS on, no policies)

| Table | Holds |
| --- | --- |
| `partners` | `id` (the login id), `name`, `phone`, `locale`, `status` (`active`, `suspended`, `closed`), `referral_code` (unique, same 7-character format), `terms_version`, `terms_accepted_at`, email switches, `payout_destination`, `whatsapp_prompt_seen_at`, dates |
| `partner_identities` | `partner_id`, `legal_name`, `id_type` (`national_id`, `passport`), `id_number`, `status` (`submitted`, `verified`, `rejected`), reviewer, reason, dates |
| `partner_invites` | `partner_id`, `channel` (`email`, `whatsapp`), `merchant_name`, `email` (email channel only), `locale`, `source`, `token` (unique), send state, `reminded_at`, `expires_at` |
| `partner_invite_opt_outs` | A hash of each address that asked for no more invites |
| `partner_link_clicks` | `partner_id`, `day` (Cairo), `source`, `clicks`. No visitor data |
| `partner_notifications` | The partner's bell, same shape as the seller's |

`partners.id` has **no cascade** from the login. When a login is deleted, a trigger clears the personal data and sets `closed`; the money rows stay. The bank details of a request that is still open are kept until an admin pays or refuses it, then cleared. The privacy page says this.

### Changes to existing tables

- `sellers`: `referral_source`, `referral_invite_id`, `partner_contact_consent_at`. `referred_by_seller_id` stays the one truth about who referred a merchant.
- `sellers.referred_by_seller_id`, `referral_commissions.referrer_seller_id` and `referral_payouts.referrer_seller_id` point to `partners` instead of `sellers`. The names stay, so the code running today keeps working.
- `referral_commissions.referred_seller_id` and `top_up_id` become `ON DELETE SET NULL`, with the store's name kept in a new `merchant_name` column and the merchant's id in `merchant_account_id`, which has no link to `sellers`. Admin cancels commissions by that id, so deleting a fake store can't protect the money.
- The Admin bell for a withdrawal writes `seller_id = referrer` (0117). For a partner with no seller row that insert fails and the bell is lost, so it must leave `seller_id` empty and carry the partner's name. The bell for a referral sign-up (0173) isn't lost, but would show no referrer name, so it reads the name from `partners`.
- `admin_audit_log.seller_id` also points to `sellers`, inside the same transaction: paying or refusing a partner with no store would **fail**. Partner actions are written with `target_type = 'partner'` and `target_id` instead, and always leave `seller_id` empty: rows with a seller are deleted with that seller, and the record of a payment must stay. No migration needed.
- `partners` becomes a reserved store address. The migration stops if a store already uses it.

### Order of work, so no top-up can fail

1. **Migration A (next free number), before the deploy.** Creates the tables. Adds a `partners` row for every id used in the three columns and every seller with a code. Removes the three old links to `sellers`. Adds a trigger on `sellers`, for **insert and update** of `referral_code`, so a seller who gets a code from the old code also gets a partner row.
2. **Deploy every app**: marketing, dashboard, storefront, admin, backend and partners. Joining stays **closed** behind a switch, `partners_open` (`platform_switches`).
3. **Check that all of them run the new version.** Old sign-up code looks for codes only in `sellers`, so it would ignore a new partner's code, and that referral could never be fixed later. Old Admin hides withdrawals of partners with no store.
4. **Migration B.** Fills in missing partner rows, `merchant_name` and `merchant_account_id`, adds the three links to `partners`, removes the trigger. It stops if any id has no partner row, because such a row would make that merchant's top-up or sign-up fail.
5. **Turn on `partners_open`.** From here, never go back to the old version of an app: fix forward.

The commission insert also gets its own savepoint. If it fails, the top-up still succeeds, the error is logged, and a daily job posts the missing commission from the succeeded top-ups. The unique `top_up_id` keeps that safe to repeat.

Both run on the test database first (staging is gone, `docs/ops/test-database.md`), then a rolled-back rehearsal on production, then production with the owner's approval (CLAUDE.md rules 4 and 6). A check before and after compares, per person, the number of referrals, the sum earned and the sum paid: they must be equal to the piastre.

## 6. Rules

**Commission:** unchanged. 20 % of each succeeded top-up, one row per top-up, for payments started within a year of sign-up, in the same transaction as the top-up. The switch from seller to partner changes who can be a referrer, not the amount.

**Balance:** unchanged (earned minus requested and paid). The withdrawal locks the partner row instead of the seller row, and checks, in this order: partner active, seller account (if any) not suspended, no open request, at least EGP 500, ID verified or already paid once, and the account holder's name matches the checked name. Someone already paid before has no checked name, so Admin compares it by hand, as today.

**Who referred a merchant**, decided once when the account is created and never changed:

1. a code typed at sign-up (a new optional field, filled in from the link),
2. else the saved link (60 days, first link wins),
3. else an unexpired invite sent to exactly that confirmed email, the oldest first.

Ignored when the partner is the same person: same login, same phone, or same email. The account is still created.

**Clicks:** `/go/<code>` and old `tallaby.com/?ref=` links both land on tallaby.com, and that page reports the visit once it has loaded, as store affiliates do. So old links count too, and simple bots don't. One visit per code, address and day (kept in Redis, not saved). The source name is cleaned: lower case, letters, digits and dashes, 30 characters, at most 50 names per partner; the rest count as "other".

**ID check:** an Egyptian national ID (14 digits) or a passport number. The full number is seen only by an admin who may handle money; the partner sees the last 4 digits. One ID can't serve two partner accounts: Admin gets a warning, not an automatic refusal.

**Suspended partner:** can sign in and read, can't invite or withdraw. Commissions are still recorded, as today.

**Every query** takes the partner id from the session and filters by it. No partner or merchant id from the browser is trusted.

## 7. Notifications

| Event | Bell | Email |
| --- | --- | --- |
| A merchant signed up | Yes | Yes |
| First payment from a merchant | Yes | Yes |
| Commission earned (one a day, summed) | Yes | No |
| Trial ending in 3 days | Yes | No |
| ID accepted or refused | Yes | Yes |
| Payout sent or refused | Yes | Yes |

A partner who is also a seller keeps today's seller bells too.

## 8. Admin

`Referrals` becomes **Partners**: everyone who joined, their numbers, status and the warnings that exist today (same phone), plus the same ID. New: ID checks, suspend and reopen with a reason, and the invites sent per partner. The withdrawal screen shows the checked legal name beside the account holder's name, with a warning when there is no checked name to compare. Commissions can be cancelled for one merchant or one row, also after the merchant is gone. Every change is audited, with the same permission as today (`canManageUsers`).

## 9. Security

- Sign-up, sign-in, invites, ID, withdrawals and clicks have rate limits in Redis.
- `/go/` redirects only to tallaby.com. No destination comes from the address.
- The merchant's name in an email is plain text: 60 characters, no links.
- Invite and opt-out links carry random tokens, never an email address.
- Withdrawals and ID changes need a recently verified session, as today's withdrawal does.
- ID numbers and payout accounts never reach the browser in full, the logs or analytics.

## 10. Steps

| Step | What | Result |
| --- | --- | --- |
| **1. Accounts and money** | Both migrations, `apps/partners` (sign-in, join, Overview, Merchants, Commissions, Payouts, ID check, Settings), the WhatsApp group pop-up, Admin › Partners, the short `/earn` card | Anyone can join and get paid |
| **2. Invites and reports** | Invite merchant, reminder, source names, clicks, code at sign-up, contact permission, Reports | Partners know what works |
| **3. Launch** | Landing page, partner kit, redirect from `/affiliates`, help pages, changelog | We can advertise it |

Each step is tested and committed on its own. Until step 3, `/` shows a short join page.

**Before step 1 goes live:** the 20 % program (F-37i) must be live. It is built but not deployed; the live site still runs the EGP 100 reward.

**Sign-in:** the code comes from Tallaby Talent, which is built but not live, so nobody has used it on production yet. Step 1 tests sign-up, Google sign-in and password reset on partners.tallaby.com before `partners_open` is on.

**Setup the owner does once** (like Talent): the app in Coolify, its domain, one address in Supabase's redirect list, and two GitHub settings. I will write the exact steps in `docs/ops/partners-setup.md`.

## 11. Checks

- **Unit:** stages at their exact edges, days left, attribution order, source cleaning, withdrawal reasons, invite limits.
- **Database:** a partner with no store earns, withdraws and is paid; the same top-up twice gives one commission; two withdrawals at once give one request; partner A can't read partner B's merchants, invites or payouts; deleting a merchant keeps the commission, and an admin can still cancel it; a failed commission never stops a top-up and is posted by the daily job; closing a partner account with an open withdrawal; a name that doesn't match is refused; old code and new code both work between the two migrations; sums before and after migration A and B are equal.
- **By hand on staging:** join with a new email, invite, sign up from the invite, top up, see the commission, pass the ID check, withdraw, pay it in Admin. In Arabic and English, on a phone and a computer.

## 12. Left to the builder

File names inside the feature split (CLAUDE.md rule 14), chart components (the dashboard's), exact limits not named here, wording (Arabic first, `content-writer`), and how sign-in code is shared with Talent.

## 13. Documents to update

`ROADMAP.md` (F-202, F-37), `PLAN.md` §13 and §23, `PROJECT.md` (the new app), `CLAUDE.md` rule 6 and `docs/ops/migrations-log.md` (migrations), the help page `settings/affiliate-program` in both languages, the program terms, the privacy page, and the changelog on launch day.
