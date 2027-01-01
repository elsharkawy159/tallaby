# Tallaby Partners as the sales platform (F-202d)

**Status:** requested by the owner on 2026-12-30, with the instruction to build without stopping unless a destructive migration, an unresolved business question or a production step needs approval. Extends `2026-12-30-partners-design.md` (approved), whose steps 2 and 3 are taken in here (section 13).

## 1. Why

partners.tallaby.com becomes the one place where Tallaby gains merchants, through people outside the company (partners, 20 % for a year) and inside it (sales employees with targets and bonuses). The owner gets one honest answer to "what does a paying merchant cost us, and from which channel".

**Goals**
1. One site, one login. What a person sees follows their role.
2. A specialist opens the site and knows whom to contact today, where they stand this month, and what the next step earns them.
3. An admin sets up an employee in a few minutes from a template and can change any number for that person.
4. Every merchant has one recorded origin and one owner, and is rewarded once.
5. A closed month never changes by itself.

**A failure even if it "works"**
- An employee, manager or partner receives a salary, a total or somebody else's pay in any response, even unseen in the page's data.
- A partner loses a merchant, a commission or a page they have today.
- One merchant pays both a partner and an employee without an admin's recorded approval.
- A problem in this system stops a top-up or a sign-up.

**Not now:** paying salaries, dialling or messaging from the site, collecting leads with AI (we import what it finds), team bonuses for managers, a mobile app.

## 2. What the code says (checked 2026-12-30)

- Real money enters only as `seller_wallet_top_ups`; the minimum is EGP 300. A plan bought directly is a top-up of its price with `metadata.plan`, then a wallet debit. A plan paid from the wallet may be spending a gift or an admin credit.
- A successful top-up can't be reversed or refunded.
- "Registered" is the moment the `sellers` row is made: login confirmed, address and phone given.
- No UTM, landing page or ad click is stored for merchants. No leads, notes or follow-ups exist.
- All admins hold the same permissions.
- A commission is posted inside the top-up's transaction from two places, in a savepoint, with a daily repair.

## 3. Where the request and the code differ: the choices made

| # | Request | Choice |
| --- | --- | --- |
| 1 | Paying = first top-up of at least EGP 300, or first subscription of EGP 500 | Plus costs EGP 499. Both cases are one rule here: the merchant's **first successful top-up of at least the threshold (300, a setting)**. It is labelled "subscription" when it bought a plan, else "wallet top-up". A plan paid with a gift or an admin credit isn't a payment |
| 2 | Handle refunds | The owner says sellers are never refunded, so there is no refund state. A payment stops counting only when an admin rejects it with a reason (fake account, own account) |
| 3 | 14 days' validation | Kept, as one setting for everybody, not per person. A payment is "pending", then "approved" by a daily job unless rejected |
| 4 | Affiliate default: EGP 60 for a EGP 300 top-up | That is today's 20 %. The rule stays 20 % of every payment for 12 months |
| 5 | Administrator sees compensation | All admins are equal today, so salary access is given by name (section 4). At first only the owner has it |
| 6 | Managers compare employees; nobody sees others' pay | Managers see counts, targets and percentages, never money of others. Team pages have their own type without bonus amounts; the calculation's result is never sent to them |
| 7 | One reward per merchant | A partner's link that came first keeps the merchant. An employee can be added only with an admin's approval |
| 8 | Create the merchant's account, then activate | No login exists until the merchant opens the invite and picks a password. Nobody ever holds a temporary password |

## 4. Roles and access

| Role | Where it lives | Sees |
| --- | --- | --- |
| Affiliate partner | `partners` (unchanged) | Today's partner pages |
| Merchant acquisition specialist | `sales_members.role = 'specialist'` | Own leads, merchants, targets, bonuses |
| Sales manager | `sales_members.role = 'manager'` | Own team's leads, merchants, counts and targets |
| Administrator with `sales.manage` | `admin_grants` | People, leads, targets, bonus rules and bonus amounts |
| Administrator with `sales.compensation` | `admin_grants` | Also salaries, totals and every cost |

