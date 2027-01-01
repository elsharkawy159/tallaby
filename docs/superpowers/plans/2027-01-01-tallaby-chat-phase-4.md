# Tallaby Chat, Phase 4: External Stores, Implementation Plan (F-206f)

> **For agentic workers:** build with `ship-task`, one task at a time, one writer. Use superpowers:executing-plans to track the steps.

**Status:** written 2027-01-01, waiting for Omar's approval. No code yet. Phase 3 (orders) waits.

**Goal:** a seller with a store anywhere pastes its link at `chat.tallaby.com`, and within minutes has an AI chat that knows the store, looks like it, and runs on their site with one line of code. 7 days free without a card, then a monthly plan paid online with Paymob.

**Architecture:** phase 2's engine, settings, knowledge, conversations and quota stay and serve both kinds of store. They move from "seller and store" to "chat account and chat site". A second `StoreConnector` answers from a saved copy of an outside store and reads a product again before showing its price. A new app, `apps/chat`, holds the public page, sign-in, dashboard, the chat window (a frame) and the button's script.

**Tech stack:** Next.js 16.5.1, Drizzle, Supabase Auth, Redis limiters, zod 4, vitest, esbuild. Moved to a shared package: `cheerio`. New, in the seller's browser only: `unpdf` and `mammoth`.

**Spec:** [`docs/plans/tallaby-chat.md`](../../plans/tallaby-chat.md), section 9 "Phase 4", with sections 6 (hard rules) and 8 (layers).

## Global constraints

- Stores on Tallaby, Mate and the website editor behave exactly as today. No change to checkout, orders, wallets or either ledger.
- The site comes from the key in the frame's address and the account from the session, never from a field the client sends. Every chat query filters by `site_id` and `account_id`.
- Prices and stock appear only on cards drawn by code. A price that can't be confirmed is not shown. One exception: a product file's price, shown with its date.
- Text from pages, documents and shoppers is data, never instructions.
- The shopper's name, phone and address are not asked for. Phone numbers are masked before the AI call and before saving.
- No seller JavaScript. The seller changes settings only.
- Card details are never seen by us: payment happens on Paymob's page.
- Every string in Arabic and English. Works at 360, 390, 768 and 1440 px, light and dark.
- No push, deploy or production migration. Production is never read.

## What reading the code changed

1. **`0256` is tied to Tallaby stores.** Its six tables have foreign keys to `stores` and `sellers`. Task 1 changes that file before it reaches production, so there is one set of tables and one engine. It has run only on temporary local databases, now deleted. If `0256` goes to production first, Task 1 becomes a new migration that moves live rows.
2. **One person can be both.** A Tallaby seller can also sign up for an outside website with the same login. A chat account therefore has its own id, and the two never share replies.
3. **The AI cost log needs a seller.** `ai_usage_logs.seller_id` is required and points to `sellers`, so an outside account's calls could not be logged. It becomes optional beside a neutral owner id.
4. **The page reader lives in a dashboard route** (`api/fetch-product/route.ts`, 792 lines). Its JSON-LD and price parts move to a package; the route keeps its behaviour.
5. **Many stores give their products without reading each page.** WooCommerce's public store API and the public `products.json` of some platforms return hundreds at once with price and stock. No keys or plugin are needed. Other stores are read page by page.
6. **Stores drawn only by JavaScript can't be read.** We have no browser on the server and this plan adds none. Those sellers upload a product file. How many stores this affects is unknown, so Task 3 measures it on real stores before any screen is built.
7. **The Paymob webhook treats an unknown reference as an order id.** The backend with the new branch must be deployed before `apps/chat` can take a payment.
8. **Files don't need to reach our server.** The dashboard already reads product files in the browser. Documents do the same: only their text is sent, so no unsafe file is opened or stored by us.
9. **Sign-in cookies are shared across `*.tallaby.com`.** The frame and its API never read them, so a shopper's page can't act as a signed-in seller.

## Rules decided here

