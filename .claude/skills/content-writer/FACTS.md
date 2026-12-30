# Tallaby copy facts (checked 2026-12-03)

Every fact here has a source. Before you publish a claim, open its source again: these change often, and the code beats any doc. If a fact is missing here, check the code and `ROADMAP.md` before writing it; if you still can't confirm it, leave it out.

## Brand

| Fact | Source |
| --- | --- |
| Arabic name **طلبي** (never تالابي); Latin **Tallaby**, site **tallaby.com** | `CLAUDE.md` rule 13; `.claude/skills/brag-slim/TALLABY_VIDEO_RULES.md` §1 |
| Words: الهاتف، التاجر، جنيه، البريد الإلكتروني، النطاق، العلامة التجارية. Never الجوال، موبايل، البائع، إيميل، دومين، براند، ج.م | `docs/marketing-site-rules.md` (Copy), owner 2026-11-06 |
| No invented proof: no made-up seller counts, testimonials, ratings, logos, revenue or press | `docs/marketing-site-rules.md` (Facts); `TALLABY_VIDEO_RULES.md` §1 |

## Pricing (live on production since 2026-11-06)

| Fact | Source |
| --- | --- |
| **When the Free fee is taken:** when the order is created, whatever happens to it later; card orders when the payment is confirmed; an order that looks fake or repeated only if it is delivered. The `fee_on_delivery` switch is off on production since 2026-12-03, so never write "you pay only for delivered orders" | `ROADMAP.md` §7 (2026-12-03, "The order fee is taken when the order is created"); `docs/wallet.md` §15 |
| **Free:** EGP 2 per created order (exact, in Egyptian pounds), no monthly fee, no percentage of sales; 1 store, 2 store languages, 2 team members, 120 AI credits and 500 campaign emails a month. A new seller tops up at least EGP 300 within 3 days (EGP 300 covers 150 orders; owner, 2026-12-29) | `docs/plans/egp-pricing.md` (owner, 2026-12-22); `packages/lib/src/billing/egp-prices.lib.ts` (`FREE_ORDER_FEE_PIASTRES`); `packages/lib/src/plans/index.ts` |
| Pricing is in Egyptian pounds only, for every visitor: no dollar, riyal, euro or dirham prices of ours (owner, 2026-12-22; Paymob takes EGP only; other currencies wait for an international gateway) | `docs/plans/egp-pricing.md`; `apps/marketing/lib/marketing/pricing.lib.ts` |
| **Plus** (called Basic until 2026-12-30, owner; the id in code and data is still `basic`; never call our plan Basic or Growth): EGP 499 a month, EGP 4,990 a year (10 months, about EGP 416 a month), no order fee; up to 5 stores, 3 store languages, 5 team members, 600 AI credits and 3,000 campaign emails a month | `packages/lib/src/billing/egp-prices.lib.ts` (`BASIC_MONTHLY_PIASTRES`); `plans/index.ts` (`basic`, `PLAN_NAMES`) |
| **Pro:** EGP 1,199 a month, EGP 11,990 a year (owner, 2026-12-29), no order fee; up to 10 stores, unlimited store languages, 10 team members, 2,000 AI credits and 10,000 campaign emails a month | `egp-prices.lib.ts` (`PRO_MONTHLY_PIASTRES`); `plans/index.ts`; `docs/marketing-site-rules.md` |
| AI credits are given weekly (30 / 150 / 500, renewed Saturday 00:00 Cairo, no roll-over); copy shows the monthly figure (120 / 600 / 2,000). Plus and Pro can be paid yearly for 10 months (2 months free) | `plans/index.ts` (`aiCreditsWeekly`, `aiCreditsMonthlyShown`); `billing/plan-prices.lib.ts` |
| Use the exact tokens `{orderFee}`, `{basic}`, `{pro}`, `{topUpMin}` and `{topUpMax}` for our prices; never type a number | `apps/marketing/lib/marketing/pricing.lib.ts` (`COPY_VARS`) |
| **Features by plan** (F-204): Google Sheets, product and channel reports, Tallaby Pay and Affiliates are on Plus and Pro; API keys and webhooks on Pro only. Everything else, AI assistants (MCP) included, is on every plan for now: never write "free forever", because features can move to a paid plan later | `plans/index.ts` (`PLANS`); spec `docs/superpowers/specs/2026-12-30-plan-features-design.md` |
| Top-ups are EGP 300 to EGP 20,000, paid in EGP, no tax added | `egp-prices.lib.ts` (`TOP_UP_MIN_PIASTRES`, `TOP_UP_MAX_PIASTRES`); `docs/marketing-site-rules.md` |
| Say plainly wherever "free" comes up: the first top-up is needed to keep the store online and to send campaigns. **Orders are never hidden:** orders, customers and totals show normally before the top-up (owner, 2026-12-01). Before it, AI has 3 credits a week (`AI_CREDITS_WEEKLY_NOT_ACTIVATED`), and none once the days run out. tallaby.com shows the new-seller window, 3 days (`ORDER_GRACE_DAYS_NEW`; owner, 2026-12-03), through `{days}`; never type the number. Orders no longer end the window (never write "or at your first order, whichever comes first"). When the days run out without a top-up, every store of the seller goes offline until they top up. Every seller has the same 3 days since 2026-12-22 (owner). Google Search Console also needs the first top-up | `packages/lib/src/billing/order-lock.lib.ts` (`ORDER_GRACE_DAYS_NEW`, `NEW_GRACE_FROM`, `orderGraceDays`, `storeOffline`); `docs/seller-top-up-rules.md`; `apps/marketing/lib/marketing/pricing.lib.ts` (`COPY_VARS`) |
| **Affiliate program:** 20 % of every amount a referred seller pays (top-up or plan) for one year from their sign-up, counted once on the money paid, in cash, from EGP 500. It was EGP 100 per seller until 2026-12-29 | `packages/lib/src/referrals/referrals.lib.ts` (`REFERRAL_RATE_PERCENT`, `REFERRAL_EARN_MONTHS`) |
| Credit and email pack prices and **app prices are never shown on tallaby.com**; say the cost is shown in the dashboard before turning it on, and never call an app free. Exception: the order confirmation, by email and WhatsApp, is free and on for every store; order status messages are optional and paid per order (F-127) | `docs/marketing-site-rules.md` (Facts), owner 2026-11-05 |
| The EGP 5 fee, the dollar wallet and dollar prices, the 7-day trial and the EGP 100 welcome gift are history; don't use them in new copy | `CLAUDE.md` rule 7; `docs/plans/egp-pricing.md` |

