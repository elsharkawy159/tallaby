# AI credits by real cost (ROADMAP.md F-136)

Owner request, 2026-12-08: "analyze the actual cost of each feature that uses AI and remap the AI points for each feature, as each costs differently (one 2 points, another 1, another 3)."

Status: **built 2026-12-08, not deployed.** The owner chose every recommended option in §5 ("implement the discussed AI cost"). PDF reading uses 4 pages a call (2 credits) so each call matches the 1-per-2-pages price.

## 1. Today

- Every AI action takes **1 credit** (`claimAiCredit`, `packages/lib/src/billing/ai-credits.server.ts`). A failed or cached call is refunded.
- Allowances: Free 100 a month, Pro 2,000 a period, not activated 5 a month (10 in an uncommitted change by another session), 0 once the trial days end.
- A bought credit sells for **$0.01** (`CREDIT_PACK_CREDITS = 100` for `CREDIT_PACK_USD_CENTS = 100`).

## 2. What each feature really costs

Source: production `ai_usage_logs`, status `ok`, last 90 days (2026-10-27 … 2026-12-07), queried 2026-12-08. Costs are model cost in USD per seller action. All runs use `gemini-3.1-flash-lite` except one fallback call.

| Feature (`feature`) | What the seller does | Model calls | Avg | p90 | Max | Credits today |
|---|---|---:|---:|---:|---:|---:|
| `product_autofill` | Fill the product form with AI | 899 | $0.0024 | $0.0029 | $0.0128 (fallback model) | 1 |
| `edit_with_ai` | One "Edit with AI" message in the website editor | 120 | $0.0012 | $0.0026 | $0.0060 | 1 |
| `editor_agent` | One editor agent request | 27 | $0.0016 | $0.0021 | $0.0021 | 1 |
| `seo_write` | Write SEO text | 56 | $0.0003 | $0.0004 | $0.0004 | 1 |
| `shipping_zones` | Describe delivery areas | 29 | $0.0002 | $0.0004 | $0.0010 | 1 |
| `product_bulk_copy` | AI text for a batch of file rows (~8 products a call: 30 calls, 251 credits) | 30 | $0.0037 a call = **~$0.0004 a product** | $0.0053 a call | $0.0058 | 1 **per product** |
| `product_bulk_pdf` | Read 5 PDF pages | 20 | $0.0035 | $0.0072 | $0.0102 | **0** |
| `product_bulk_map` | Read a file's headers (once a file, only if the code can't) | 4 | $0.0004 | $0.0005 | $0.0005 | 0 |
| `site_translate` | Translate the website | no data yet | ≤ ~$0.006 a batch (4,096-token output cap), several batches a run | | | 1 **per run** |
| `agent_products/_shipping/_design/_settings` | One model step of the in-app agent | 47 | $0.0004–$0.0018 | up to $0.0045 | $0.0046 | 0 per step; 1 per confirmed change (2 charged in 90 days) |
| `store_builder_site_copy` | Write the store's site text | 3 | $0.0043 | $0.0046 | $0.0046 | 1 (free build: 0) |
| `store_builder_product` | Write one product | 1 | $0.0021 | | | 1 |
| `store_builder_review` | Final check | 3 | $0.0001 | | | 1 |
| `store_builder_brief` / `_shipping` / `_policies` | Brief / shipping / policies | no data | study: brief ~$0.006, the three others ~$0.004 together | | | 1 each |
| `store_builder_chat` / `_intake` | Builder chat and first reading | 21 | $0.0002–$0.0004 | | | 0 (free, capped) |
| MCP tools (Claude, ChatGPT…) | External assistant acts on the store | — | **$0** (their model, not ours) | | | 0 |

What this shows:

1. **Bulk file copy is overpriced about 6×.** A product costs ~$0.0004 but takes 1 credit, the same as an autofill that costs $0.0024.
2. **PDF reading is free but is one of the most expensive calls** ($0.0035 a batch, p90 $0.0072).
3. **Site translation is underpriced.** It charges 1 credit for the whole run, but a large site makes many calls.
4. **The in-app agent spends on every step but charges only on confirmed changes.** In 90 days, 47 paid model steps produced 2 credits.
5. **Store builder site copy costs about 2× an autofill.** Review costs almost nothing.
6. SEO and shipping zones cost a tenth of an autofill. One credit is the smallest step, so they stay at 1.

## 3. The rule