- Roles are rows in a code registry (`packages/lib/src/sales/roles.lib.ts`): each role is a list of capabilities (`leads.own`, `leads.team`, `merchants.own`, `targets.own`, `incentives.own`, `team.performance`, …). Pages and actions ask for a capability, never for a role name. A new role is a new entry.
- `admin_grants(user_id, permission, granted_by, created_at)` with permission `sales.manage` or `sales.compensation`. **Only holders of `sales.compensation` can grant it, never to themselves.** The first grant is one SQL line at go-live, for the owner.
- Admin pages for employees and leads need `sales.manage`; any page or field with pay needs `sales.compensation`. Without it, the server doesn't load the number and the page says who to ask. **Bonus rules and amounts are not private from `sales.manage`; salary, total and cost are.** Someone with only `sales.manage` can add a person with the salary "not set", and that person's month can't close until it is filled.
- An admin who is also an employee can't edit their own pay, approve their own payment or close their own month (the self-approval rule of 2026-12-30).
- Employment type (full-time, part-time, custom) is a field, never a role.

**Partner and employee on one login:** allowed. Merchants they brought as a partner keep paying their commission. While they are an active employee their partner link takes no new merchants, and such a sign-up doesn't count for them as an employee either. This is a deliberate change in `resolveReferrerForSignup`, for these people only, and their partner pages say so.

## 5. Privacy of pay

Pay sits in its own table, `sales_pay_private`. Nothing the partner site calls may import it:

- `packages/lib/src/sales/private/` is the only code that reads the table, exported as `@workspace/lib/sales/private`. A test fails if `apps/partners` or any non-private sales file imports it.
- The partner site's functions return named types with no pay field. A test runs every one of them as employee, manager and partner, with salary 98,765.43, and fails if a private field name, the salary or a total made from it appears in the output, in any form: piastres, with or without separators, Arabic digits.
- Pay never goes into logs, audit text, bells, emails, caches or exports outside Admin. An audit row says "salary changed" with who and when, in fixed words. The typed reason for a pay change and the values stay in the private table, because people write amounts in reasons.
- A closed month keeps its salary and total in `sales_month_private`, never on the row the employee's pages read.
- Error messages never carry query values (`logServerError`).

## 6. People and pay plans

**`sales_members`**: own id, `user_id` (unique, empty until the person first signs in with the confirmed email the admin entered), role, status (`invited`, `active`, `paused`, `ended`), manager, employee number, name, email, phone, picture, employment type, hours a day, joined on, ended on, currency (EGP), referral code, language.

**`sales_templates`**: name, role, employment type, hours, rules (below), plus salary in the private table. Two ship as starting data, all editable:

| | Part-time | Full-time |
| --- | --- | --- |
| Hours a day | 4 | 8 |
| Salary (private) | 3,500 | 7,000 |
| Maximum KPI bonus | 1,500 | 3,000 |
| Registrations target, weight, bonus | 50, 30 %, 450 | 100, 30 %, 900 |
| Paying merchants target, weight, bonus | 20, 70 %, 1,050 | 40, 70 %, 2,100 |
| Paying merchants that unlock the registration bonus | 10 | 20 |
| Extra | 300 for every 5 above target | the same |

**`sales_plan_versions`**: one row per person and change: rules, effective month, made from which template, who, why. Private salary and notes hang off the same version. A template edit never touches a version; "Apply to people" makes new versions for the people picked, from next month.

**Rules** are one validated JSON shape, so a new KPI needs no migration:

```ts
type PayRules = {
  maxBonus: number;                       // piastres
  kpis: { key: KpiKey; target: number; weight: number; unlock?: { key: KpiKey; min: number } }[]; // weights add up to 100
  extra: { key: KpiKey; groupSize: number; amount: number; cap: number | null } | null;
  prorate: boolean;                       // true
};
type KpiKey = "registered" | "paying";
```

- A KPI's bonus is `maxBonus × weight`; the last KPI takes the rounding remainder, so they always add up to `maxBonus`.
- Changes start next month by default. An admin with pay access may date one to the current month with a reason. A closed month never takes a new version.

## 7. Calculation

One pure function, `calculateMonth(rules, counts, share)`, in integer piastres:

```
kpi bonus   = floor(kpiMax × min(done, target) ÷ target)        0 while its unlock isn't reached
extra       = floor(max(0, paying − target) ÷ groupSize) × amount, up to the cap
incentive   = bonuses + extra + adjustments
total       = salary + incentive                                  private code only
```

- A target of 0 gives no bonus and no extra. Otherwise every merchant would count as "above target".
- **Approved** is the calculation over approved payments only; **pending** is the calculation over approved and pending payments, minus approved. They always add up, unlocks included. Registrations need no waiting time.
- **Joining or leaving mid-month** (`prorate`): targets, unlocks and maximum bonuses are multiplied by the share of calendar days worked; targets and unlocks round up, and the maximum bonus is rounded down to a whole piastre once, before it is split between the KPIs. The extra rule keeps its group size and amount. A paused person's month keeps counting unless an admin sets the days.
- Reference case: part-time, 60 registered, 30 paying: 450 + 1,050 + 600 = 2,100 incentive; 5,600 with salary.

