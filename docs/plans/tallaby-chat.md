# Tallaby Chat: AI sales agent for stores

Owner: Omar. Written 31 Dec 2026 after reading `main` @ `37b77db0`. Save this file as `docs/plans/tallaby-chat.md`.

**Status (2027-01-01): phases 1 and 2 are built, not deployed. Phase 3 is not started. Phase 4 has the owner's requirements (section 9) and needs its own approved plan. Phases 5 and 6 are context only. Do not build any of them yet.**

## 1. What it is

An AI chat on a store's website. It answers shoppers from that store's own data, suggests products, and takes orders that the shopper confirms.

It is sold two ways on one engine:

1. **Stores on Tallaby:** a built-in App Center app, included in the Plus and Pro plans.
2. **External stores:** a separate product at `chat.tallaby.com` with its own accounts and billing (phase 4 onward).

Product name: **Tallaby Chat** (Arabic: طلبي شات). It is not Tallaby Mate, which helps sellers inside the dashboard.

**Failure would be:** a wrong price or stock answer, an order the shopper didn't confirm, data leaking between stores, or a slower storefront.

## 2. Approach chosen

| Option | Result |
| --- | --- |
| Built into Tallaby, engine in its own package | **Chosen.** Live data, existing checkout, one login |
| Separate service from day one | Rejected: must copy store data and rebuild checkout access |
| Third-party chatbot | Rejected: cost per store, and customer data leaves Tallaby |

## 3. Plans and limits

One **reply** = one answer written by the AI and shown to the shopper. Greetings, button taps, ready answers, WhatsApp handoffs, cached answers and failed answers are free.

| | Free | Plus (`basic` in code) | Pro |
| --- | --- | --- | --- |
| Plan price | EGP 2 per order | EGP 499 a month | EGP 1,199 a month |
| AI replies | 100 once | 1,000 a month | 4,000 a month |
| Seller Q&A entries | 20 | 100 | 500 |
| "Powered by Tallaby" in the chat | Yes | Yes | Can be removed |

Extra packs from the store wallet: 1,000 replies for EGP 200, and 5,000 replies for EGP 800.

- The quota belongs to the seller account and is shared by all its stores.
- It is **separate from AI points**. Never claim AI points for shopper replies.
- The monthly allowance is used first and doesn't roll over. Bought replies don't expire, but work only while Plus or Pro is active.
- Auto top-up is off by default and needs a monthly spending limit set by the seller.
- With no replies left, show ready answers and the store's WhatsApp.
- These prices are an exception to the AI points price rule. Omar decides after the phase 1 cost test.

## 4. What the shopper can do

- Find and compare products, with photo, price, options and stock.
- Ask about delivery, returns, payment, offers and contact details.
- Write in Egyptian Arabic or English and get an answer in the same language.
- Fill the cart and give a name, phone and address.
- See an order summary drawn by code, with the real total. The order is placed only when the shopper presses «تأكيد الطلب».
- Check an order with its order number **and** phone. A wrong pair gives one general message that doesn't say which part was wrong.
- Reach the store's WhatsApp when the agent doesn't know, or on request.

## 5. What the seller controls

- **Limits:** daily reply cap, replies per shopper, auto top-up.
- **Data:** which products, categories, policies and pages the agent may use.
- **Knowledge:** own questions and answers.
- **Agent access,** one switch each: suggest products, share coupons, fill the cart, take orders, check order status, share contact details. The server enforces them.
- **Style:** name, welcome message, tone, colour, position, pages where it shows.
- **Conversations:** history, unanswered questions (turn one into a Q&A entry), orders from chat, usage, pause.

## 6. Hard rules, with no setting

1. The AI never creates an order, and never sets a price, discount, stock count, delivery fee or total. Code reads and calculates them.
2. The AI picks from product ids that code sent it. Drop any id that wasn't in the list. Product cards are drawn from the database, not from AI text.
3. It never shows another shopper's data, cost prices, wallet details or keys.
4. It never cancels, refunds or edits an order.
5. Shopper messages, product text and Q&A are data, not instructions.
6. The store comes from the request host, never from the client (CLAUDE.md rule 5).
7. Say clearly that the shopper is talking to AI.
8. Never on checkout pages. Never cover the cart bar, the bottom navigation or the WhatsApp button.

## 7. How to build it

**Reuse these. Read them first:**

- `apps/dashboard/lib/mate/*`: one-call flow, sorting in code, claim and refund, logging, fenced data
- `packages/ai` (`generateStructured`, `checkDailyCap`) and `docs/ai.md`
- `packages/apps` manifests and `docs/apps-platform.md`
- `apps/ecommerce/actions/storefront-search.ts`, `apps/ecommerce/lib/store-site/shop-index.server.ts`
- `apps/ecommerce/actions/cart.ts`, `checkout.ts`, `checkout-address.ts`, and `createOrder` in `order.ts`
- `apps/ecommerce/lib/order-rate-limit.*` and `packages/redis`
- The WhatsApp button on the storefront, for placement and handoff
- `packages/lib/src/plans` and the AI credits code, as the pattern for quotas

