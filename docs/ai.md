# AI in Tallaby: how it works and the cost rules

Every AI feature goes through `packages/ai` and follows the cost rules below. Read this before adding or changing an AI call.

**Points (live).** Every AI action costs points, shared by all the seller's stores and refilled every Saturday at 00:00 Cairo; nothing carries over. Each plan's allowance is `aiCreditsWeekly` in `packages/lib/src/plans`; a Free seller who hasn't topped up yet gets `AI_CREDITS_WEEKLY_NOT_ACTIVATED`, and none once the trial is over. Extra points are bought from the wallet. What each action costs is `AI_CREDIT_COSTS` in `packages/lib/src/billing/ai-credit-costs.lib.ts` (F-136: 1 point covers up to $0.003 of p90 model cost). Before pricing a new action, measure its p90 cost and add it to the table (`docs/plans/ai-credit-costs.md`).

**What it really costs (production, 45 days to 2026-12-27):** about $2.55 for all AI together. Autofill: 780 answers for 206 sellers, $1.77. Mate: 50 answers for 15 sellers, $0.037. No seller passed $0.09 in a day.

## 1. The building blocks (`packages/ai`)

| File | What it does |
|---|---|
| `models.ts` | The only place with model ids. `fast` = the AI chosen in Admin (§6): `gemini-3.1-flash-lite` by default, then cheap fallbacks, then `AI_MODEL_SMART` (`gemini-3.6-flash`, about 3× the price; 6× from 2027-01-01). |
| `choice.ts`, `choice.server.ts` | The AI chosen in Admin, read from `platform_switches` and kept 30 s. |
| `call-settings.ts` | The settings each provider takes (thinking, temperature, media, JSON mode). |
| `haiku-schema.ts` | Fits our answer schemas to Claude Haiku's limits. |
| `pricing.ts` | Prices per 1M tokens and `costMicroUsd` (integer micro-USD). |
| `generate.server.ts` | `generateStructured`: one zod-typed call, an `ai_usage_logs` row per attempt (success or failure), the model chain inside one time budget. |
| `result-cache.server.ts` | The short-lived result cache behind the `cacheMs` option. |
| `messages.server.ts` | `logAiMessage`: the text log for Admin › AI › Messages (`ai_messages`, 0225): request, answer, Like or Dislike. |
| `usage.server.ts` | `logAiUsage`, `checkDailyCap` (per Cairo day: answers, and failed calls that were billed). |

`generateStructured` options that control cost:

- `thinkingLevel`: `"minimal"` | `"low"` (default) | `"medium"` | `"high"`. Thinking tokens bill as output.
- `mediaResolution`: `"low"` | `"medium"` (default) | `"high"`. Tokens per image and per PDF page.
- `cacheMs`: keep the answer this long and return it free for the same seller, feature and input. `0` (default) = off.
- `maxOutputTokens`, `budgetMs`.

**The text log (ROADMAP.md F-187).** `generateStructured` saves each call's request and answer by itself: text only (files are counted), cut to 4,000 and 8,000 characters, kept 90 days, and a failed save never fails the call.

- `messageLog: { request, storeId }`: the seller's own words instead of the whole prompt, and the checked store.
- `messageLog: false`: the caller logs the whole turn itself. The editor chats do (`withTurnLog` in `apps/dashboard/lib/ai-messages`), and Mate has its own table.
- The returned `messageId` goes to the browser for "Did this help?": call `claimAiFeedback(messageId)` once when the reply arrives, and render `<AiFeedback>` only when it says yes (about one reply in three, at most once a day per browser).

When the first (cheapest) model is overloaded (`busy`), it is retried once after 2 s before the chain moves to the next model.

## 2. Cost rules for every AI feature

Measured on the autofill (production `ai_usage_logs` and live calls, 2026-10-29): output costs 6× input ($1.50 vs $0.25 per 1M tokens), so **what the model writes** is the first thing to cut, then what it reads.