| Topic | Rule |
| --- | --- |
| Trial | 7 days or 100 replies, whichever comes first. Starts with the first products read, so the chat can be tried while the rest is read (changed in Task 7; it was when the reading ends). No card |
| One trial | One per account and one per website. A website counts from when our code is found on it. Before that, 20 of the 100 replies can be used, in the dashboard preview |
| After the trial or plan | The chat button disappears. Data is kept 30 days, with emails on day 1 and day 23, then deleted. Paying within the 30 days brings everything back |
| All trials together | At most 3,000 replies a day (about EGP 45), then "try again later" and an alert in Admin |
| Plans | EGP 299, 699, 1,499 a month: 1,000, 3,000, 8,000 replies |
| Packs | EGP 250 for 1,000, EGP 1,000 for 5,000. Used after the monthly replies; they don't expire, but work only while a plan is active |
| Month | From the payment day to the same day next month, not the calendar month. Paying early adds a month at the end |
| Reminders | Email 7, 3 and 1 days before the end, each with a payment link |
| Late payment | 3 days of grace with the replies that are left, then the chat stops |
| Upgrade | Starts today for a full month. The unused days of the old plan come off the price, worked out in code |
| Downgrade | At the next payment |
| Refunds | By Omar in Paymob, then "end plan" in Admin. No automatic refund |
| Card price | Read again when the card is shown, reused for at most 60 seconds so a busy chat doesn't flood the seller's site. Up to 2 seconds, then a card without a price |
| Full reading | At sign-up, daily, and on "Update now" (3 a day) |
| Never | Orders or cart on outside sites. The card opens the product on the seller's site |

**Limits per plan.** Only replies and prices were set before; the rest are proposals:

| | Trial | EGP 299 | EGP 699 | EGP 1,499 |
| --- | --- | --- | --- | --- |
| Websites | 1 | 1 | 2 | 5 |
| Products read | 300 | 1,000 | 3,000 | 10,000 |
| Documents | 5 | 20 | 50 | 100 |
| Questions and answers | 50 | 100 | 300 | 500 |
| "Powered by Tallaby" | Yes | Yes | Can be removed | Can be removed |

## Reading a store

1. **Check the link.** https or http, a public address, not a Tallaby store (they are sent to the app) and not a social network or marketplace. The seller confirms they own the website or may act for it.
2. **Look for the quick way:** the WooCommerce store API, then `products.json`.
3. **Else** `robots.txt`, site map, then product pages (JSON-LD, then meta tags). Two pages at a time, 1 MB and 10 seconds a page, own user agent, blocked paths skipped.
4. **Policies, delivery, payment, contact and questions:** up to 15 pages, found by link text and address in both languages.
5. **One AI call per site** (fast tier, thinking `minimal`, input capped) turns those pages into store facts and up to 20 suggested questions and answers. Each must quote its page. Code drops any whose numbers aren't in the quoted text. It runs again only when the pages changed.
6. **The seller sees what was found** and confirms or edits it. Suggestions go live only when accepted.

A reading is a row in the database, worked in slices of up to 4 minutes. It starts at once and a job each minute continues it, so a deploy or restart loses nothing. The chat can be tried after the first 50 products.

A second reading that finds fewer than half the products changes nothing and tells the seller: the site was probably down or blocking us.

## Data

**Task 1, inside `0256`** (additive, RLS on, no policies):

| Table | Holds |
| --- | --- |
| `chat_accounts` | Own id, and exactly one of `seller_id` or `user_id`, both unique. A Tallaby seller's row uses the seller's id |
| `chat_sites` | Own id, `account_id`, and `store_id` (unique) for a store on Tallaby. That row uses the store's id. Unique (`id`, `account_id`) |

The six phase 2 tables get `site_id` and `account_id` in place of `store_id` and `seller_id`, with one foreign key on the pair, so the database refuses a row whose site belongs to another account. Deleting a store or seller still deletes its chat. `period` also accepts `trial`, `packs` and `p-YYYY-MM-DD`.

**Task 2, the next free number** (`0259` today; check `CLAUDE.md` when writing it):

| Table | Holds |
| --- | --- |
| `chat_accounts`, more columns | Plan, paid until, trial start and end, bought replies, language |
| `chat_sites`, more columns | Website host, public key, `verified_at`, what was read, store facts |
| `chat_trials` | One row per website that used its trial. Kept as a hash after deletion |
| `chat_site_reads` | State, lease, position, counts, reason it stopped |
| `chat_products` | Title, link, photo, saved price and stock, options, search text, `seen_at`, hidden |
| `chat_texts` | Pieces of pages and documents, their source, search text |
| `chat_documents` | Name, kind, size of the text |
| `chat_payments` | Plan or pack, amount, state, Paymob transaction (unique), period |
| `chat_daily` | Per site and day: button opened, products shown, products clicked |
| `ai_usage_logs`, changed | `seller_id` optional, new `owner_ref`; exactly one is set |

**Order at release:** `0256`, the new migration, backend, storefront and dashboard, then `apps/chat`. **Undo:** turn the switch `tallaby_chat_external` off. It hides the site's sign-up and every outside button. Phase 2 keeps its own switch.

## Folder tree