**1 credit covers up to $0.003 of model cost at p90 for one action.** Divide the p90 cost by $0.003 and round up, minimum 1. Free steps stay free when they cost under ~$0.0005 and have a daily cap.

- The most-used feature (autofill, p90 $0.0029) stays at 1 credit, so most sellers see no change.
- Bought credits still earn at least 3× their worst-case cost ($0.01 against ≤ $0.003).
- Worst case per seller: Free 100 credits ≈ $0.30 a month; Pro 2,000 ≈ $6 a period against $29.

## 4. The new map (proposed)

| Feature | Today | Proposed | Why |
|---|---:|---:|---|
| Product autofill | 1 | **1** | p90 $0.0029 |
| Edit with AI (per message) | 1 | **1** | p90 $0.0026 |
| Editor agent (per request) | 1 | **1** | p90 $0.0021 |
| SEO text | 1 | **1** | Minimum |
| Delivery areas with AI | 1 | **1** | Minimum |
| Products from a file, AI text | 1 per product | **1 per 5 products** (rounded up per run) | 5 × $0.0004 = $0.0022 |
| PDF reading | 0 | **1 per 2 pages** (rounded up per file) | $0.0035–$0.0072 per 5 pages |
| File header reading | 0 | **0** | $0.0004, once a file |
| Translate website | 1 per run | **1 per batch** (model call), shown before it starts | ≤ $0.006 a batch; `beforeAi` already gets the batch count |
| In-app agent | 0 per message, 1 per change | **1 per message, changes free** | Pays for the model, not the click; confirming has no model call |
| Store builder: brief | 1 | **2** | Study ~$0.006 |
| Store builder: site copy | 1 | **2** | $0.0043–$0.0046 |
| Store builder: each product | 1 | **1** | $0.0021 |
| Store builder: shipping, policies | 1 each | **1 each** | Small |
| Store builder: review | 1 | **0** | $0.0001 |
| Store builder: chat, intake | 0 | **0** | Unchanged |
| First store build | free | **free** | Unchanged |
| MCP assistants | 0 | **0** | No model cost to us |
| Tallaby Mate (F-135, planned) | 1 per question | **1 per question** | Measure in F-135f |

**Effect on a seller:** a 50-product file costs 10 credits instead of 50. A 10-page PDF of 40 products costs 5 + 8 = 13 instead of 40. Product, SEO, shipping and editor actions don't change. Agent chats now cost 1 a message. A large site translation costs several credits instead of 1.

## 5. Owner decisions

- **D1** The unit: 1 credit = up to $0.003 of p90 cost (recommended), or a different number.
- **D2** Bulk file text at 1 credit per 5 products (recommended), or keep 1 per product.
- **D3** PDF reading starts to cost 1 credit per 2 pages (recommended), or stays free.
- **D4** In-app agent: 1 credit per message with changes free (recommended), or keep the charge per change.
- **D5** Site translation: 1 per batch, with the count shown first (recommended).

## 6. Tasks (after approval)

- **F-136a** `AI_CREDIT_COSTS` (feature → credits) and a helper for "per N items" in `packages/lib/src/billing`, safe for the client. `claimAiCredits(sellerId, feature, count)` takes the credits from monthly first, then bought, in one transaction, all or nothing, with one ledger row and one refund. `claimAiCredit` stays as `count = 1`. No migration (the ledger deltas are integers of any size).
- **F-136b** Wire each call site: autofill, SEO, shipping zones, Edit with AI, editor agent (unchanged amounts, read from the table); bulk copy (per 5), PDF (per 2 pages, before the read), site translation (`beforeAi(batches)`), agent (per message in `packages/agent`, writes at 0), builder steps.
- **F-136c** Show the price wherever AI runs ("2 points", "this file uses 13 points") in ar/en. Run the out-of-points dialog when the balance is lower than the price, not only at 0.
- **F-136d** Docs (rule 22): the AI points page on docs.tallaby.com with the map in ar/en. Update `docs/ai.md` (F-57 note and bulk credits line) and `PLAN.md` §13.1 if the owner treats this as a pricing change.
- **F-136e** Tests: unit tests for the table and rounding, an integration test for multi-credit claim and refund (monthly + bought split), and agent and builder tests. Run `pnpm lint`, `pnpm typecheck` and `pnpm test`.
- **F-136f** Measure site translation and the builder's brief, shipping and policies on staging. Re-run the §2 query 30 days after launch and adjust the table (code only).
