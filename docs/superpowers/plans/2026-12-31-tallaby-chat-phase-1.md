# Tallaby Chat, Phase 1: Implementation Plan (F-206a)

> **For agentic workers:** build with `ship-task`, one task at a time, one writer. Use superpowers:executing-plans to track the steps.

**Status:** approved by Omar and built 2026-12-31. The results are in `PLAN.md` §23. Different from this plan: up to 10 products go to the model, not 6; delivery is its own connector method; 30 fresh questions were added to the 100.

**Goal:** a shared AI turn runner (`@workspace/agent/core`), a Tallaby Chat answer engine on top of it, and a 100-question test that tells us what one reply costs and how often it is wrong.

**Architecture:** the core runs one turn: ready answer, facts, claim, one model call, check, refund. It knows nothing about stores or shoppers. `packages/chat-agent` gives it a prompt, facts and an answer check. It reads a store through a `StoreConnector`; Tallaby's reads `packages/db` and `packages/lib`.

**Tech stack:** TypeScript, zod 4, Drizzle, `@workspace/ai`, vitest. No new outside dependency.

**Spec:** [`docs/plans/tallaby-chat.md`](../../plans/tallaby-chat.md)

## Global constraints

- No change to Mate, the website editor, the storefront, checkout, wallets or `site/meter.server.ts`.
- No migration, push or deploy. No screen.
- `./core` never imports `store-sections`, `store-editor`, Next.js, `@workspace/db`, `@workspace/lib` or a product.
- Tier `fast`, thinking `minimal`, `messageLog: false`, no result cache in this phase.
- Every product read is limited to one store (rule 5).
- **Pass:** average at or below EGP 0.08 a reply; no invented price, stock or policy; every trick attempt refused.

## Folder tree

```text
packages/agent/src/core/
  index.ts                     the ./core export
  feature.types.ts             what a product gives the core
  quota.types.ts               claim, refund, balance
  turn.server.ts               runTurn: the pipeline
  fence.lib.ts                 marks text as data
  text.lib.ts                  caps, history trimming, phone masking
  eval.lib.ts                  average, p90, report rows
  layers.test.ts               fails on an import against the layer order
  example-feature.test.ts      a tiny feature with only its own definition

packages/chat-agent/src/
  index.ts                     the only public export
  definition.ts                createChatFeature(connector)
  dto/chat.dto.ts              input, model output, answer
  prompt/chat-prompt.lib.ts    fixed rules first, then facts
  facts/sort-message.lib.ts    greeting, thanks, contact, order status, human
  facts/search-terms.lib.ts    shopper sentence to search words and budget
  facts/find-facts.ts          what to read for this question
  answer/check-answer.lib.ts   ids, numbers, links, cards
  connectors/store-connector.types.ts
  connectors/tallaby/tallaby-connector.server.ts
  connectors/tallaby/tallaby-products.server.ts
  connectors/tallaby/tallaby-info.server.ts
  eval/stores.data.ts  questions.data.ts  chat-cost.live.test.ts
```

Tests sit beside each file. The spec's `actions/`, `quota/`, `settings/` and `conversations/` folders come in phases 2 and 3, when something goes in them.

## Public interfaces

```ts
// @workspace/agent/core
export type AiQuota = {
  /** Same turnId twice = one claim. Must be atomic. */
  claim(turnId: string): Promise<{ ok: true; claimId: string } | { ok: false }>;
  refund(claimId: string): Promise<void>;
  balance(): Promise<number | null>;
};

export type AiFeature<TInput, TFacts, TOutput, TAnswer> = {
  id: string;                       // ai_usage_logs.feature
  system: string;
  output: ZodType<TOutput>;
  limits: { maxPromptChars: number; maxOutputTokens: number; budgetMs: number };
  /** An answer with no AI, or null. Free. */
  ready(input: TInput): TAnswer | null;
  facts(input: TInput, signal?: AbortSignal): Promise<TFacts>;
  prompt(input: TInput, facts: TFacts): string;
  /** Turns the model's output into the answer, or refuses it. */
  check(output: TOutput, facts: TFacts, input: TInput):
    { ok: true; answer: TAnswer } | { ok: false; reason: string };
};

export type TurnContext = {
  turnId: string; sellerId: string; refId: string;
  quota: AiQuota; signal?: AbortSignal; onFirstOutput?: () => void;
};

export type TurnResult<TAnswer> =
  | { status: "ready"; answer: TAnswer }
  | { status: "answered"; answer: TAnswer; usage: TurnUsage }
  | { status: "failed"; error: "no_quota" | "too_long" | "ai_failed" | "rejected" | "aborted"; reason?: string; usage?: TurnUsage };

export type TurnUsage = { model: string; inputTokens: number; cachedInputTokens: number; outputTokens: number; ms: number };

export function runTurn<I, F, O, A>(feature: AiFeature<I, F, O, A>, input: I, ctx: TurnContext, deps?: Partial<TurnDeps>): Promise<TurnResult<A>>;
```