1. **The code does what it can.** Never ask the model for something code can compute or match: category ids (match in code from a short hint plus the titles, `suggestCategories`), SEO title and description (cut from the title and short description, `seoTitle` / `seoDescription`), prices, totals, slugs, formatting. One less output field is a saving on every call.
2. **No catalogs in the prompt.** Never send a full list (categories, brands, products, templates) for the model to choose from. The autofill's 541-category list was ~24k input tokens, about 90% of each call. Ask for a short free-text hint and match it in code. A short list the seller owns (their store categories) is fine.
3. **Cap every input.** Text has a character limit shown in the UI with a counter (autofill: 1,500). Images are few and shrunk in the browser first (autofill: 4, 1536 px). PDFs are billed per page, so cap the pages (autofill: 5, `countPdfPages`). Context the model needs (such as the current listing in edit mode) is trimmed too (autofill: 6,000 characters).
4. **Write long text only when it is needed.** The long description is written for a new product and, on edit, only when the seller asks for it. Any optional, long output should be off unless the request needs it.
5. **Thinking `minimal` for copy work.** Writing and translating listings needs no reasoning. Live 2026-10-29: `low` spent ~1,500 reasoning tokens a call for the same listing `minimal` wrote with none ($0.0037 → $0.0015). Use `low` or higher only for real reasoning, and measure it.
6. **Media resolution as low as the task allows.** `low` when the model only has to recognise the product; `medium` when it must read small text (review screenshots, spec sheets), which is why the autofill uses `medium`.
7. **Never pay twice.** Set `cacheMs` (autofill: 10 minutes) so a double click or a retry with the same input costs nothing and does not count toward the daily cap.
8. **Fixed rules first, per-call data after.** The system rules are a constant string (`AUTOFILL_SYSTEM_RULES`), and the date, lists and seller input follow in the request text, so Gemini's implicit cache can reuse the prefix. Keep the rules short; every line is billed on every call.
9. **Short output schemas.** Only the fields the feature uses, with tight `.describe()` limits ("8 to 10 keywords", "at most 120 characters"). Clamp again in code after the call (`clean…Output`).
10. **Cheapest model first.** New features use the `fast` tier. Move a feature to `smart` only with a measured quality reason, written in `PLAN.md`.
11. **Every call is logged and capped.** Use `generateStructured` (never call the SDK directly), give the feature its own `feature` name, check `checkDailyCap` in the route before the call, and fail closed when the cap check fails.
12. **Measure before and after.** A new feature or prompt change gets a live run on the staging key with tokens in/out and cost per call, recorded in `PLAN.md` §23.

**Not a saving we take:** product copy is always written in both Arabic and English in the same call (owner, 2026-10-29). Cut cost elsewhere.

## 3. Checklist for a new AI feature

- [ ] Goes through `generateStructured` with its own `feature` name, the `fast` tier and a daily cap.
- [ ] No list the code can match itself in the prompt; the code computes everything it can.
- [ ] Input limits on text, images, PDF pages and context, enforced on the server and shown in the UI.
- [ ] `thinkingLevel: "minimal"` unless reasoning is needed; `mediaResolution` chosen on purpose.
- [ ] `cacheMs` set when the same input can be sent twice.
- [ ] Fixed rules in `system`, per-call data in the content.
- [ ] Output schema has only used fields, with limits, cleaned again in code.
- [ ] `messageLog` gives the seller's own words and the store; the feature has a label in Admin's `AI_FEATURE_LABELS`.
- [ ] Live run with tokens and cost per call logged in `PLAN.md` §23.

## 4. Product autofill numbers (2026-10-29)

| | Before | After |
|---|---|---|
| Input tokens per text-only call | ~25k (category list) | ~1.1k |
| Output | ~2k + ~1.5k thinking | ~1.3k, no thinking |
| Cost per call | ~$0.0073 | ~$0.0015–0.0022 |

What changed: no category list (`categoryHint` matched in code), SEO title and description made in code, 8–10 keywords instead of 10–15, thinking `minimal`, text 4,000 → 1,500 characters with a counter, images 6 → 4, PDFs up to 5 pages, edit-mode listing 12,000 → 6,000 characters, long description on edit only when asked, a 10-minute result cache, one retry of the cheap model when busy.

## 5. Add many products from a file (`PLAN.md` AI-3, numbers 2026-11-04)

Live on staging with `gemini-3.1-flash-lite`, thinking `minimal`, on a messy Arabic sheet (19 rows, 16 written by AI; headers such as "البتاع", "بكام", "فاضل كام"):