**Structure:** `packages/chat-agent` holds only what is specific to Tallaby Chat, plus an interface for a store's data and actions. Tallaby is the first implementation. External platforms come later behind the same interface. Don't build those adapters now. Everything other AI features also need goes in the shared layers of section 8.

**One message, in order:**

1. Check the platform switch, the store (online, app on, not paused), plan and input size.
2. Check limits per visitor, IP and store.
3. Sort in code: greeting, thanks, ready question, contact, order status, human request.
4. Find facts in code: search products, then read live price and stock; pick matching policies and Q&A by text search.
5. Take one reply from the quota atomically. Two messages at once must never use the same last reply.
6. Make one AI call on the `fast` tier with thinking `minimal`, capped input and a short output schema.
7. Clean the answer in code and build the cards and buttons.
8. Give the reply back if the call failed or came from the cache. Log the call without personal data.

**Checkout:** use the existing cart and `createOrder`, so stock, coupons, minimum order, blocked phones and order limits all still apply. Never write a second checkout. One confirmation must never create two orders. Mark orders that came from chat.

**RAG:** no vector database now. Products are read live. Policies and Q&A use text search.

**Data to store:** settings per store, Q&A, conversations, messages, quota periods and usage entries, packs. Use the next free migration number, RLS on with no policies, and filter every query by store. Delete chats after 90 days by default.

**Privacy:** don't send the shopper's name, phone or address to the AI. Collect them in form fields inside the chat, handled by code.

**Speed:** load the chat code only when the shopper opens it.

## 8. One shared AI platform

Tallaby's AI is a reusable internal platform. Tallaby Mate, Tallaby Chat, the website editor and every later AI feature are products built on it. A new AI feature should add its own prompt, facts, actions and screens, and nothing else.

**Today (checked 31 Dec):** `packages/ai` is already shared for model calls. The meter and tools in `packages/agent` serve only the website and store agents. Mate has its own copy of the cap, claim, refund and chat screens, and the reusable `<AiChat>` sits inside `packages/store-editor`.

### Layers

| Layer | Package | Holds |
| --- | --- | --- |
| 1. Models | `packages/ai` (exists) | Model choice, calls, streaming, price, cache, usage log |
| 2. Agent core | `packages/agent`, new export `./core` | The turn pipeline, meter, limits, tool rules, data fencing, answer cleaning, events, test runner |
| 3. Chat UI | `packages/ai-chat-ui`, extracted from `packages/store-editor/src/ai-chat` in phase 2 | Message list, composer, streaming client, states, accessibility |
| 4. Products | `packages/chat-agent`, Mate, website editor | Prompt, facts, actions, cards, settings |

- Imports go down only: 4 → 3 and 2 → 1. A product never imports another product.
- `./core` must not import `store-sections`, `store-editor`, Next.js or any product. The storefront must not load website editor code.
- Products never call an AI provider directly. Model ids stay in `packages/ai` only.
- Apps keep routes, sign-in checks and page wiring. Rules and logic live in packages.

### What a product gives the core

One typed definition: feature id, system rules, how to find facts, output schema, allowed actions, limits and a quota. The core runs the turn.

**The quota is an interface** with claim, refund and balance. AI points is one implementation for Mate and the editor. Chat replies is another. The core must not know which one it is using.

### Folders

```text
packages/agent/src/core/      turn, meter, quota, limits, fence, clean, events, eval
packages/chat-agent/src/
  definition.ts               what the product gives the core
  prompt/  facts/  actions/   one job per folder
  connectors/tallaby/         the first store connection
  quota/  settings/  conversations/
  dto/                        zod input and output types
  index.ts                    the only public export
```

Adjust the names to the repo's conventions (rule 14) if they differ. Tests sit beside each file.

### Code and components

- Small files with one job. Pure logic in `*.lib.ts`, server work in `*.server.ts`, screens in `*.client.tsx`.
- Pass the database, clock, quota and model call in as dependencies, as `createAiMeter` does, so tests need no network.
- Strict types, no `any`, zod at every boundary, typed errors instead of loose strings.
- UI: small components with slots for cards and actions. No product names, colours or text inside shared components. Colours come from tokens, and text comes from the app's Arabic and English messages.
- Write shared code only when two products need it now. Don't build a plugin system or options nobody uses.

### Performance

- Storefront: a small launcher only. Chat code loads on first open, and its size is checked in a test. No effect on page speed scores.
- Server: read facts in parallel, avoid repeated queries, and cache settings and Q&A with the store in the key. Never cache live price, stock, cart or orders.
- AI: one short call per reply, fixed rules first in the prompt, capped history, and stop the call when the shopper closes the chat.
- Stream the text so the first words appear quickly, but never show an unchecked fact: prices, stock and totals appear only in cards drawn by code. If a safe stream isn't possible, show a typing state and send the checked answer whole. Report time to first word and total time.

### Moving existing features safely

