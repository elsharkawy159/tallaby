# Features by plan: build plan (F-204)

**Goal:** API keys and webhooks need Pro; Google Sheets and the product and channel reports need Plus or Pro. Everything else stays on Free.

**Spec:** [`docs/superpowers/specs/2026-12-30-plan-features-design.md`](../specs/2026-12-30-plan-features-design.md), approved by the owner 2026-12-31. Built in one session by one writer.

**Approach:** three flags in `PLANS`, one pure check (`planAllows`), one server read (`sellerPlanAllows`). The locks sit in the shared library functions, so the dashboard, the store API and the jobs can't disagree. No migration.

## Rules for every step

- The plan is the store **owner's**, right now (`effectivePlanId`, grace days count).
- A key, webhook or Sheets connection created before `PLAN_LOCKS_FROM` keeps working on any plan.
- `PLAN_LOCKS_FROM` must be on or after the day this is deployed. Too early would stop things sellers made before the deploy; too late only lets a lapsed seller keep a little more. **Check it at the deploy.**
- Revoking a key, turning off or deleting a webhook and disconnecting Sheets work on every plan.
- AI assistants (MCP) are never checked. `resolveAgentActor` only reports the fact; `rest/http.ts` refuses.
- No price, limit, wallet or fee changes. No push, no deploy.

## What the code showed that the design didn't say

- The Google Sheets daily job is not scheduled (owner, 2026-12-25): sellers export by hand. The lock covers the button and the job.

## Steps

1. **Flags and check.** `packages/lib/src/plans/index.ts` (`developerApi`, `googleSheets`, `advancedReports`, `cheapestPlanWith(feature)`), `billing/billing.lib.ts` (`PLAN_LOCKS_FROM`, `planAllows(seller, feature, { createdAt?, at? })`), `billing/plan-access.server.ts` (`sellerPlanAllows(q, sellerId, feature, createdAt?)`). Tests: each flag on each plan, grace days, lapsed plan, older item kept.
2. **API keys and webhooks.** `createApiKey`; `createWebhook`, turning on, `testWebhook`, `resendWebhookDelivery` answer `plan_required`; the worker skips events with `plan_required`; `rest/http.ts` answers 403 `plan_required` after the rate limit. Tests: unit and database, including MCP on Free.
3. **Google Sheets.** Saving a connection, creating a sheet, exporting and the job's list. Reconnecting an older connection still works. Tests: database.
4. **Reports.** `ReportPageContent` shows the card for `products` and `channels` before any report query runs.
5. **Screens.** One `PlanLockCard` with the plan badge; the owner gets "See plans", staff get "Ask the store owner".
6. **Words.** Pricing page, FAQ, plan tables, Mate, llms.txt, FACTS.md, docs (ar, en), docs bundle.
7. **Checks and review**, then ROADMAP.md and the commit.

## Review focus

- A plan that ends between two requests: the next request is refused.
- A lapsed seller at the key or webhook limit can still revoke and delete.
- A free seller working as staff in a paying owner's store gets the owner's plan, and the other way round.
- A kept key can't make new webhooks on Free.
- A refused Google connection never stores the Google token.
