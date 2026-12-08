# Seller top-up rules

Owner decision, 2026-11-17, updated 2026-12-01 (orders are no longer
hidden) and 2026-12-03 (3-day trial, the emails, Google Search Console). This file is the source of truth for what a seller gets before
their first top-up and what happens when the trial ends. It replaces
the earlier rules (F-84 grace of 2026-11-09, the short window of 2026-11-15 and
"old sellers never go offline"). The code lives in
`packages/lib/src/billing/order-lock.lib.ts`.

These rules apply only while the USD switch is on (`billing_settings.usd_live`,
live on production since 2026-11-06). They change no money or ledger logic.

## 1. Activation

A seller is **activated** as soon as one of these is true, and stays activated
for good:

- one approved wallet top-up (online or manual);
- the store wallet balance was ever above zero, which includes balance an admin
  adds by hand from the Admin project;
- an active Pro plan.

Everything below describes a seller who is **not activated**.

## 2. The trial

| Seller | Trial length | Counted from |
|---|---|---|
| Signed up before 2026-11-16 00:00 Cairo | 14 days | sign-up, but never before 2026-11-09 00:00 Cairo |
| Signed up from 2026-11-16 00:00 until 2026-12-04 00:00 Cairo | 7 days | sign-up |
| Signed up on or after 2026-12-04 00:00 Cairo (owner, 2026-12-03) | 3 days | sign-up |

So the first 14-day trials end on 2026-11-23 00:00 Cairo. The 3-day date is
`NEW_GRACE_FROM` in the code; it must not be earlier than the deploy that
ships it, so nobody who was promised 7 days gets 3.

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
- AI: 5 requests a month (`AI_CREDITS_MONTHLY_NOT_ACTIVATED`; owner, 2026-12-02, it was 20). When
  they are used, the dashboard asks the seller to activate: one top-up gives 100 a month. The same
  pop-up (`AiPointsDialog`) sells a topped-up seller more points from the wallet, or asks for a
  top-up when the wallet can't pay for 100 points (owner, 2026-12-03).
- The dashboard shows how many days are left before the store goes offline.

### The emails (owner, 2026-12-03)

Arabic, each once. The ones about the top-up stop as soon as the seller is
activated or a manual top-up is in review.

| When (3-day trial) | Email |
|---|---|
| Store created | "Your store is ready", with the free days and the first top-up |
| 24 hours after sign-up | Finish your store, only while it isn't set up |
| 24 hours before the trial ends (48 hours after sign-up) | Your store goes offline within 24 hours |
| The trial ended (72 hours) | Your store is offline |
| 2 days after that email | Still offline, the last reminder |

Sellers with a 7 or 14 day trial get the same emails around their own end date,
and also the older 7-day setup reminder. Caps and details:
[`email-inventory.md`](email-inventory.md).

A WhatsApp message also goes once, ever, to a seller whose stores went offline this way (only with a published store that has an active product), asking for one top-up, between 10:00 and 21:00 Cairo (ROADMAP.md F-138, [`whatsapp.md`](whatsapp.md) §11).

## 4. When the trial ends without a top-up

- **Every store of the seller goes offline**: all storefront routes show the
  store-offline page (noindex) and checkout refuses new orders, the same as an
  unpublished store. Marketplace listings follow the same rule they follow for
  an unpublished store.
- **AI stops**: 0 requests until the seller is activated.
- Orders, customers and sales totals still show normally (owner, 2026-12-01);
  campaign and win-back emails stay held.
- The seller **cannot bring the store back online** by any switch or button.
  When they try (the "Website live" switch, Publish, or any other action that
  would put the store online), the dashboard sends them to the wallet top-up
  page with the message: top up your wallet to bring your store back online.
- The dashboard, the builder and the product pages keep working, so the seller
  can keep preparing the store.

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