**Counts come only from saved credits, never from who owns the merchant now.** `sales_credits`: member, kind (`registered` or `paying`), merchant account, event time, month, state (`pending`, `approved`, `rejected`), reason, who decided. One credit per merchant and kind.

- Registered: made with the acquisition, for its owner at that moment, in the Cairo month the `sellers` row was made.
- Paying: made with the first payment, for the owner at that moment, in the Cairo month the wallet was credited. A transfer sent in January and approved in February is a February payment. Each merchant once, ever.
- **Only while employed:** a registration or payment counts when it happens between the joining day and the last day, both included (Cairo days). Later payments of a leaver's merchants are credited to the new owner, or to nobody. Otherwise one day's reduced target would meet a whole month's payments.
- Changing the owner later moves future credits only.
- No credit for the person's own second account (same login, email or phone).
- A credit found after its month closed goes to the next open month, with a note.
- **Rejecting** a credit (fake account, own account) needs a reason and is possible at any time. If its month is closed, the system recalculates that month from its saved rules and adds the exact difference as an adjustment in the next open month, or on a final settlement row for someone who has left. An admin can take a rejection back.
- A merchant who pays and then deletes the account while the payment is pending is flagged for an admin, not rejected by itself.
- **When an admin gives an employee a partner's merchant or grants a claim**, the approval names what it credits: registration, payment or both.

## 8. Where a merchant came from

**`merchant_acquisitions`**, one row per merchant account, made in the sign-up transaction inside a savepoint, with a daily repair:

