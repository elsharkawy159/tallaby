# Tallaby (طلبي) — Technical Project Overview

> Last reviewed against the code and production: 2026-12-28.
> This page is the map: what exists and where. It names files instead of repeating numbers, because prices, limits and counts change.
> Product view: [`PROJECT_DESCRIPTION.md`](PROJECT_DESCRIPTION.md). Working rules: [`CLAUDE.md`](CLAUDE.md). What is planned: [`PLAN.md`](PLAN.md) and [`ROADMAP.md`](ROADMAP.md).

## 1. What the system is

Tallaby is a store builder for small sellers, Arabic first. A seller signs up, designs a store, adds products and takes orders. Parts:

- **Stores** at `{subdomain}.mytallaby.com` or on the seller's own domain. The old `{subdomain}.tallaby.com` addresses redirect.
- **The seller dashboard** at `dashboard.tallaby.com`, with the website editor, the AI builder, apps, wallet and reports.
- **tallaby.com**: the marketing site, blog and changelog, with `docs.`, `themes.` and `apps.tallaby.com`.
- **Tallaby Souq** (`souq.tallaby.com`): a marketplace of the stores that chose to be listed.
- **`account.tallaby.com`**: customer pages shared by every store (sign-in, orders, profile).
- **Tallaby Careers** (`careers.tallaby.com`): open jobs, applying, and the hiring team's own pages. Built, not live yet.
- **Tallaby Talent**, for freelancers (`talent.tallaby.com`), **Tallaby Partners**, for people who bring sellers (`partners.tallaby.com`, built, not live yet), the **admin panel**, the **riders' app**, and the **API** (REST, webhooks and MCP) at `api.` and `mcp.tallaby.com`.

`packages/lib/src/storefront/platform-hosts.lib.ts` lists the platform's own addresses.

## 2. Monorepo

pnpm workspaces with Turborepo. Node 20 or newer (CI and the images use 24).

| Path | Kind | Responsibility |
|---|---|---|
| `apps/ecommerce` | Next.js | Every store's website (by host), cart, checkout, customer accounts, Souq, clock-job routes |
| `apps/dashboard` | Next.js | The seller dashboard, the website editor and the AI builder |
| `apps/marketing` | Next.js | tallaby.com, sign-up, blog, changelog, public docs, theme store, app store |
| `apps/admin` | Next.js | Tallaby's own team: sellers, orders, payments, AI, switches |
| `apps/shipping` | Next.js | Riders and dispatch |
| `apps/talent` | Next.js | Freelancers' profiles and services |
| `apps/partners` | Next.js | The affiliate program: joining, earnings, withdrawals and the ID check (rules in `packages/lib/src/partners`) |
| `apps/careers` | Next.js | Tallaby's open jobs, applications and hiring team (rules in `packages/lib/src/careers`) |
| `apps/backend` | Hono | Payment webhooks, email sending, REST API, MCP server; `src/worker` is the BullMQ worker, a second container from the same code |
| `packages/db` | Drizzle | `schema.ts`, `relations.ts`, migrations, connection settings, stock, wallet and outbox primitives |
| `packages/lib` | TS | The business rules: orders, billing, payments, shipping, stores, products, domains, WhatsApp |
| `packages/store-sections` | React, Liquid | The section kit, themes and the store renderer |
| `packages/store-editor` | React | The website editor, shared by the dashboard and the admin app |
| `packages/agent` | TS | The AI agent's skills and typed tools (chat, editor, MCP) |
| `packages/ai` | TS | Every model call: tiers, prices, logs and caps ([`docs/ai.md`](docs/ai.md)) |
| `packages/apps` | TS | The app centre's registry |
| `packages/plain-text` | TS | Names and texts other people typed, made safe for an email or a page; imports nothing, so any package may use it |
| `packages/cache`, `packages/redis` | TS | Cached reads with tags and the broadcast between apps; shared rate limits |
| `packages/ui`, `packages/emails`, `packages/tiptap`, `packages/motion` | React | Shared components, email templates, rich text, scroll animations |

**Website editor.** `packages/store-editor` reaches data, saving, publishing, media and links only through an `EditorAdapter` and a set of capabilities each host turns on or off. The seller's host is `apps/dashboard/app/[locale]/(builder)/stores/[storeId]/editor`; the admin app has the others.

Commands: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and per package `pnpm --filter <name> <script>`. CI runs types, lint, unit tests and every database suite on each push (`.github/workflows/test.yml`). There is no E2E runner.

**Careful:** the `.env` files of the apps point at the production database, so a local `next dev` reads and writes live data. Tests are safe: they refuse any database but staging and a local `tallaby_test` ([`docs/ops/test-database.md`](docs/ops/test-database.md)).

## 3. Technology stack

| Area | Technology |
|---|---|
| Web framework | Next.js 16 App Router, React 19, Server Components, Server Actions, Cache Components, `proxy.ts` (replaces `middleware.ts`) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4, shadcn/ui; Liquid and scoped CSS in store sections |
| Data | Supabase Postgres (eu-central-1) through its transaction pooler, Drizzle ORM. Hand-written SQL migrations in `packages/db/migrations/`; what is applied where: [`docs/ops/migrations-log.md`](docs/ops/migrations-log.md) |
| Auth | Supabase Auth (email and password, Google). `auth_handoff_codes` carries a customer's session to a store's own domain |
| i18n | next-intl, Arabic default plus English. A store can offer more languages (F-144) |
| Payments | A seller's own Kashier, Paymob or EasyKash account, Tallaby Pay (EasyKash), InstaPay and wallet transfers with a photo of the payment, cash on delivery |
| Background work | `job_outbox` (saved with the order) and BullMQ on Redis ([`docs/ops/jobs-runbook.md`](docs/ops/jobs-runbook.md)) |
| Caching | Next's data cache through `@workspace/cache` ([`docs/caching-and-data-fetching.md`](docs/caching-and-data-fetching.md)) |
| Email, messages | Resend, WhatsApp (Meta or Twilio), web push |
| AI | Gemini first, Claude Haiku as a fallback, through `packages/ai` |
| Hosting | Coolify on Hetzner, behind Cloudflare. GitHub builds an image per app on each push to `main` |