| Call (`feature`) | When | Tokens in / out | Cost |
|---|---|---|---|
| Column mapping (`product_bulk_map`) | Once per file, and not at all for our template or headers the code knows | 443 / 125 | $0.0003 a file |
| Copy (`product_bulk_copy`) | Per batch of 10 rows that need copy | ~65 / ~215 a product | **~$0.00031–0.00034 a product** |
| PDF reading (`product_bulk_pdf`) | Per batch of 5 pages, `mediaResolution: "medium"` (it reads small prices) | 1,224 / 710 for 2 pages, 8 products | ~$0.0007 a page |

A file of 500 products that all need copy costs about $0.17 to write. That is a fifth of one autofill call per product ($0.0015–0.0022), because the copy is short (two lines, up to 3 feature lines, 5 keywords a language, no long article) and all the rules are shared by the 10 products in a call.

What keeps it cheap: the code reads the file and every price, stock count and SKU, the model sees only the words it needs and has no field to write a number to, each cell is capped (name 150 characters, description 400, hint 60), the mapping reads headers plus 3 samples of 60 characters and never the sheet, a PDF is split in the browser so a page is billed once, rows with good copy in both languages skip AI, and the category is matched in code from a short hint. A retry within 10 minutes is free (`cacheMs`).

**Checks on what the model can't be trusted with:** the code rates the category match, and only a strong one can go live (`matchCategory`; on a 24-row test 3 went live, all right, and 11 of 14 correct products became drafts). A name that doesn't look like a product never reaches the model (`looksLikeProductName`), a name the seller gave is never replaced, and a translation that looks taken from another row is held back (`findBorrowedTitles`). None of this adds a model call.

**Credits (F-136):** 1 credit per 5 products AI writes copy for (`BULK_PRODUCTS_PER_CREDIT`), given back only when a whole group fails; PDF reading 1 credit per 2 pages (4 pages a call); rows needing no AI and the mapping cost none. **Daily caps** per Cairo day, in model calls, ×10 on Pro: 100 copy calls (`AI_PRODUCT_BULK_DAILY_LIMIT`, about 1,000 products), 20 mappings (`AI_PRODUCT_BULK_MAP_DAILY_LIMIT`), 40 PDF batches (`AI_PRODUCT_BULK_PDF_DAILY_LIMIT`).

## 6. Gemini or Claude (ROADMAP.md F-162, 2026-12-26)

Admin › AI usage › "AI in use" picks the AI behind every feature: **Gemini** (default), **Claude Haiku** (`claude-haiku-5-5`) or **Claude Sonnet** (`claude-sonnet-5-6`). It applies within 30 s, with no deploy, and is logged in the audit log.

- **Stored** as two `platform_switches` rows, `ai_claude` and `ai_claude_sonnet`. No row means Gemini.
- **Keys:** `ANTHROPIC_API_KEY` on the dashboard (and on Admin for its own Fill with AI). Without it every choice is Gemini. The Gemini key stays required.
- **Each backs up the other.** A Claude failure (no credit included) goes on to the whole Gemini chain. Gemini ends with Claude Haiku, unless `AI_MODEL_FALLBACKS` is set. The Admin panel says when the backup is the one answering.
- **Tool loops** (`runAgentTurn`, `runStoreAgent`) use Haiku for both Claude choices: their dollar stop per turn is set for a cheap model.
- **Try it locally** with `AI_CHOICE=claude_haiku` in the dashboard's `.env`. A local Admin writes to the live database, so its switch changes every seller. `AI_CHOICE` is ignored in production.

**What Claude needs, all handled in `packages/ai`:** no `temperature`; Sonnet can't turn thinking off (effort `low` instead, with 1,500 more output tokens); Haiku's strict JSON mode takes at most 16 nullable fields and a limited total size. `haiku-schema.ts` makes the nullable fields past 16 optional, and a schema that is still too big (the product autofill) goes as a tool call with a repair step. Claude bills the answer schema as input, so its input counts are higher than Gemini's.

**Measured live, 2026-12-26** (average of 6 calls; every one of the 18 real prompts answered by the chosen model):

| | Gemini | Claude Haiku | Claude Sonnet |
|---|---|---|---|
| Product autofill | $0.0021, 4.2 s | $0.0015, 7.4 s | $0.029, 9.0 s |
| Website edit (add an FAQ) | $0.0015, 1.8 s | $0.0013, 2.4 s | $0.037, 7.8 s |

Haiku fits today's points. **Sonnet doesn't:** a point covers $0.003, so an autofill needs 10 points and a website edit 13. Before leaving Sonnet on after the free credit ends, re-price the features. Photos and PDFs weren't measured on Claude; it bills a photo by its size and ignores `mediaResolution`.