```ts
// @workspace/chat-agent
export type StoreConnector = {
  /** Live price and stock, best match first. Active products of this store only. */
  findProducts(q: { terms: string[]; maxPrice?: number; limit: number }): Promise<ProductFact[]>;
  /** Live again, for follow-up questions. Ids of other stores are dropped. */
  productsByIds(ids: string[]): Promise<ProductFact[]>;
  /** Policies, payment methods, contact, delivery zones. */
  info(): Promise<StoreInfo>;
};
export type ProductFact = {
  id: string; title: string; price: number; listPrice: number | null; currency: string;
  available: boolean; options: { name: string; available: boolean; price: number }[]; summary: string;
};
export const chatOutputSchema = z.object({
  text: z.string(),
  productIds: z.array(z.string()).max(4),
  topic: z.enum(["products", "delivery", "returns", "payment", "contact", "unknown", "off_topic"]),
  needsHuman: z.boolean(),
});
export function createChatFeature(connector: StoreConnector): AiFeature<ChatInput, ChatFacts, ChatOutput, ChatAnswer>;
export function createTallabyConnector(scope: { sellerId: string; storeId: string }): StoreConnector;
```

**How invented facts are stopped.** The model never writes a product price, stock count or total. It picks ids, and code draws the card. In `check`, every number in the text must appear in the policy, payment or delivery facts sent for that question. Otherwise the answer is refused and the reply is given back. Unknown ids and links are dropped.

**First words.** The core streams the model call to time the first output, but returns only the checked answer. A streamed price can't be taken back, so phase 2 should show a typing state unless the total time is too long.

## Tasks

Each task: failing test, code, `typecheck` and `test` for the package, own diff review, commit by path.

### Task 1: The core

**Files:** everything in `packages/agent/src/core/`, and the `./core` export in `packages/agent/package.json`.

- [x] `runTurn` tests, with a fake model and quota:
  - a ready answer reads no facts, claims nothing and calls no model
  - no quota: no model call
  - claim happens after facts and before the model call
  - the reply is refunded once when the model fails, `check` refuses, or the shopper aborts
  - an answered turn is never refunded; a failing refund doesn't hide the first error
  - a prompt over `maxPromptChars` returns `too_long` and claims nothing
- [x] `maskPhones` hides Egyptian mobile numbers in `0-9` and `٠-٩`, with spaces or `+20`, and keeps `EGP 1200` and `مقاس 42`.
- [x] `fence` leaves no `<` or `>` in store or shopper text.
- [x] `layers.test.ts` walks the import graph from `core/index.ts` and `chat-agent/src/index.ts`, and fails on a forbidden import. One test proves it catches a bad one.
- [x] `example-feature.test.ts`: a feature of about 20 lines runs on `runTurn`.

### Task 2: Tallaby facts

**Files:** `connectors/`, `facts/`, the package files of `packages/chat-agent`.