## 4. Domain model

- **Account and tenant.** `sellers` (`sellers.id = users.id`) is the account: plan, wallet, trial, legal data. **`stores` is the tenant.** A seller can own several stores, up to the plan's limit (`packages/lib/src/plans`). Dashboard access: `apps/dashboard/lib/auth/require-seller.server.ts`.
- **Staff.** `store_staff` gives a person a role in one store. `packages/lib/src/staff` lists what each role may do.
- **Store identity.** `stores.subdomain`, `seller_subdomain_redirects`, `seller_custom_domains` (provider `cloudflare`, older rows `vercel`), `domain_orders` and `registered_domains` (domains bought in Tallaby).
- **Website.** `store_pages` and `store_design_systems` hold the drafts; publishing writes a snapshot to `store_site_revisions`, and visitors only see that. `templates` ship with the code, not the database.
- **Catalog.** Products belong to one store (`products.store_id`), with variants, translations, bundles, offers, size charts, costs (`product_costs`) and digital files.
- **Carts and orders.** `carts.store_id` is NULL for Souq. `packages/lib/src/orders/place-order.ts` is the only way a shopper's order is made. `orders.order_source` tells where an order came from.
- **Money.** The seller's **store wallet** is `seller_wallet` with the ledger `wallet_transactions` (written only by `postStoreWalletEntry`); customers have `user_wallets`; Tallaby Pay has its own `tallaby_pay_*` ledger. The three never mix.
- **Shipping.** `store_shipping_zones`, `store_shipping_rules`, `shipments` and carriers (Bosta), `seller_riders`.
- **Platform switches.** `platform_switches`, changed in Admin, turn features on without a deploy (`packages/lib/src/stores/platform-switches.lib.ts`).

## 5. Request routing

`apps/ecommerce/proxy.ts` decides by host:

1. **A store's subdomain or own domain** is rewritten to `/{locale}/storefront/{subdomain}/…`. With an active own domain, the subdomain redirects there.
2. **`account.`, `preview.` and `souq.`** serve only their own pages (`lib/platform-site-routing.ts`, `lib/souq-routing.ts`).
3. **An unknown host** is looked up as a custom domain, else 404.

The store always comes from the request's host, never from an id the browser sends.

## 6. Sections and themes

Every new section is a Liquid kit section (CLAUDE.md rule 17). See [`docs/section-rules.md`](docs/section-rules.md), [`docs/template-rules.md`](docs/template-rules.md) and [`docs/website-builder.md`](docs/website-builder.md). The builder's reference project is Valorcy, read-only (rule 11).

## 7. Authentication and tenant isolation

- Server code connects as the database owner through Drizzle, which bypasses row security, so **every query must filter by the session's seller and the store**.
- Every exported function in a `"use server"` file can be called by anyone, with any input. Start with `requireSeller`, `requireStore`, `requireStoreAccess` (staff) or `requireOrdersSeller`.
- New server-only tables enable row security with no policies.
- The service-role key is used only in server code. Integration secrets are encrypted in the application.
- A roles check reads `users.role`, never the sign-in data, which a user can edit.
- Previews use signed, short-lived tokens with `no-store` and `noindex`.

## 8. Pricing and fees

Plans, the order fee, top-ups and the trial are in code, in EGP: `packages/lib/src/plans`, `packages/lib/src/billing/egp-prices.lib.ts` and `packages/lib/src/orders/platform-fee.lib.ts`. The decisions behind them: [`docs/plans/egp-pricing.md`](docs/plans/egp-pricing.md) and [`docs/seller-top-up-rules.md`](docs/seller-top-up-rules.md).

- Free pays a flat fee per order from the store wallet; paid plans pay none. No percentage of a sale, ever.
- The fee is taken when the order is created. An order that looks fake is held and pays only if it is delivered (`orders/fee-hold.server.ts`).
- AI actions cost points, refilled every week by plan ([`docs/ai.md`](docs/ai.md)).

## 9. Fulfillment boundaries

Fulfillment is optional. A seller's request writes only `requested_*`; only an admin's activation sets `active_*`. A missing row means the seller handles everything ([`docs/fulfillment.md`](docs/fulfillment.md)).

## 10. Architectural constraints

1. Never run `drizzle-kit generate`. Write migrations by hand, idempotent, and mirror them in `schema.ts`.
2. Checkout, wallets, shipping and fulfillment keep their behaviour unless a change is approved.
3. Each app is its own process with its own cache. Use `@workspace/cache` tags and the broadcast, never path purges across all stores.
4. Carts, orders, wallets, drafts and secrets are never cached.
5. One connection carries one query at a time (`packages/db/src/drizzle/one-query-per-connection.ts`): without it the pooler loses or mixes up answers, which took every store down on 2026-12-28.
6. Don't add to `apps/dashboard/actions/products.ts`. Use feature files.
7. Arabic is the default locale. Every new string goes in both `ar.json` and `en.json`.
8. Before writing Next.js code, read `node_modules/next/dist/docs/`, as each app's `AGENTS.md` says.