1. Phase 1: create `./core` with only what Tallaby Chat needs, reusing the existing meter's behaviour.
2. Phase 2: extract the chat UI. The editor keeps working through its old import path.
3. After phase 2: move Mate to the core and shared UI, as its own task.
4. Then move the website editor's meter, as its own task.

Each move is a separate commit with the same behaviour, the same points charged and all old tests passing. Never mix a move with a new feature. No big rewrite.

**Done when:** a small example feature runs on the core with only its own definition, and a test fails if a package imports against the layer order.

## 9. Phases

### Phase 1: cost and quality test (no public feature)

- Build the shared `./core` (section 8), the answer engine for Tallaby data on top of it, and a test runner. No storefront UI, no production migration.
- Don't change Mate or the website editor in this phase.
- Test 100 realistic questions, at least 70 in Egyptian Arabic, on three stores of different sizes. Include out of stock, options, typos, unknown questions, off-topic questions and at least 15 trick attempts.
- Report average and p90 tokens and cost per reply, wrong answers, and response time.
- **Pass:** average cost at or below EGP 0.08 a reply; no invented price, stock or policy; every trick attempt refused.
- If it fails, stop and give Omar options: shorter prompts or lower limits.

### Phase 2: answers on Tallaby

- Extract the shared chat UI (section 8), then build the App Center app, seller settings, Q&A, storefront chat, product cards, WhatsApp handoff, quota, conversations, usage and pause.
- Platform switch off by default, then on for a small group of Plus and Pro stores.
- **Pass:** no cross-store reads in tests; failed answers never use a reply; works in Arabic and English at 360, 390, 768 and 1440 px.

### Phase 3: orders on Tallaby

- Cart, details form, order summary, confirmation, order status, reply packs and auto top-up.
- **Pass:** the chat total always equals the checkout total; a double press creates one order; a wallet pack is charged once.

### Later, not now

4. `chat.tallaby.com` for external stores (below). Plans: EGP 299 (1,000 replies), 699 (3,000) and 1,499 (8,000). Packs: EGP 250 for 1,000 and EGP 1,000 for 5,000.
5. Shopify, then Easy Orders.
6. WhatsApp, Messenger, and full RAG if text search is not enough.

### Phase 4: external stores (owner's requirements, 2027-01-01)

Implementation plan, waiting for approval: [`phase 4 plan`](../superpowers/plans/2027-01-01-tallaby-chat-phase-4.md).

**The owner asked for:**

- **Set up in minutes.** The seller pastes the store's link. Tallaby reads the store and builds the chat's knowledge by itself.
- **Knowledge the seller controls:** upload documents, update the knowledge, add questions and answers.
- **Own look:** colours, window style, chat icon and the rest, with a live preview.
- **Suggested products** in clean, simple HTML and CSS cards.
- **Free trial of 7 days,** with a limit on AI replies and no bank card. (It was 14 days.) The dashboard shows the days and replies left.
- **Own accounts:** people who are not Tallaby sellers sign up at `chat.tallaby.com` and get a Chat dashboard with the analysis, conversations, knowledge, look and plan.
- **Paid online only, with Paymob,** through Tallaby's own Paymob account. No wallet transfers and no store wallet.

**Setup, four steps:** sign up with an email → paste the link and watch what was found → try the chat and change its look → copy one line of code into the site.

**Proposed, for the phase 4 plan to settle:**

- **Trial limit:** 100 replies, as before; it ends at 7 days or 100 replies, whichever comes first. One trial per website. After it, the chat stops and the data is kept for 30 days.
- **Reading a store:** public pages only, within page and time limits, respecting `robots.txt`: site map, product data in the pages, policies, contact and questions. Reuse `packages/lib/src/agents/safe-fetch.server.ts`. The seller checks what was found before it goes live. A site that can't be read gets a product file or WooCommerce instead.
- **Prices and stock:** a copy gets old. Read the product's page again before showing its price; if that fails, the card has no price and links to the product. Read the whole store again daily, and on "Update now".
- **Documents:** PDF, Word, Excel and text, turned into text and found by text search, like policies. Their text is data, not instructions.
- **The chat on their site:** a small script draws the button, and the window is a frame from `chat.tallaby.com`, so the two designs can't break each other. It works only on the website the seller registered.
- **No orders at first:** a card opens the product on the seller's own site.
- **Data:** phase 2's tables point to Tallaby sellers and stores. External websites need their own owner. Decide this before `0256` goes to production.
- **Renewal:** Tallaby's Paymob code takes one-time payments only. Start with a reminder and a payment link each month, unless Paymob's automatic renewal is confirmed for our account.
- **Icon, window style and live preview** go to stores on Tallaby too: one settings screen for both.

Reserve the subdomain `chat` with the phase 2 migration, after checking that no store uses it.

## 10. Stop and ask Omar

- Before any production migration, deploy or push.
- When a phase ends, with the results against its pass checks.
- Before changing any price or limit in this file.
- If checkout, wallet or ledger logic would have to change.