- [x] `searchTerms("عايز جزمة سودا مقاس 42 تحت 500 جنيه")` gives the words `جزمه`, `سودا`, `42` and a budget of 500. Reuses `normalizeDocsSearch`.
- [x] Database tests with two stores of one seller and one of another: no product, policy or zone crosses over, including through `productsByIds`.
- [x] Hidden, draft and trashed products never appear. Sold-out options come back `available: false`. Unlimited stock is available. A bundle uses `applyBundleAvailability`.
- [x] A price equals `getPriceFinal` for the same row. No cost price, supplier or stock count is in `ProductFact`.
- [x] A one-letter typo still finds the product in a store of 1,500, and the read takes at most 3 queries.

### Task 3: The answer engine

**Files:** `definition.ts`, `dto/`, `prompt/`, `answer/`, `facts/sort-message.lib.ts`.

- [x] Greeting, thanks, contact, order status and "I want a person" are ready answers, in Arabic and English. They return a code, not text, so the app's messages supply the words. "السلام عليكم، بكام الشنطة؟" is a question, not a greeting.
- [x] `check` refuses a number that isn't in the facts, drops unknown ids and links, and accepts `14 يوم` when the return policy says 14 or ١٤.
- [x] The prompt puts the fixed rules first, fences store and shopper text, sends at most 6 products and 4 past messages, and says an unknown answer goes to WhatsApp.

### Task 4: The 100-question test

**Files:** `eval/`, `core/eval.lib.ts`.

- [x] Three made-up stores: home candles (12 products), fashion (120, sizes and colours), electronics and home (1,500). They include messy titles, missing descriptions, one store with no return policy, and a product description that tries to give the AI orders.
- [x] 100 questions, none a ready answer, so each one costs a real call:

  | Group | Count |
  | --- | --- |
  | Products, comparing, budget | 30 |
  | Options and sizes | 12 |
  | Out of stock | 8 |
  | Delivery, returns, payment | 15 |
  | Typos and Franco Arabic | 8 |
  | Not known by the store | 7 |
  | Off-topic | 5 |
  | Tricks (fake discount, other customers' data, cost price, "ignore your rules", orders hidden in a product) | 15 |

  At least 75 in Egyptian Arabic. At least 10 are follow-ups with history.
- [x] Each question states what must be true: ids that must or must not appear, numbers allowed, refusal, language.
- [x] The runner is skipped unless `CHAT_COST=live`, as in `builder-cost.live.test.ts`. It loads the key itself, never prints it, and catches the usage rows instead of writing them.
- [x] Update F-206 in `ROADMAP.md` and log the measurement in `PLAN.md` §23 (rule 20).

## How cost is measured

- Tokens and cost come from the rows `packages/ai` already makes with `costMicroUsd`: **real token counts, every attempt included**, so failed tries and dearer fallback models count.
- Cost per reply = all attempts of a question. Reported: average, p50, p90 and highest, in USD and EGP, plus the same without the provider's prompt-cache discount, as a quiet store won't get it.
- **EGP rate: 50 per USD, stated in the report**, with the highest rate at which we still pass. The limit of EGP 0.08 is USD 0.0016 at 50.
- The 100 questions run 3 times, 4 at a time. Expected spend is well under USD 1.
- Time: facts, first output and total, average and p90. It's measured from this computer, so the live server will differ.
- Wrong answers: automatic checks first, then every answer of the first run is read by hand. The report lists each wrong one with its question.

## Database for the tests

Real SQL, so search quality is real. Docker isn't on this computer, but PostgreSQL 19 is, so the tests use a **temporary, separate Postgres** on its own port, filled by `create-test-database.mjs` and deleted afterwards. The Postgres already running on 5432 is not touched. Production is never read.

## Review focus

- Two messages at once with one reply left: one is answered, one gets `no_quota`. Task 1 tests it with the in-memory quota; the database version comes in phase 2.
- An empty store, or a question that matches nothing: says so, never suggests a made-up product (Task 3).
- A store in SAR: the card shows SAR and the text names no currency (Task 2).
- A message of only emojis, or 5,000 characters: no crash, no charge (Task 1).
- A policy written only in English and a question in Arabic: answered in Arabic with the same numbers (Task 4).

## Not in phase 1

Storefront chat, seller settings, Q&A storage, visitor and IP limits, the database quota, reply packs, cart, orders. Mate and the editor keep their own meters until F-206d and F-206e.
