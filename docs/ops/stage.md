# Running on Tallaby Stage

A Supabase project of its own for testing, with production's structure and none of its sellers, customers or orders. The apps run on your computer.

## Once

1. Install the PostgreSQL 17 command line tools: `winget install --id PostgreSQL.PostgreSQL.17 --exact`.
2. `node scripts/stage/env.mjs` makes `.env.stage` (ignored by git).
3. Fill in the four values at the top of `.env.stage`. Each has a comment saying where to find it.
4. `node packages/db/scripts/stage-setup.mjs` builds the database, then clear `PROD_DATABASE_URL`.

   **Never point `pg_dump` at production through a pooler.** It sets an empty `search_path` on the connection, the pooler passes that connection to the live apps, and they find no tables. This happened on 2027-01-01 (about eleven minutes). The script takes only production's Direct connection (`db.<project>.supabase.co`, IPv6).
5. In the Stage project's dashboard:
   - **Authentication > URL Configuration:** Site URL `http://localhost:3000`, and add `http://localhost:*/**` to the redirect URLs.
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

Use separate Vercel projects (or the Preview environment only), so no production value is ever shared. Never add `PROD_DATABASE_URL`.

- **Never build stage from `main` while it is ahead of production:** a push to `main` redeploys production (the image workflows). Use another branch.
- **`APP_ENV=development`** keeps a deployment out of search engines (`X-Robots-Tag: noindex, nofollow`). Unset or `production` changes nothing. It is read at build time, so redeploy after changing it.

- **The `stage` branch** is what Vercel builds: `git push origin main:stage`. In admin, backend, dashboard, ecommerce and shipping, `vercel.json` skips any project without `APP_ENV=development`, so a production-configured project never builds stage code.

**Every app:**

- `DATABASE_URL`: Stage's **Transaction pooler** string (port **6543**) on Vercel, not the Session one.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PROJECT_ID`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Stage's).
- The generated secrets from `.env.stage`, the same value in every project.
- `NEXT_PUBLIC_ROOT_DOMAIN`: the stage domain.
- `NEXT_PUBLIC_SITE_URL`: that app's own stage address.
- `ECOMMERCE_URL`, `DASHBOARD_URL`, `ADMIN_URL`, `MARKETING_URL`, `FRONTEND_URL`, `BACKEND_API_URL`, `NEXT_PUBLIC_DASHBOARD_URL`, `NEXT_PUBLIC_STOREFRONT_URL`: the stage addresses.

Anything else is optional; `apps/<app>/.env.example` lists it. Test keys only.

- **Store pages** need a wildcard domain (`*.your-stage-domain`) on the ecommerce project; a `vercel.app` address can't serve them.
- **Crons** in `vercel.json` (admin, dashboard, ecommerce) run on a project's production deployment. They need `CRON_SECRET`, and they act on Stage data.
- **Supabase:** set Stage's Site URL and redirect URLs to the deployed addresses.

## New migrations

Apply to stage first (rule 6): `node packages/db/scripts/stage-setup.mjs --migrations` runs every file from `0232` on; they are idempotent.

## Rebuilding

The build refuses a database that has tables. Reset the Stage database in its dashboard, then run step 4 again with `PROD_DATABASE_URL` filled.

## What is not on stage

- No sellers, stores, products or admin accounts: sign up in the dashboard to make a test seller.
- Copied rows: categories, platform switches, exchange rates, and Talent's categories and settings.
- Payments, email, AI, Redis and custom domains are off unless you put **test** keys in `.env.stage`.
- Files in production's storage are not copied, so category pictures load from production's public addresses.
