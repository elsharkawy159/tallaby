# Features by plan: Free, Plus and Pro (design)

Status: **approved by the owner**, 2026-12-31. Build plan: `docs/superpowers/plans/2026-12-31-plan-features.md`. ROADMAP.md F-204.

## 1. Why, and the rule

The new prices (Free EGP 2 per order with a first top-up of at least EGP 300, Plus EGP 499, Pro EGP 1,199 a month) are in the code but not deployed.

**The owner's rule (2026-12-31):** Tallaby is a startup, so what costs us nothing on servers and doesn't load them stays on Free. Later, the most used features can move to Plus and Pro.

So this step locks only what makes repeated requests, jobs or heavy queries.

**Not goals:** changing prices, limits, the order fee, wallet or renewal rules; new features; locking selling tools now.

**This fails if** something a current seller set up stops working, an AI assistant is refused on Free, or a lock can be passed by calling the server directly.

## 2. What each plan has

| Feature | Free | Plus | Pro | Flag | Why |
|---|---|---|---|---|---|
| API keys and webhooks | No | No | Yes | `developerApi` (new) | Outside systems can send many requests; every event is a job with retries |
| Google Sheets | No | Yes | Yes | `googleSheets` (new) | Each export sends up to 5,000 orders (the daily job is built but not scheduled) |
| Product and channel reports | No | Yes | Yes | `advancedReports` (new) | Heavier database queries |
| Tallaby Pay | No | Yes | Yes | `tallabyPay` (exists) | Decided 2026-12-24 |
| Affiliates | No | Yes | Yes | `affiliates` (exists) | Decided 2026-12-29 |
| No Tallaby badge | EGP 50 / month | EGP 50 / month | Included | app manifest (exists) | Unchanged |
| **Everything else** | Yes | Yes | Yes | none | Costs us almost nothing |

"Everything else" includes AI assistants (MCP), custom team permissions, the Code Editor, expenses and net profit, the reports overview and statistics, cross-sell, downsell, bundles, quantity offers, automatic discounts, coupons, the sales pop-up and the countdown bar.

The other real costs are already limited by plan and don't change: AI credits, campaign emails, stores, team members, languages.

The costs are judged from the code, not measured.

## 3. Approaches

1. **Flags in the plans module (picked).** Booleans in `PLANS` (`packages/lib/src/plans/index.ts`), like `tallabyPay` and `affiliates`. One source for the locks, the plan page and tallaby.com. Moving a feature later is one flag plus its lock.
2. **A plan matrix in the database, edited in Admin.** No deploy to change it, but too much for three locks, and the public pages could drift from it.
3. **Locking only the menu.** The server would still accept the calls (CLAUDE.md rule 5).

## 4. Rules

**Who may use it.** The plan that applies now (`effectivePlanId`, so grace days count) has the flag. Staff follow the store owner's plan, never their own.

**What a seller already set up keeps working.** A key, webhook or Sheets connection created before the launch date keeps working on any plan. A new one needs the plan. The launch date is one constant in code, compared with the `created_at` those rows already have, so there is **no migration**. The new reports are not deployed yet, so nobody loses them.

**When a paid plan ends** (after the grace days), for anything created after the launch date:

- **API keys:** requests answer `403 plan_required`. The keys stay and work again with the plan.
- **Webhooks:** no events are sent, and waiting ones are dropped, not saved up.
- **Google Sheets:** exporting stops, by the button and by the daily job if it is ever scheduled. The sheet stays the seller's.
- **Reports:** the two pages show the upgrade card.

**Always allowed on any plan:** seeing and revoking a key, turning off or deleting a webhook, disconnecting Sheets.

## 5. What the seller sees

Locked features stay visible, with a small Plus or Pro badge. Opening one shows a card in place of the page:

```
┌──────────────────────────────────────────────┐
│  API keys and webhooks                [Pro]  │
│  Connect your store to your own systems.     │
│  Included in Pro, EGP 1,199 a month.         │
│  [ See plans ]                               │
└──────────────────────────────────────────────┘
```

Staff see "Ask the store owner to upgrade" in place of the button. Keys, webhooks and a connection the seller already has stay listed under the card. Arabic first, short everyday words, both languages.

Settings › Developers holds both AI assistants and API keys: only the API part is locked.

## 6. Where the locks go

- **API requests:** the store API (`apps/backend/src/rest/http.ts`), after the key is resolved. **Not** in `resolveAgentActor`, which AI assistants use too; `apps/backend/src/mcp` is not touched.
- **New keys and webhooks:** `createStoreApiKey`, `createStoreWebhook`, and turning on, testing or resending in `developer-api.server.ts`; also webhooks made through the store API.
- **Sending events:** `claimWebhookEvents` and where events are queued (`packages/lib/src/webhooks`).
- **Google Sheets:** the connection's OAuth callback, `createGoogleSheet`, `exportOrdersToGoogleSheet` and `listStoresForDailySheetExport`.
- **Reports:** `ReportPage` for `products` and `channels`, before any query runs, and any export of them.

## 7. Words to change in the same release

- The pricing page, its comparison table and the "Do all plans have the same features?" answer, plan cards, `llms.txt`, the dashboard plan page ("Everything else is in every plan" stays true once the new rows are there), Mate's prompt, `FACTS.md`.
- Docs in Arabic and English: `payments/plans`, API and webhooks, Google Sheets, reports; then the docs bundle. A changelog entry when it goes live.
- `compare-plans.lib.ts` reads the flags, so the table can't disagree with the locks.
- **Never write "free forever"** about a feature, so it can move later.
- `removeTallabyBadge` in the plans module says `false` for Pro although the app is free with Pro; fix it or remove it.

## 8. Moving features later

Decide from real use: active cross-sell offers, downsells, bundles, discount rules and so on can be counted per store from tables that already exist, so no new tracking is needed now. Each move is its own small decision, with the same promise: what a seller already set up keeps working.

Watch these first, as the strongest reasons to upgrade: cross-sell, downsell, bundles, automatic discounts.

## 9. Order of work

1. Flags, one helper, the launch date, tests.
2. Locks on the server, then the badge and card.
3. Words, docs, changelog.

No migration. To undo: set the flags to `true` and deploy.

## 10. Tests that must exist

- Each flag on each plan, during the grace days, and for staff of a paying owner who are Free themselves.
- On Free: an AI assistant works; a new key is refused; a key from before the launch date works.
- No event or daily export for a seller without the plan, and both for an older connection.
- Revoking, deleting and disconnecting work on every plan.
- One seller's plan never opens a feature in another seller's store.