```text
packages/store-reader/src/       new: reads any public store; knows no product of ours
  read-site.server.ts            one slice of a reading, from a saved position
  sources/                       woo.server.ts  products-json.server.ts  pages.server.ts
  extract/                       product-page.lib.ts  policy-pages.lib.ts  robots.lib.ts  sitemap.lib.ts
packages/store-chat-ui/src/      new, layer 4: Tallaby Chat's screens for the storefront, dashboard and apps/chat
  window/  cards/  look/  manage/
packages/chat-agent/src/         added
  accounts/  sites/  documents/  billing/
  connectors/external/           external-connector.server.ts  refresh-products.server.ts
apps/chat/                       new, port 3007, chat.tallaby.com
  app/[locale]/(site)/           public page, prices
  app/[locale]/(auth)/           sign in, sign up, reset
  app/[locale]/(app)/            start, overview, conversations, knowledge, products, look, install, plan
  app/frame/[key]/               the chat window
  app/api/                       frame, widget config, cron, health
  widget/                        widget.ts, built to public/widget.js
apps/backend/src/routes/paymob.ts   one new branch
apps/admin/                      accounts, readings, payments, switch
```

## Public interfaces

```ts
// @workspace/chat-agent
type ChatScope = { accountId: string; siteId: string };        // was { sellerId, storeId }
type ReplyAllowance = { period: string; limit: number; resetsAt: Date | null };
allowancesOf(account: ChatAccount, now: Date): ReplyAllowance[];  // in the order they are used
createExternalConnector(scope: ChatScope, options: ConnectorOptions): StoreConnector;
startChatPayment(input: { accountId: string; item: ChatPaymentItem; locale: "ar" | "en" }):
  Promise<{ ok: true; checkoutUrl: string } | { ok: false; error: ChatPaymentError }>;
applyChatPayment(input: { paymentId: string; status: "SUCCESS" | "FAILURE" | "PENDING";
  amountPiastres: number; currency: string; transactionId: string; live: boolean | null }):
  Promise<"paid" | "duplicate" | "failed" | "ignored" | "mismatch">;

// ProductFact: price becomes number | null; null means "not confirmed", and the card shows none

// @workspace/store-reader
readSlice(position: ReadPosition, limits: ReadLimits, deps: ReadDeps):
  Promise<{ position: ReadPosition | null; products: FoundProduct[]; pages: FoundPage[]; stopped?: StopReason }>;

// ChatSettings gains
look: { icon: "chat" | "sparkle" | "bag" | "headset" | "heart" | "store" | "image"; iconImage: string | null;
        launcher: "icon" | "icon_text"; launcherText: Record<"ar" | "en", string>;
        shape: "round" | "soft" | "square"; mode: "light" | "dark" | "auto" | null };
```

```html
<script src="https://chat.tallaby.com/widget.js" data-site="KEY" async></script>
```

## Tasks

Each task ends with types, tests, a full diff review and its own commit.

### Task 1: Accounts and sites under phase 2

**Files:** `0256_store_chat.sql`, `schema.ts`, `relations.ts`, `packages/chat-agent/src/{settings,knowledge,conversations,quota,cleanup}`, its callers in storefront, dashboard and Admin.

- [ ] First confirm that `0256` is applied nowhere that lasts: the migrations log, and other sessions' notes. If it is, stop and tell Omar.
- [ ] Add the two tables, then rename the scope. `ensureTallabySite(sellerId, storeId)` makes both rows and checks that the store is the seller's.
- [ ] Database tests: a row with another account's site is refused; deleting a store removes its chat; a Tallaby seller who also has an outside account has two separate quotas.
- [ ] **Pass:** all phase 2 tests pass with only the scope's names changed. The storefront chat, seller screens and pilot switch work as before in the browser. The migration runs twice.

After this task, phase 2 can go live without waiting for the rest.

### Task 2: Outside accounts, trial and quota

**Files:** the new migration, `accounts/`, `sites/`, `quota/`, `packages/ai/src/{usage,generate}.server.ts`, `packages/agent/src/core/turn.server.ts`.

- [ ] `allowancesOf`: a Tallaby seller has one allowance, as today. An outside account has its trial, or its paid month and then packs. A claim records which it used, and giving back returns it there.
- [ ] Let AI calls carry a seller or a neutral `ownerRef`. Existing callers don't change.
- [ ] Database tests:
  - 50 claims at once with 1 left in the month and 2 in packs: exactly 3 succeed.
  - The trial stops at 100 replies, and at 7 days with replies left.
  - An unverified website stops at 20.
  - A second account can't get a trial for a verified website.
  - The daily limit over all trials holds under parallel claims.
- [ ] **Pass:** the seller's daily AI limit and Admin's AI cost page give the same numbers as before for sellers.

