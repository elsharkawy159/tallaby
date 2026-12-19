# Growth plan, localized pricing, weekly AI credits (design)

Date: 2026-12-19. Owner-approved in conversation the same day. Status: design approved, plan not written.
Touches the business model (PLAN.md §13, CLAUDE.md rule 4): the owner asked for it, so this doc is the approval record. Production migration still needs the owner's explicit go (rule 6).

## Intent and why

Pro costs $29 a month, too much for small sellers who have outgrown Free. Add a cheap middle plan, **Growth**, and show every visitor prices in their own currency (EGP, SAR, EUR, USD, ...) chosen by location. Reference for the pricing layout: vondera.app/en/pricing (a plan comparison table; the owner described it, the page was not opened by the assistant).

## Goals

- Three plans: Free, Growth, Pro.
- Prices on tallaby.com, the pricing page and the dashboard plan page show the visitor's currency from a hand-set table, picked by country, with a manual currency switcher.
- Yearly billing = 10 × monthly (two months free).
- Free is limited to 1 store.
- AI credits reset weekly, with the next reset date and time visible; pricing pages show the monthly figure (weekly × 4).
- The pricing page's "Compare plans" table gets a Growth column, and the plan cards become three.

## Non-goals and anti-goals

- No per-currency wallets, no charging in local currency. The wallet stays USD and spend-only (owner decision). Local prices are what the seller sees; the debit is the fixed USD price.
- No change to customer wallets, orders, product prices (they stay in each store's currency).
- Do not delete, archive or lock any existing store or staff seat on downgrade or on the new Free limit: it only blocks creating more.
- Failure if: a seller is debited a different amount from the USD price, a renewal charges twice, a seller silently loses stores, or credits are lost across the monthly-to-weekly switch.

## Constraints

- CLAUDE.md rules 3 (keep existing behaviour), 4 (business model, owner approved here), 6 (hand-written idempotent migration `0216`, mirrored in `schema.ts` and `relations.ts`, no `drizzle-kit generate`), 7 (money in integer cents, idempotent ledger writes, wallet changes only through `postStoreWalletEntry`), 13 (ar and en strings), 22 (docs pages updated in ar and en, `docs:bundle`), 24 (changelog entry via the `changelog-entry` skill).
- Marketing site rules: `docs/marketing-site-rules.md`; prices in copy are tokens, never typed numbers.

## Decisions (owner)

| | Free | Growth | Pro |
|---|---|---|---|
| Order fee | $0.03 | none | none |
| Stores | 1 | 5 | 10 |
| AI credits, real (weekly) | 30 | 150 | 500 |
| AI credits, shown (monthly = weekly x 4) | 120 | 600 | 2,000 |
| Campaign emails a month | 500 | 3,000 | 10,000 |
| Store languages | 2 | 3 | unlimited |
| Staff seats | 2 | 5 | 10 |
| Remove Tallaby badge, advanced settings | no | no | no (unchanged) |

Prices, monthly, hand-set per currency (yearly = 10 x monthly):

| Currency | Growth | Pro |
|---|---|---|
| EGP | 499 | 1,499 |
| USD | 10 | 29 |
| SAR | 35 | 109 |
| EUR | 9 | 27 |
| AED | 37 | 107 |

Other countries fall back to USD. Pro's local prices and the three Growth limits not given by the owner (stores 5, languages 3, staff 5, emails 3,000, Pro 500 a week) are the assistant's proposals that the owner approved by saying yes; Pro prices for SAR, EUR, AED are the assistant's conversions and should be re-read by the owner before launch.

Charging: the wallet is debited the USD price: Growth $10/month or $100/year, Pro $29/month or $290/year. The seller needs the balance first (spend-only wallet). Renewal and cancel at period end work as Pro does today (`plan-billing.server.ts`).

Weekly credits: the period key changes from the Cairo month to the Cairo week, **week starts Saturday** (assistant's call, owner approved). No roll-over. The credits dialog shows "resets in N days" and the exact date and time. The not-activated Free limit (`AI_CREDITS_MONTHLY_NOT_ACTIVATED`, 10 a month) becomes 3 a week. Growth and Pro credits reset weekly too, not on the renewal date.

Existing sellers: sellers with 2 or 3 stores keep them; only creating a new store is blocked above the limit (same rule as the staff seats).

## Approaches considered

1. **Display local, charge USD (chosen).** One price table drives display; billing code keeps USD cents. Smallest change to ledger logic.
2. Charge in local currency: needs per-currency wallets or FX at charge time; large ledger change; rejected by the owner.
3. Local price for Egypt only: inconsistent pricing page, two code paths; rejected by the owner.

## The parts

1. **Plans module** (`packages/lib/src/plans/index.ts`): add `growth`; limits per the table; `aiCreditsWeekly` replaces `aiCreditsMonthly` (keep a derived monthly figure for display); `resolvePlanId` and `getMaxStores` unchanged in shape.
2. **Billing** (`packages/lib/src/billing`): `GROWTH_MONTHLY_USD_CENTS` = 1000, yearly = 10 x monthly for both paid plans; `startPlan` takes plan and interval; `isProActive` generalises to a paid-plan check that returns the effective plan id (`free | growth | pro`); renewal job renews the stored interval; the order fee is skipped for Growth as for Pro (`order-lock`, `platform-fee`, `place-order` read the effective plan, not the literal `'pro'`).
3. **Migration `0216`**: allow `growth` in the plan check, add a billing interval column (`monthly | yearly`, default `monthly`), additive and idempotent, mirrored in `schema.ts`. Apply on production before the code deploys, with the owner's approval.
4. **AI credits** (`ai-credits.lib.ts`, `ai-credits.server.ts`, `ai-points-dialog.client.tsx`): weekly period key (Cairo, Saturday start), `nextResetAt`, ledger `reference` uses the week key; the switch from the month to the first week must not erase or double-grant credits (grant once per week via the existing claim).
5. **Localized prices**: one price table module in `@workspace/lib` (currency, Growth, Pro, symbol, formatting), used by the marketing site (`pricing.lib.ts`, `getMarketingPriceVars`) and the dashboard plan page. Currency from the country of the request (`client-ip.lib.ts` / the marketing geo helper), a cookie for the manual switcher, USD fallback. Pages that read it must not be statically cached across visitors (vary by country or render the price on the client from a server-provided table).
6. **Pricing page**: three plan cards, a monthly/yearly switch with a "2 months free" badge, currency switcher, the "Compare plans" table gets a Growth column (`compare-plans.tsx`, `compare-plans.lib.ts`, `pricing.compare.*` strings in both languages), the fee estimator and compare pages that mention plan prices keep working with tokens, the site's JSON-LD offers list the three plans.
7. **Dashboard plan page** (`settings/plan`): pick Growth or Pro and monthly or yearly, show the local price and the USD debit, upgrade, downgrade, cancel at period end. Plan gates elsewhere (stores, languages, staff, emails, AI) read the effective plan.
8. **Docs and release**: docs pages (ar, en) for plans, AI credits and store limits with new `updated` dates, `pnpm --filter @workspace/lib docs:bundle`, changelog entry (rule 24), ROADMAP.md feature and log entries, PLAN.md §13.1 note, `CLAUDE.md` migration note for `0216`.

## Left to the builder

File-level breakdown, test list (limits per plan, price table per currency, yearly = 10 x, weekly period boundaries and the month-to-week switch, renewal idempotency, Free store limit does not remove stores), exact copy in ar and en following the `content-writer` skill, and the check of every place that tests `plan === 'pro'`.

## Open items for the owner before launch

- Re-read the SAR, EUR and AED Pro prices and add any other currencies.
- Whether existing Pro sellers' credits change on the switch day (this design: Pro keeps 2,000 a month shown, 500 a week).

## Builder-check answers (assistant's calls, 2026-12-19; owner can overrule)

- **Growth elsewhere:** the owner said paid plans differ only by the table above. Every other `plan === 'pro'` check (Souq, app billing, Mate prompt, Admin views, agent meter, broadcast) is audited in the plan: a check about a limit or the order fee uses the table; a check about a feature gives Growth the same as Free, since Pro has no extra features today (`advancedSettings`, `removeTallabyBadge` are off for both).
- **Weekly credits migration:** on the switch day each seller is moved to the current Cairo week and granted that week's allowance once (capped to it, never added to unspent monthly credits); bought credits are untouched. A week runs from Saturday 00:00 Cairo. The not-activated Free limit becomes 3 a week.
- **Dashboard currency:** the seller's saved currency, defaulted once from the IP country on first visit, changeable on the plan page; the marketing switcher cookie is shared on `.tallaby.com` for the marketing site only. The USD debit is shown next to the local price so a VPN can't mislead.
- **Free 1-store limit:** enforced where stores are created (`canCreateStore`, under the seller row lock), so the dashboard, AI builder, MCP and imports all obey it. Count rules stay as today (every store not soft-deleted, archived included).
- **USD amounts in copy:** fees and pack prices keep using the existing price tokens, shown in the visitor's currency as "about" values.
- **Price table:** a code constant with a test that checks yearly = 10 x monthly and that every currency has both plans. A price change ships with a deploy.
- **SEO:** JSON-LD and meta use the USD default.

## Plan change charging (owner-approved 2026-12-19)

- **Upgrade** (Growth to Pro, monthly to yearly): immediate, charges the full new price from the wallet, new period starts now, no proration and no credit for the unused old period.
- **Downgrade** (Pro to Growth, yearly to monthly) or **cancel**: takes effect at the end of the paid period, no refund; the seller keeps the paid plan until then.
- **Renewal with too little balance:** the grace behaviour Pro has today, then Free. A yearly plan gets no extra grace.
