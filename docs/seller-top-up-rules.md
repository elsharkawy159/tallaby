# Seller top-up rules

Owner decision, 2026-11-17, updated 2027-01-01 (the trial is 7 days for every seller,
it was 3), 2026-12-29 (the smallest top-up is EGP 300, it was EGP 200), 2026-12-22 (EGP wallet: every seller, new or older, tops up at
least EGP 200 within 3 days of creating the store), 2026-12-01 (orders are no longer
hidden) and 2026-12-03 (3-day trial, the emails, Google Search Console). This file is the source of truth for what a seller gets before
their first top-up and what happens when the trial ends. It replaces
the earlier rules (F-84 grace of 2026-11-09, the short window of 2026-11-15 and
"old sellers never go offline"). The code lives in
`packages/lib/src/billing/order-lock.lib.ts`.

These rules apply only while billing is live (`billing_settings.usd_live`, the
switch that has been on in production since 2026-11-06; the wallet moved back
to EGP on 2026-12-22, `docs/plans/egp-pricing.md`). They change no money or
ledger logic.

**The rule (owner, 2026-12-22; 7 days since 2027-01-01):** every seller, new and older, must top up
at least **EGP 300** (EGP 200 until 2026-12-29) within **7 days of creating the store** (3 until 2027-01-01) to keep taking
orders. EGP 300 covers 150 Free orders at EGP 2. The smallest top-up is EGP 300,
the largest EGP 20,000, with no VAT. Plus and Pro pay no order fee. A balance
held in US dollars before 2026-12-22 was converted to EGP at that day's rate.

## 1. Activation

A seller is **activated** as soon as one of these is true, and stays activated
for good:

- one approved wallet top-up of at least EGP 300 (online or manual);
- the store wallet balance was ever above zero, which includes balance an admin
  adds by hand from the Admin project;
- an active paid plan (Plus or Pro).

Everything below describes a seller who is **not activated**.

## 2. The trial

| Seller | Trial length | Counted from |
|---|---|---|
| Every seller, new or older (owner, 2027-01-01) | 7 days | sign-up, but never before 2026-11-09 00:00 Cairo |

The three cohorts that used to differ (14 days before 2026-11-16, 7 days until
2026-12-04, 3 days after) all give 7 days now: `ORDER_GRACE_DAYS`,
`ORDER_GRACE_DAYS_SHORT` and `ORDER_GRACE_DAYS_NEW` in
`packages/lib/src/billing/order-lock.lib.ts` are all 7, and the two dates
(`SHORT_GRACE_FROM`, `NEW_GRACE_FROM`) stay only so no import breaks. A seller
who never topped up and is still inside their 7 days comes back online when the
2027-01-01 change is deployed; one whose 7 days ran out stays offline until one
top-up of EGP 300 or more.

The trial ends on its last day only. The number of orders received does not
shorten it.

## 3. During the trial

- The store is online and takes orders (once published, rule 12 in `CLAUDE.md`).
- Orders, customers and sales totals show normally in the dashboard, with full
  details in the bell, push and emails (owner, 2026-12-01; from 2026-11-16 to
  2026-12-01 they were hidden until activation).
- Campaign and win-back emails are held.
- Google Search Console can't be connected: the app asks for a first top-up and
  the server refuses a new verification code (owner, 2026-12-03). A code saved
  before that stays, and can be removed.
- AI: 3 credits a week (`AI_CREDITS_WEEKLY_NOT_ACTIVATED` in `packages/lib/src/plans`). When
  they are used, the dashboard asks the seller to activate: one top-up gives the Free plan's 30 a week. The same
  pop-up (`AiPointsDialog`) sells a topped-up seller a pack of 100 credits for EGP 50 from the wallet, or asks for a
  top-up when the wallet can't pay for it (owner, 2026-12-03; EGP 50, 2026-12-22).
- The dashboard shows how many days are left before the store goes offline.
- The card at the bottom of the sidebar (`components/dashboard/sidebar-offer.lib.ts`; owner, 2026-12-30) is amber and asks
  for the first top-up, with the trial's days left. It hides while a manual top-up is in review and for 24 hours after the
  first top-up; then the teal card for the paid plans takes its place, for a seller on Free.

### The emails (owner, 2026-12-03)

Arabic, each once. The ones about the top-up stop as soon as the seller is
activated or a manual top-up is in review.

| When (7-day trial) | Email |
|---|---|
| Store created | "Your store is ready", with the free days and the first top-up (EGP 300) |
| 24 hours after sign-up | Finish your store, only while it isn't set up |
| 24 hours before the trial ends (6 days after sign-up) | Your store goes offline within 24 hours |
| The trial ended (7 days) | Your store is offline |
| 2 days after that email | Still offline, the last reminder |

Each email goes once, ever: a seller who got one under the 3-day trial doesn't get it
again. A seller from before 2026-12-04 can also get the older day-7 setup reminder. Caps and details:
[`email-inventory.md`](email-inventory.md).

A WhatsApp message also goes once, ever, to a seller whose stores went offline this way (only with a published store that has an active product), asking for one top-up, between 10:00 and 21:00 Cairo (ROADMAP.md F-138, [`whatsapp.md`](whatsapp.md) §11).

## 4. When the trial ends without a top-up

- **Every store of the seller goes offline**: all storefront routes show the
  store-offline page (noindex) and checkout refuses new orders, the same as an
  unpublished store. A published store says "This website has expired" with a
  sign-in for the owner (F-190); an unpublished one keeps the neutral message. Marketplace listings follow the same rule they follow for
  an unpublished store.
- **AI stops**: 0 requests until the seller is activated.
- Orders, customers and sales totals still show normally (owner, 2026-12-01);
  campaign and win-back emails stay held.
- The seller **cannot bring the store back online** by any switch or button.
  When they try (the "Website live" switch, Publish, or any other action that
  would put the store online), the dashboard sends them to the wallet top-up
  page with the message: top up your wallet to bring your store back online.
- The dashboard, the builder and the product pages keep working, so the seller
  can keep preparing the store. Home is the normal one (setup steps, analytics):
  a pop-up asks for the top-up, once per browser session, and the notice at the
  top of Home stays (owner, 2026-12-31).

## 5. Coming back

- Activation (section 1) brings every store back online at once, releases the
  held emails and restores the full AI allowance.
- A manual top-up waiting for review keeps the stores online (or brings them
  back) while it is reviewed. If it is rejected and the trial is over, the
  stores go offline again.

## 6. What does not change

- An activated seller is never affected, whatever their balance later (the
  wallet may go negative, `CLAUDE.md` rule 7).
- A store the seller unpublished themselves stays offline until they publish it.
- A never-published store still needs a template and one published product, or
  the seller's Publish button, to go live (`CLAUDE.md` rule 12).
- When the order fee is taken is a wallet rule, not a top-up rule: while the
  `fee_on_delivery` switch is on (owner, 2026-11-26), it is taken when the order
  is delivered, or 14 days after it was created if still open, instead of when
  it is created (`PLAN.md` §13.1, §13.3; `docs/wallet.md` §15). Since the
  owner's 2026-12-01 decision the switch is off again: the fee is taken on every
  order when it is created (card orders: when paid), whatever its later status,
  and orders created while it was on are charged once by a backlog script. The
  trial, activation and offline rules above are the same either way.