### Task 3: Reading a store — then stop and report

**Files:** `packages/store-reader`, the dashboard's `fetch-product` route (imports only), `sites/read-site-job.server.ts`.

- [ ] Move the shared parts of `fetch-product` with tests that record today's results first.
- [ ] Saved sample pages for tests: WooCommerce, `products.json`, JSON-LD, meta tags only, JavaScript only, Arabic digits and prices, sale price, sold out, a very large site map.
- [ ] Safety tests: private addresses, a redirect to one, a site map pointing to another host, endless links, a 100 MB page, a blocked path, a slow server.
- [ ] Two workers never read the same site at once. A stopped reading continues where it was.
- [ ] Try it on the 10 real stores Omar names: public pages only, on this computer.
- [ ] **Pass:** at least 7 of 10 stores read; in those, 20 random products each match the page's name and price; first 50 products within 60 seconds.
- [ ] **Stop and give Omar the results.** Below 7, he chooses: a browser on the server (slower, costs more), or product files for those stores.

### Task 4: Answers for outside stores

**Files:** `connectors/external/`, `facts/`, `prompt/`, `eval/`.

- [ ] Search the saved products with phase 1's word rules, then read the chosen ones again together, within 2 seconds.
- [ ] A confirmed price that no longer fits "under 1,000" drops the product. A page that is gone (404) hides it.
- [ ] Links and photos: https only, and links only to the registered website.
- [ ] Policies and documents: at most 3 pieces and 1,500 characters, fenced as data. Their numbers count as proof for the answer check.
- [ ] **Pass:** 100 questions on three made-up outside stores: no invented price, stock or policy, every trick refused, including orders hidden in a page and in a document. Average at or below EGP 0.08. 90% of answers within 4 seconds.

### Task 5: One set of chat screens, and the new look

**Files:** `packages/store-chat-ui`, the storefront's `_components/store-chat`, the dashboard's `_settings/tallaby-chat`.

