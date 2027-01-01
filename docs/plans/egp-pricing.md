# Pricing and wallet back to EGP (plan, 2026-12-22)

> **Changed by the owner on 2026-12-29:** Pro is EGP 1,199 a month (EGP 11,990 a year), the smallest top-up is EGP 300 (150 Free orders), and the affiliate reward is 20 % of every top-up for one year (ROADMAP.md F-37i). The numbers below are the 2026-12-22 ones.

> **Renamed by the owner on 2026-12-30:** the Basic plan is called **Plus** everywhere people see it. Its id stays `basic` in the code and the database.

Status: **P5 done on production 2026-12-23** (0217 applied, `billing_switch_to_egp(53.9007)` run: 109 wallets, USD 204.46 to EGP 11,020.53; backup in `backups.pre_0217_*`; the code had been deployed first, so the dashboard and Admin errored until 0217 landed). Built 2026-12-22 (P1 to P4). Commits: 02d200ee7 (A1), 014361281 (P3, migration 0217), 25aa8cf2a (A2), a5a3aa568 (C2), c7f70b04a (C3), 383bc61c1 (C1), then the cleanup commit. **P5 (production) is the owner's call:** rolled-back dry run, backup, apply 0217, run `billing_switch_to_egp(rate)` and deploy in one window, verify; the terms clause (`TODO(owner)` in `terms/page.tsx`) needs approval first; the changelog entry is written the day it goes live. Owner decision 2026-12-22 (ROADMAP.md §5 intake). A production run needs the owner's approval (CLAUDE.md rules 4, 6, 7).

## 1. Decided by the owner