## What Tallaby does and doesn't do

| Fact | Source |
| --- | --- |
| **Tallaby does not deliver orders.** Sellers use their own riders or connect their store with shipping companies. **Never write "we ship with Bosta" or name Bosta alone in general copy (owner, 2026-12-04):** say "connect your store with many shipping companies" / «اربط متجرك بشركات شحن كثيرة». Name Bosta only on its own app, integration and docs pages, or in a list of what is available now (Bosta directly, Wassalha by sheet). Wassalha is an upload-sheet export, never "sent directly" | `docs/marketing-site-rules.md` (Facts); `apps/marketing/messages/marketing/home.*.json` (`what.points.shipping`) |
| **Storefront payments go to the seller.** Cash on delivery; InstaPay and wallets (Vodafone Cash, e& Cash, WE Pay, Orange Cash) pay the seller's own details; cards through the seller's own Paymob, Kashier or EasyKash account (EasyKash also takes cash at Fawry and Aman, and instalments). Tallaby takes no cut of these sales | `ROADMAP.md` §6 F-21p (2026-10-31), F-39, F-98; `packages/lib/src/payments/store-methods.ts` (`paymentCollector`); `packages/lib/src/integrations/registry.ts`; `packages/apps/src/manifests/easykash.ts` |
| **Tallaby Pay is live** (since 2026-11-20): online payments with no gateway account, for stores selling in EGP. Here Tallaby does collect the money and takes a fee, and the seller withdraws the rest after delivery. Read the fee from the settings, never type it | `docs/marketing-site-rules.md` (Facts); `packages/lib/src/tallaby-pay/settings.server.ts`; `packages/apps/src/manifests/tallaby-pay.ts` |
| **Sell worldwide in the store's own currency.** A store chooses its currency, shipping countries and regions, and foreign checkout (F-61b/d/e, live 2026-11-06). Automatic shopper-currency detection (F-61c) is not built, so don't promise it | `ROADMAP.md` F-61 (Status) |
| Live integrations: Bosta, Paymob, Kashier, EasyKash, Meta Pixel and Conversions API, TikTok and Snapchat pixels (since 2026-11-22), GA4, GTM, Google Sheets, Shopify import, product feeds | `packages/lib/src/integrations/registry.ts` (`availability: "available"`); `ROADMAP.md` F-98, F-103 |
| **Automatic WhatsApp messages cover placed orders only:** the confirmation with Confirm and Cancel buttons (free, on by default) and the optional status messages. No WhatsApp campaigns, and none for unfinished orders. The WhatsApp button, and messages the seller sends by hand, are live | `docs/whatsapp.md` §1a; `ROADMAP.md` F-109 |
| Never present as live: SMS, Aramex, J&T, Mylerz, PayPal, or any app with `status: "coming_soon"`; paid ads | `packages/apps/src/manifests/*.ts`; `docs/marketing-site-rules.md` (Facts) |
| **Don't add new store-count mentions** ("3 stores"). Where copy already states the limit (pricing table, FAQ, compare, legal), it reads Free 1, Plus 5, Pro 10 | `plans/index.ts` (`maxStores`: free 1, basic 5, pro 10); owner, 2026-12-19 |

## Which features you may claim

Only features that are **live**: listed in `ROADMAP.md` §2.1 Live, or a feature whose Status says deployed/Live, or whose tasks are all `[x]` in the §6 checklist. §2.1 was written on 2026-10-28 and lags behind, and some §2.1 rows are out of date (it still lists the EGP 5 fee and the welcome gift), so check the feature's own Status and the code too. "Built, not deployed", "Planned", "Needs approval" and `[~]` are not live; if in doubt, leave it out.