- `source`: `partner_link`, `employee_link`, `employee_invite`, `partner_invite`, `paid_ads`, `organic_search`, `social`, `direct`, `admin`, `other`, `unknown` (every merchant from before go-live with no link)
- first touch: time, landing path, UTM values, referring site, ad network (from the presence of a click id; the id itself isn't kept)
- the current owner (`partner`, `employee`, `none`), lead, invite, method, times. Who is rewarded is in `sales_credits` and, for partners, in the commissions
- an approved double reward: who approved it and why, empty by default

It keeps the merchant's account id as plain text with no foreign key, plus the store name and the registration time, as commissions do with `merchant_account_id`. Deleting a merchant changes none of it.

**Nothing is lost if saving fails.** What the request knew (employee code, invite, first touch) is written with the `sellers` row itself, in one column `signup_origin`. The daily repair builds a missing acquisition from it. Both places that create sellers write it (`ensure-seller-account.ts`, marketplace `become-seller.server.ts`). An email sign-up often finishes in another browser, so the same values also travel in the sign-up's metadata, like `signup_ref` today, and the server checks them again. `sellers.referred_by_seller_id` stays the only thing that decides a partner's commission.

**`merchant_acquisition_events`** keeps every change: old owner, new owner, who, why.

**First touch:** a cookie, `tallaby_src`, 60 days, set once by the marketing, dashboard and marketplace proxies. It holds only the fields above, no personal data, and is written at sign-up. The privacy page mentions it at launch.

**Who owns a new merchant, in this order**
1. A partner's code typed at sign-up.
2. A partner's saved link, as today.
3. A partner's invite that is still valid, opened or matched by confirmed email.
4. The employee's invite the merchant opened, or one matched by confirmed email.
5. An employee's saved link.
6. A lead with the same **confirmed email**, assigned and contacted within 60 days.
7. Nobody; the source comes from the first touch.

If a partner wins and an employee also had a claim, the case goes to "Conflicts" in Admin.

A lead with the same phone but another email is only suggested to an admin, because phones aren't checked at sign-up. An employee can never claim a merchant that already exists; they can ask, and an admin decides.

**Codes:** employees get a code of a shape no partner code can have, held by a check on both tables. Their link sets its **own cookie**, `tallaby_emp`. `tallaby_ref` keeps its rules untouched, so an employee's link opened first can never block a partner's link opened later.

**A person who leaves:** their link and invites stop counting at once, and their merchants who haven't paid go to a list to reassign. A paused person's link keeps working.

## 9. Invites

One table, `merchant_invites`, for partners (approved design) and employees.

- Token: 32 random bytes, only its SHA-256 is saved, used once. Valid 14 days for an employee's activation link; 60 days for a partner's invite credit. Sending again cancels the older link.
- The link opens `tallaby.com/invite/<token>`: who invites them, the email (fixed), password, store address and phone, then today's store setup. The server makes a confirmed login, because the link proves the email: it is **only ever emailed**, never shown to or copied by the person who invites. Rate limited; a used, old or wrong link shows one plain page.
- Opening the page never uses the link up, because mail programs open links by themselves. It is used up only when the `sellers` row exists. If the login was made but the store address was taken, the same link lets the same person continue.
- If the browser is signed in as somebody else (the employee, for example), the page says so and offers to sign out first.
- An address that already has a **store account** gets no link. The employee sees "This merchant is already on Tallaby"; a partner sees only "Not delivered" (approved design). An address that only shops on Tallaby does get the invite: it asks the person to sign in, then finishes the store. Employees are identified staff, limited to 50 invites a day, and every check is logged.
- An invited merchant counts for nothing until the `sellers` row exists.
- Emails carry "Don't email me again", kept for all invites.

## 10. Leads

**`leads`**: business and contact name, email, phone, their normalised forms, industry, city, website, social links, source, score and note from the import, status, owner, next follow-up, last contacted, merchant. **`lead_activities`**: call, WhatsApp, email, meeting, note, status change, assignment, automatic. **`lead_imports`**: file name, mapping, counts, who.

- One open lead per phone and per email (unique indexes on the normalised forms). An existing merchant is refused with the reason.
- Statuses by hand: new, contacted, no response, interested, follow-up needed, not interested. **Invited, registered and paid are set only by the system**, and never go backwards by hand.
- **Import (Admin):** Excel or CSV read in the browser as the product import does, up to 5,000 rows. Steps: file, match columns (Arabic and English headers guessed), check, import. The check shows new, duplicate in the file, already a lead, already a merchant, and wrong; the rejected rows download as Excel with the reason. The server checks everything again, in batches.
- **Work:** table with search, filters and bulk actions; board by status with drag and drop and a menu for keyboards and phones; a lead page with its history. Contact buttons open WhatsApp, phone or email and offer to record the contact.
- **Reach:** a specialist sees their own leads; a manager their team's and the unassigned ones given to the team; Admin all. Reassigning keeps the history.
- A specialist's list has no export. Admin exports are recorded.
- Leads never touched are deleted 12 months after import; the privacy page says where business contacts come from.

## 11. Pages on partners.tallaby.com

The session decides the menu. Partners' pages stay as they are.

**Specialist**
- **Overview:** today's follow-ups first; registrations and paying merchants against target; "N more to unlock", "N more to the next EGP 300"; approved and pending bonus; conversion this month; own link; newest leads.
- **Leads**, **Merchants** (business, industry, registered, source, payment state, plan or top-up, published, products, orders as a count, last activity), **Performance** (month by month: counts, targets, bonus, extra, adjustments, state; CSV and print), **Settings**.
- Never shown: shopper data, sales amounts, payment details, the merchant's password or documents. The merchant's phone and email are shown, because reaching them is the job and they come from the lead or invite.

**Manager:** Team overview (funnel, each person's counts against target), leads to assign, one person's page without money, reports.

**A paused or ended employee** sees a page that says so. Their past months stay readable for 90 days, then access ends.

**First sign-in:** Admin adds the person with an email; they get a link to choose a password or sign in with Google using that email.

## 12. Admin › Sales

- **People:** list; add or edit in eight sections (person, role, employment, targets, KPIs, extra, preview, start date and notes). Picking a role or template fills the rest; changed fields are marked, with "Back to the template". A calculator shows the result for any two numbers as they type. Save as a new template.
- **Partners:** today's page, plus the partner's own percentage and months.
- **Leads:** all leads, import, assign, conflicts and requests.
- **Months:** per person, open → under review → closed. Closing needs every credit of that person's month approved or rejected, saves the counts, rules and amounts (salary and total in the private table), and can't be undone. A payment nobody is credited for never blocks a month. Later corrections are **adjustments** with a reason in the next open month. "Paid" is a separate mark with date and reference.
- **Reports** (pay access for any cost):
  - Merchants, registered and paying, by source, person, team, industry and payment type
  - Month conversion (paying this month ÷ registered this month) beside **cohort** conversion (of those who registered in a month, how many paid within 30, 60, 90 days). Both are named and explained
  - Cost: salaries, bonuses, extras, partner commissions; per registered and per paying merchant
  - Still active 30, 60, 90 days after registering
  - Money, never added together: top-ups received; balances not spent (gifts shown apart); fees and services charged from wallets; plans charged
  - Contribution margin is left out until costs of service are recorded, and the page says why

**A partner's own commission (owner, 2027-01-01):** an admin gives each partner a whole percentage (1 to 100) and a number of months from the merchant's sign-up (1 to 120). There are no plans to choose from, no fixed amount for a first payment and no copy on `sellers`. Each change is a row of `partner_terms` (`0264`), never edited: percent, months, for new merchants only or for the current ones too, from when, which admin, a note. A payment reads the newest row that had started when the payment started and that covers its merchant (for everybody, or older than the merchant's sign-up). **No row means 20 % for 12 months**, so no partner's earnings change on the day this ships. The commission, the daily repair, who still earns (section on origin) and the partner's pages all read it through one function. A change never touches a commission already earned or a payment started before it, and nobody changes their own. The partner reads the new terms in their bell, never the note or who set them, and a seller also reads them on `/earn` for 30 days. Public pages keep the default; `/join` shows somebody who has own terms theirs (ruling L-38). Admin shows which current merchants still earn under other terms, and "Own terms" finds their partner too. **One merchant, one reward (ruling L-37):** when a change for the current merchants makes a partner earn again from merchants an employee has a live credit for, the admin approves how many, or nothing is saved. Such a change and a move of a merchant wait for each other.

## 13. What joins from the approved partners design

Invites, clicks and `/go/<code>`, source names, the typed code, contact permission, Reports, the trial-ending bell; then the landing page, partner kit, redirect, help pages and changelog. Their rules stay as approved.

## 14. Safety

- **First payments:** `merchant_first_payments`, one row per merchant account, with the account id, name, amount, time and top-up id as plain values. It is written after the commission in both confirming functions, with every read and write inside its own savepoint. It always looks up the merchant's **earliest** qualifying top-up, never assumes the current one is the first. A failure is logged and posted by the daily job; it never stops a payment.
- **Merchants who paid before this system:** the migration saves their first payment from history, marked as not rewardable, so an old customer's next top-up can never count as new. Top-ups by Tallaby's own and test accounts don't count.
- Every employee query filters by the session's member, every manager query by the team. Ids from the browser are checked, never trusted.
- Closing a month, moving a merchant and deciding a credit lock their row; each is recorded in the audit log.
- New tables: RLS on, no policies. Migrations add only; they run before the code that needs them. The next free number is taken when a task starts.
- A switch, `sales_team_open`, keeps employees out until the owner opens it. Collecting sources and first payments starts at deploy, so reports have data early.
- Reports read ranges up to 12 months, with indexes; closed months are read from their saved rows.

## 15. Order of work

| Phase | Result |
| --- | --- |
| **0** | Partners step 1 finished: payouts, ID check, settings, seller dashboard, setup steps |
| **1. Base** | Tables, roles, grants, pay plans, calculation, privacy tests |
| **2. Admin › People** | Add and edit employees and templates, calculator |
| **3. Origin** | First touch, acquisitions, first payments, conflicts |
| **4. Invites** | For employees and partners, activation page, partner extras of section 13 |
| **5. Leads** | Import, assign, table, board, history |
| **6. Dashboards** | Specialist and manager pages |
| **7. Months and reports** | Closing, adjustments, Admin reports, partner reports |
| **8. Launch** | Landing page, partner kit, help pages, the privacy page's line on where business contacts come from (needed before the first import of leads), whole-system browser test |

## 16. Checks

The eleven browser flows of the request, plus: the reference case and its edges (0, exactly at target, one below an unlock, one below a group); a merchant who registers on 31 January at 23:59 Cairo and pays on 2 February; the same payment event twice; two admins closing one month; a partner link and an employee invite on one merchant; an invite link used twice, late or with another email; an import with Arabic headers, duplicates and bad rows; every partner test of step 1 unchanged; a merchant who paid last year and tops up again (no credit); a credit rejected after its month closed; an employee link opened before a partner link; a failed save repaired the next day; an invite whose store address was taken half-way.

## 17. For the owner to decide later (nothing waits on them)

1. Who, besides you, may see salaries. At first: nobody.
2. Whether a manager gets a bonus of their own. At first: a manager can have a personal plan like a specialist, with no team bonus.
3. The words in the invite email and the employee's first email, before launch.
