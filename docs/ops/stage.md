# Running on Tallaby Stage

A Supabase project of its own for testing, with production's structure and none of its sellers, customers or orders. The apps run on your computer.

## Once

1. Install the PostgreSQL 17 command line tools: `winget install --id PostgreSQL.PostgreSQL.17 --exact`.
2. `node scripts/stage/env.mjs` makes `.env.stage` (ignored by git).
3. Fill in the four values at the top of `.env.stage`. Each has a comment saying where to find it.
4. `node packages/db/scripts/stage-setup.mjs` builds the database, then clear `PROD_DATABASE_URL`.

   **Never point `pg_dump` at production through a pooler.** It sets an empty `search_path` on the connection, the pooler passes that connection to the live apps, and they find no tables. This happened on 2027-01-01 (about eleven minutes). The script takes only production's Direct connection (`db.<project>.supabase.co`, IPv6).
5. In the Stage project's dashboard:
   - **Authentication > URL Configuration:** add `http://localhost:*/**` to the redirect URLs (the Site URL is the deployed one, see below).
   - **Authentication > Providers:** set up Google only if you need to test it (production's client needs the Stage callback address added).

Stores open at `http://<store>.localhost:3000`. `http://localhost:3000` itself is a 404, as tallaby.com's pages are the marketing app.

## Every day

```powershell
pnpm dev:stage
```

Starts backend (4000), ecommerce (3000), dashboard (3002) and admin (3001). Name apps to choose (`pnpm dev:stage dashboard marketing`), or `all`. Ports: shipping 3003, marketing 3004, talent 3005, partners 3006, careers 3007, chat 3008.

`.env.stage` wins over the apps' own `.env` files. Whatever those files have and stage doesn't is set empty, and a production address anywhere in `.env.stage` stops the start.

After a stage run, the next plain `pnpm dev` may show stage data from Next's cache: delete `apps/<app>/.next/cache/fetch-cache`.

## Deploying stage on Vercel

Ten projects named `tallaby-dev-<app>` on the personal team build the `stage` branch: `git push origin main:stage`.

| Address | Project |
|---|---|
| `dev.tallaby.com`, `docs.dev.tallaby.com` | marketing |
| `account.dev.tallaby.com`, `*.dev.tallaby.com` (stores) | ecommerce |
| `dashboard.`, `admin.`, `partners.`, `talent.`, `careers.`, `chat.`, `shipping.dev.tallaby.com` | the app of that name |
| `api.dev.tallaby.com` | backend |

- **DNS:** Cloudflare hands `dev.tallaby.com` to Vercel with two NS records (`ns1`, `ns2.vercel-dns.com`). Nothing else on `tallaby.com` changed.
- **Variables:** addresses and `APP_ENV=development` are set on each project. The secrets are shared variables: `node scripts/stage/vercel-env.mjs` writes `.env.stage.vercel` (ignored by git); import it under Team Settings > Environment Variables and link it to the `tallaby-dev-*` projects only. Never link production-configured projects, and never add `PROD_DATABASE_URL`.
- **`APP_ENV=development`** sends `X-Robots-Tag: noindex, nofollow` on every page. It is read at build time.
- **Production stays out:** never push `main` for stage (a push to `main` redeploys production). In admin, backend, dashboard, ecommerce and shipping, `vercel.json` skips any project without `APP_ENV=development`.
- **Supabase:** set Stage's Site URL to `https://account.dev.tallaby.com` and add `https://*.dev.tallaby.com/**` to the redirect URLs.
- **Crons** run on Stage data and need `CRON_SECRET` (in the shared file).

## New migrations

Apply to stage first (rule 6): `node packages/db/scripts/stage-setup.mjs --migrations` runs every file from `0232` on; they are idempotent.

## Rebuilding

The build refuses a database that has tables. Reset the Stage database in its dashboard, then run step 4 again with `PROD_DATABASE_URL` filled.

## What is not on stage

- No sellers, stores, products or admin accounts: sign up in the dashboard to make a test seller.
- Copied rows: categories, platform switches, exchange rates, and Talent's categories and settings.
- Payments, email, AI, Redis and custom domains are off unless you put **test** keys in `.env.stage`.
- Files in production's storage are not copied, so category pictures load from production's public addresses.