After changing a schema, a model or the AI SDK, run the live check (a few cents a model, about $0.50 with Sonnet): `AI_PROVIDERS_LIVE=1 pnpm --filter dashboard exec vitest run ai-providers.live`.

## 7. AI store setup numbers (ROADMAP.md F-158f, 2026-12-27)

Measured live on five whole stores (`builder-build.live.test.ts`, texts in [`docs/plans/ai-store-setup-live-test-results.md`](plans/ai-store-setup-live-test-results.md)). **One store costs $0.004 to $0.012**, all on `gemini-3.1-flash-lite`.

| Call | Tokens in / out | Cost |
|---|---|---|
| Reading the form (`store_builder_intake`) | 623 / 213 | $0.0005 |
| One chat message (`store_builder_chat`) | 1,080 / 130 | $0.0005 |
| Website text (`store_builder_site_copy`) | 1,964 / 1,639 | $0.0030 |
| 10 products from a file or links (`product_bulk_copy`) | 608 / 1,600 | $0.0026 |
| One product from a photo (`store_builder_product`) | 1,608 / 1,131 | $0.0020 |
| Return policy, last check | about 200 / 25 | $0.0001 each |

- **An output limit must grow with the input.** An answer cut off at `maxOutputTokens` is billed and lost: the website text failed that way at a fixed 3,000. It writes about 47 tokens a slot, so `copyMaxTokens` allows 90. In the usage log a cut-off answer is `NoObjectGeneratedError_length`, with its real cost.
- **The cheap model skips optional actions.** It said "noted" and didn't save the fact. Ask for such a decision as a required yes/no field, and check the important refusals (doubtful claims, discounts, delivery area) in code.
- After changing the builder's prompts, run it again (about 5 cents, needs a local test database): `BUILDER_BUILD=live pnpm --filter dashboard exec vitest run builder-build.live`.

## Site agent (ROADMAP.md F-142, 2026-12-13)

Every AI edit of the website runs on one engine, `@workspace/agent/site` (spec `docs/superpowers/specs/2026-12-13-ai-site-agent-design.md`):

- `createAiMeter({ sellerId, storeId, feature, dailyLimitEnv })` handles:
  - billing and plan
  - the daily cap: 60 model calls by default, ×10 on Pro, fails closed
  - the point claim from `AI_CREDIT_COSTS`, with an idempotent refund
  - `model()`: the `generateStructured` wrapper (tier `fast`, thinking `minimal`, 10-minute cache) that counts calls and cache hits

  `settle({ changed })` refunds a turn that changed nothing or came wholly from the cache.
- `runSiteEdit(meter, remaining, input)` runs the section engine (`runEditorAgentTurn`) on the meter. `allowedOps` limits what the turn may change.

| Surface | Feature | Points | Daily limit env |
|---|---|---:|---|
| Drag & Drop sidebar | `editor_agent` | 1 per changing turn or photos to pick (a tap is free) | `AI_EDITOR_AGENT_DAILY_LIMIT` |
| Edit with AI (site turn) | `edit_with_ai` | 1 per changing turn or photos to pick (a tap is free); advice and help free | `AI_EDIT_WITH_AI_DAILY_LIMIT` |
| Edit with AI (store turn) | `agent_<skill>` | its price per message (products 3, others 1) | (same) |
| Code Editor | `code_editor_ai` | 1 (explain keeps it; a no-op is refunded) | `AI_CODE_EDITOR_DAILY_LIMIT` |

A new AI site feature uses the meter and the runner. It never calls `generateStructured`, claims points or checks the cap by hand.

### What a turn reads (F-153, 2026-12-25)