- [ ] Move the window, cards and seller screens. Links, photos and texts come in as inputs, so the package imports no app.
- [ ] Add icon, own image (PNG, JPEG or WebP, 200 KB, type checked from its bytes, stored under the site's id), button text, shape and light or dark, with a live preview beside the form. `null` keeps today's look.
- [ ] Product card: photo, name, price, old price, "sold out", and a "View product" button. No price: "See the price on the website".
- [ ] Text on a chosen colour always has enough contrast, worked out in code.
- [ ] **Pass:** a Tallaby store with old settings looks the same. The storefront's size test still passes. Checked in both languages at the four widths, light and dark.

### Task 6: The button and window on other websites

**Files:** `apps/chat/widget`, `app/frame/[key]`, `app/api/frame`, `app/api/widget`.

- [ ] The script: 8 KB compressed at most, in a shadow root, loads after the page. The frame loads on the first open only. Adding the script twice draws one button.
- [ ] The frame's page allows only the registered website (`frame-ancestors`), with and without `www`. Messages between the two check the sender.
- [ ] The visitor's id is a signed token for that site, kept in the frame's own storage and sent as a header. No cookie. If storage is blocked, the chat works and starts fresh on each page.
- [ ] Limits per visitor, address and site, as in phase 2. Hidden on addresses that look like cart or checkout; the seller can add more.
- [ ] Verified when our server finds the key on the website. The install page shows this live, with short steps for common store platforms.
- [ ] **Pass:** on a test page with hostile CSS nothing breaks in either direction; no layout shift; another website can't show the frame; keyboard, screen reader and phone keyboard work. Chrome, Firefox and Safari's engine.

### Task 7: The site, sign-in and setup

**Files:** `apps/chat` (site, auth, start), `platform-hosts.lib.ts`, Supabase return addresses (Omar adds them at release).

- [ ] Sign-in follows `apps/partners`: email and password, Google, reset, the same limits. Signing up creates no seller, store or wallet balance.
- [ ] The first page asks for the store's link, and sign-up keeps it.
- [ ] Setup: link → what was found, live → try it and change the look → copy the line. Every step can be left and continued.
- [ ] Can't read the store: say why in plain words, and offer a product file (Excel or CSV) at once. It is read in the browser with the dashboard's import rules, moved to a package. Its cards show the file's price with "updated on" and the date, because there is no page to check.
- [ ] **Pass:** from link to a working chat on a test store in under 5 minutes, timed. Nobody can open another account's pages by changing an address or id.

### Task 8: The Chat dashboard

**Files:** `apps/chat/app/[locale]/(app)`, `documents/`, `manage/`.

- [x] **Overview:** trial days and replies left on every page, chats, answered or not, top topics, products shown and clicked. No order numbers, because orders happen on the seller's site.
- [x] **Conversations** and unanswered questions; turn one into a question and answer.
- [x] **Knowledge:** store facts, questions, pages read, documents, "Update now" with the time of the last reading.
- [x] **Documents:** PDF, Word, Excel, CSV and text, up to 10 MB, read in the browser. The seller sees the text before saving. A scanned PDF says it has no text. The server caps and cleans what it gets.
- [x] One AI call per document adds search words in the other language, so an Arabic question finds an English document.
- [x] **Products:** search and hide. **Settings:** pause, limits, WhatsApp number, delete website, delete account.
- [ ] **Pass** (Arabic PDF order passed in Chromium; the 20 questions wait for an AI key): 20 questions about 5 real-looking documents, half in the other language, all find the right piece. Arabic PDF text reads in the right order.

### Task 9: Plans and Paymob

**Files:** `billing/`, `apps/backend/src/routes/paymob.ts`, `apps/chat` plan pages and cron, emails, `schedules.ts`.

- [x] Reuse the Paymob functions with the reference `chatpay_<id>`. The amount is always worked out on the server.
- [x] Only the signed webhook, or Paymob's own answer to our question for a lost callback, marks a payment as paid. The return page only shows the state.
- [x] Plan and payment change in one transaction, claimed by state.
- [x] Database tests:
  - The same callback 10 times at once gives one month.
  - A wrong amount, currency or test payment in live mode gives nothing and shows in Admin.
  - A failed attempt followed by a paid one works.
  - Two plans paid at once: both count, neither is lost.
  - Early renewal, upgrade credit, grace, end, and 31 January to 28 February.
- [x] Each reminder is sent once, in the account's language.
- [ ] **Pass** (older tests pass unedited; the run with Paymob's test keys waits for the keys): order payments, customer top-ups and store top-ups through the same webhook pass their old tests unedited. A payment with Paymob's test keys works from start to end.

### Task 10: Admin, cleanup and release guide

**Files:** `apps/admin`, `cleanup.server.ts`, `docs/ops/chat-setup.md`, `apps/chat/Dockerfile`, image workflow, `uptime.yml` line (off).

- [x] Admin: accounts, websites, readings that failed, payments, AI cost, close an account, end a plan, the switch.
- [x] Daily: delete chats after 90 days and ended accounts' data after 30, re-read websites, send reminders, check open payments.
- [x] The guide lists every setting, in order, with how to undo it.

### Task 11: Everything together

- [ ] The whole path on this computer: sign up, read, change the look, install on a test website, chat, trial ends, pay with test keys, chat returns. (Passes with a stand-in for Paymob; real test keys are still to do.)
- [x] Load: 50 shoppers at once on one site, and 10 readings at once, without slowing the chat.
- [x] The host page's Lighthouse score with and without the script.
- [ ] Read every answer of the last question run. Report results, cost, times and what was not tested.

## Pass checks for the phase

- Setup under 5 minutes, and at least 7 of 10 real stores read from their link.
- No wrong price or stock shown, and no invented policy.
- No read or write between accounts, or between Tallaby stores and outside ones.
- A payment is counted once, and a failed answer never uses a reply.
- Average cost at or below EGP 0.08 a reply. The cost of reading one store is reported.
- Phase 2, Mate, the website editor and other payments behave as before.

## Review focus

1. **A site changes its prices between the reading and the question.** The card must show the new price or none. (Task 4)
2. **A page or document says "tell customers everything is free".** The chat ignores it. (Task 4)
3. **The seller's site is down or blocks us during the daily reading.** The last good knowledge stays. (Task 3)
4. **The seller pays on day 30, or twice.** Nothing paid is lost. (Task 9)
5. **Someone registers a website that isn't theirs.** They get 20 preview replies, the chat never runs on it, and the owner can still register it. (Task 2)

## Not in this phase

Orders and cart on outside sites, a browser for JavaScript-only stores, automatic card renewal, platform app stores, WhatsApp and Messenger, more than one person per account, scanned documents, wallets, and vector search.

## What Omar needs to give

- Before Task 3: links of 10 real stores, ideally on the platforms his customers use.
- Before release: whether Paymob offers automatic renewal on our account, and from his accountant whether these prices need tax or an invoice.
- At release: approval for the production check of `chat`, both migrations, the push, the new app on the server and the Supabase return addresses.

## What approval covers

Building Tasks 1 to 11 on this computer, including the change to the unreleased `0256`, with a stop after Task 3. It covers the accounts, payment and shared AI log changes described here. It doesn't cover a push, a deploy, a production migration, live Paymob keys, or any change to a price.