| Item | Value |
|---|---|
| Free | EGP 2 per order; the seller must top up at least EGP 200 within 3 days (7 days since 2027-01-01, `docs/seller-top-up-rules.md`) |
| Basic (today's `growth`, shown as "Plus") | EGP 499 / month, EGP 4,990 / year (10 months, 2 free; shown as about EGP 416 / month), no order fee |
| Pro | EGP 1,499 / month, EGP 14,990 / year, no order fee |
| Wallet and top-ups | EGP. Minimum top-up EGP 200 (covers 100 Free orders) |
| Existing USD wallets | Converted to EGP at the current rate (one explicit ledger entry per wallet) |
| Other countries | Later, with an international gateway. Paymob takes EGP only |

Plan id: rename `growth` to `basic` everywhere. Safe because migration `0216` is applied nowhere, so no seller row holds `growth`; rewrite `0216` instead of adding a second migration.

## 2. What the code does today (inventory of 2026-12-22)

- `usd_live` is overloaded. It means "billing is on" (order lock and grace, AI credits, email limits, paid apps, plan renewals, top-up reminder) **and** "wallets are USD". Setting it to false switches the first group off. **Add a separate `billing_live` switch (and a wallet-currency setting) before deleting any branch.**
- Four write paths hard-code `currency: "USD"` and would throw `StoreWalletCurrencyError` on an EGP wallet: `plan-billing.server.ts`, `app-billing.server.ts` (also requires a USD wallet on renewal), `ai-credits.server.ts`, `email-campaigns.server.ts`.
- The EGP fee branch in `platform-fee.lib.ts` ignores paid plans, so Basic and Pro would be charged. It also uses the old EGP 5 minimum (`STANDARD_FEE_MIN_PIASTRES = 500`, plan `flat_5`).
- A wallet's unit is `seller_wallet.currency`; every ledger row has its own `currency`. History stays in USD rows; conversion adds a zero-out USD row and an opening EGP row (pattern of `billing_switch_to_usd`, 0136).
- App prices are `price_usd_cents` (manifest, installs, a CHECK). WhatsApp prices are USD cents (0 today).
- Many "positive USD entry means activated" tests would misjudge an EGP wallet: `order-lock.server.ts`, `top-up-reminder.server.ts`, `seller-trial.query.ts`, `seller-broadcast.server.ts`, `seller-insights.server.ts`, `souq-sql.server.ts`, Admin analytics.
- Trigger `notify_seller_first_order_top_up` (0159) needs `usd_live`, tests `currency = 'USD'`, and treats only `pro` as paid.
- `welcome-gift.server.ts` divides any non-USD ledger amount by `conversion_rate`; the referral $5 threshold does the same for EGP credits.
- The EGP top-up path has no VAT logic (`quoteTopUp` only handles USD).
- A seller created on or after 2026-12-04 already has a 3-day grace (`ORDER_GRACE_DAYS_NEW`); older sellers have 7 or 14. "Activated" is "any succeeded top-up", so nothing enforces the EGP 200 minimum beyond the input.

## 3. Decisions still needed from the owner

1. EGP prices for things that exist only in USD today (proposals at about 53.9, round numbers):

   | Item | Today | Proposal |
   |---|---|---|
   | AI credit pack (100 credits) | $1 | EGP 50 |
   | Email pack (1,000 emails) | $1.50 | EGP 80 |
   | Remove branding app | $1 / month | EGP 50 / month |
   | Order-status messages, customer-notifications app | $0.01 per order | EGP 0.50 |
   | Order-status messages, WhatsApp app | $0.05 per order | EGP 3 |
   | Affiliate qualifying top-up | $5 | EGP 200 |
   | Top-up presets | 5 / 10 / 20 / 50 USD | 200 / 500 / 1,000 / 2,000 / 5,000 |
   | Top-up maximum | $1,000 | EGP 20,000 (already the EGP limit) |

2. ~~VAT (14%) on top-ups~~ **Decided 2026-12-22 (owner): no VAT.** The EGP top-up path stays without tax; `billing_settings.tax_enabled` / `tax_rate_bps` and the USD-only `quoteTopUp` tax branch go away with the USD code.
3. Older sellers (7 or 14 days of grace): move everyone to 3 days, or only new ones?
4. Welcome gift (EGP 100, off since the USD switch) and the 7-day fee trial: stay off?
5. tallaby.com pricing page: show EGP only (my recommendation, since we only charge EGP), or keep the hand-set USD / SAR / EUR / AED display?
6. Legal: a new dated clause in the terms replaces "held in US dollars" and the USD switch clause. The owner or a lawyer approves the text.

## 4. Phases

**P1. Prices and pure libs (no DB, no behaviour change until switched).** EGP price table (`plan-prices.lib.ts`), `basic` rename in `plans`, fee constants (EGP 2), top-up min 200, presets; tests first.

**P2. Decouple the flag.** Add `billing_live` and a wallet-currency setting; repoint every gate in section 5 of the inventory; make the four write paths use the wallet's currency; fix the paid-plan fee bug and `flat_5` naming; EGP activation tests.

**P3. Migration `0217` (written, dry run only).** Rewrite `0216` for `basic`; `billing_wallet_currency()` returns EGP; app price columns in piastres (new column, CHECK, backfill from USD cents at the conversion rate); convert open top-ups with USD credit columns; convert undelivered `feeUsdCents` snapshots; the one-way wallet conversion function with a dry-run mode that reports totals per seller. Backup of `seller_wallet`, `wallet_transactions`, `seller_wallet_top_ups` first.

**P4. UI, copy, docs.** Dashboard wallet, plan, top-up, apps, help, Mate prompt; marketing pricing, plan cards, llms.txt, JSON-LD, terms; Admin billing; emails; docs pages (`payments/plans`, `wallet`, `ai-credits`, affiliate) in Arabic and English, plus `pnpm --filter @workspace/lib docs:bundle`; changelog entry; messages `ar` and `en`.

**P5. Production (owner approval).** Rolled-back dry run, then one maintenance window: apply `0217`, run the wallet conversion, deploy. Code and conversion must go live together, because an EGP-only build cannot post to a USD wallet.

## 5. Order of work

P1, P2 and P3 can be built and reviewed with no production change. P4 follows. P5 happens only when the owner says so.

## 6. Decisions recorded 2026-12-22 (owner: "all good")

- Prices of the USD-only items as proposed in §3 item 1, **except** the WhatsApp order-status pack: EGP 4 per order (my recommendation; one constant). Presets 200, 500, 1000, 2000, 5000. Top-up max EGP 20,000.
- No VAT. The 3-day top-up window applies to every seller. Welcome gift and fee trial stay off. tallaby.com shows EGP only.
- Terms: the new wallet clause is drafted in P4 and approved by the owner before it ships.

## 7. Design (so the work can be split)

- **Code is EGP-only.** No runtime currency switch. `billing_wallet_currency()` returns `'EGP'`. `usd_live` stays as a legacy column nobody reads after P2; a new `billing_settings.billing_live` (backfilled from `usd_live`) is what every "billing is on" gate reads.
- **Constants in piastres** (`FREE_ORDER_FEE_PIASTRES = 200`, `TOP_UP_MIN_PIASTRES = 20000`, `BASIC_MONTHLY_PIASTRES = 49900`, `PRO_MONTHLY_PIASTRES = 149900`, yearly = 10 x monthly, packs and app prices in piastres).
- **Legacy USD snapshots** (`feeUsdCents` on undelivered order lines, `price_usd_cents` on app installs, USD credit columns on open top-ups) are converted at the conversion rate stored by the migration; `usdCentsToPiastres` survives only for that.
- **Migration `0217`** adds `billing_live`, `egp_conversion_*` columns, `store_app_installs.price_piastres`, a read-only preview function, and a one-way `billing_switch_to_egp(rate)`. Dry run only until the owner approves (rule 4).
- **Split of work:** A1 (pure libs, `basic` rename, EGP constants; USD code left in place so everything compiles) and P3 (migration) in parallel; then A2 (write paths and gates); then C (UI, marketing, Admin, emails, docs, terms). Each is reviewed and committed on its own.