- **Page-wide turns read Liquid sections by their settings.** `serializePageSections` shows a tree section by its elements and a Liquid section by its settings and blocks, never its file, in the same 32 KB budget. Only the settings ops run on those sections, and their values never start a look retry. At most 8 previews are drawn per turn (6 s limit); the canvas draws the rest.
- **Photos are looked at.** A site turn sends up to 3 of its own photos (this store's media, small JPEGs) with `mediaResolution: "low"`, about 280 tokens each (~$0.0001). They are part of the result-cache key. One that can't be read in 5 s is left out. The price is unchanged; the live cost is not measured yet.
- **Follow-ups cost no router call.** "Make it bigger" (`isFollowUpByCode`: every word is a pronoun or a look) edits the selected section, else where the last change went (`lastTarget`). Anything else goes to the router with at most 4 recent lines of 200 characters.
- **Another page by name.** `pageByCode` runs the turn on the page the request names, with no model call.
- **Staff** (`website.manage`) use the owner's points and caps. Products need `products.add`, `products.edit` and `products.delete`; settings and shipping need `store.settings`; without it code answers before any call or charge, and a card can't be confirmed either.

### Streaming and the shared chat (F-142 batch B)

- **Server.** `streamStructured` is `generateStructured` with partial objects: same logs, cache and price. Both take `abortSignal`. The site meter uses `streamStructured`, so a turn's reply can stream at no extra cost.
- **Surfaces.** The editor's AI surfaces are declared once in `SITE_SURFACES` (`@workspace/agent/site`): feature, daily-limit env, allowed ops. A new surface adds an entry there and a core function `(storeId, input, emit, abortSignal) => result`. The contract test checks the feature is priced.
- **Transport.** `POST /api/stores/[storeId]/ai/[surface]` streams `step`, `reply_delta`, then one `result` or `error`. It is same-origin only, with a 64 KB cap and a plain 404 when the surface is off. The server actions still work without streaming.
- **Client.** `<AiChat>` (`@workspace/store-editor/ai-chat`) is the one chat UI. A host gives it a transport (`streamAiTurn`), `onResult` (apply and return the text, undo marker and points), and render slots.

### Liquid quality (F-142 batch C)

- **Small edits are patches.** The prompt tells the model to prefer `patch_code_section` (find/replace) for small code edits, `update_code_section` with no file for value changes, and a whole file only for big rewrites. That keeps output tokens low.
- **New sections start from the kit when one fits.** Code matches the message to at most 3 kit sections (`pickKitCandidates`). There is no catalog in the prompt.
- **The rendered result is checked** (`lookChecks`). Problems use the one retry the action already allows, so the price doesn't change. A fixed colour (`look_hardcoded_color`) is dropped by the engine: it never starts a retry, is never listed in one and never decides which answer is kept, since the seller may have asked for that colour.

### Theme, brand and pages skills (F-142 batch D)

| Skill | What it changes | Live when | Price per message |
|---|---|---|---|
| `design` | the whole design system (palette, type, layout, motion) | after Publish | `agent_design` = 1 |
| `brand` | logo, favicon, banners from photos uploaded in the chat (edits by code with `sharp`, never generated) | at once | `agent_brand` = 1 |
| `pages` | pages, page SEO, header menu | after Publish | `agent_pages` = 1 |

Every change is a confirm card; confirming is free (the message paid).

### Prices, caps and the stronger AI (F-142 batch E)

- **Price rule** (`@workspace/lib/billing/credit-costs`): `pointsForCost(p90MicroUsd)` = max(1, ceil(p90 ÷ 3000)). A new AI function takes the points its measured p90 per action needs; a bought point is $0.01, so the markup is at least 3.3×.
- **Daily dollar cap per seller:** `checkDailySpend`, enforced by the site meter. The caps are `AI_DAILY_SPEND_CAP_MICRO_USD` / `AI_DAILY_SPEND_CAP_PRO_MICRO_USD`, defaulting to $1 and $5. The spend it counts covers every AI feature, but only the metered site surfaces (Edit with AI, the editor agent, the Code Editor) refuse a turn at the cap; product autofill, the store builder and the other features don't check it yet. A stream the seller stops logs an estimated cost; a timeout or another error after the request went out logs no cost, so the cap can under-count those.
- **Stronger AI** (`site_edit_smart`, 12 points): only when `AI_MODEL_SMART` is set to a priced model, and only when the seller presses the button that shows the price. The smart turn makes exactly one model call (no engine retry, output capped at 6,000 tokens), so the 12 points cover its worst case.
- **Admin › AI usage › Points and margin:** shows cost against points per feature. Re-price a feature when its "needed" column is above its price. Cost percentiles are per model call (one action can make several calls). Revenue counts bought points only ($0.01 each, net of refunds); monthly allowance points show in their own column and earn nothing, so the margin shown is the paid margin.
- **Eval before turning AI on:** `EDITOR_AGENT_LIVE=1 pnpm --filter dashboard exec vitest run site-agent.eval.live`. Log the numbers in PLAN.md §23.

