# Put careers.tallaby.com live

**Live since 2027-01-02:** steps 1 to 4 are done (`tallaby-careers`, `jukbrvwsqynnn8qhruyu5lwa`). Left: step 5 (until then, press Redeploy after each `careers-image` build), step 6, and step 7 from number 2 on, except 6, which is done.

`apps/careers` (Tallaby Careers, ROADMAP.md F-203) is an app of its own with its own image. Do this once, in this order.

## 1. Database, before the push

Run `0244_careers.sql`, then `0245_careers_interviews.sql`, then `0246_careers_messages.sql`, on production, after the owner's OK and a rolled-back dry run. They add the `hr_*` tables and the private bucket `careers`, and reserve the name `careers`. They change no existing data. First check that no store already has the address `careers`.

They must be there **before** the backend is deployed: the backend's email loop reads `hr_emails` every minute.

## 2. Supabase

Nothing to add. The team signs in with email and password on the site itself, and no email links back to it.

## 3. Push

One push of `main`. The `careers-image` workflow builds `ghcr.io/elsharkawy159/tallaby-careers:main` with the dashboard's three public values. The redeploy step is skipped until step 5.

Deploy the storefront too: it must know that `careers` is not a store's name.

## 4. Coolify, right after the image is built

New app `tallaby-careers` in the "Tallaby" project, from the image above, port 3000. Copy the network and restart settings of `tallaby-dashboard`.

**Environment** (runtime), all with the same values as `tallaby-dashboard` (`REDIS_CACHE_URL` is `{{project.REDIS_CACHE_URL}}`):

| Name | For |
|---|---|
| `DATABASE_URL` | the database |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the team's sign-in |
| `NEXT_PUBLIC_ROOT_DOMAIN` | the shared session cookie and the site's own address |
| `SUPABASE_SERVICE_ROLE_KEY` | CVs and other private files |
| `REDIS_CACHE_URL`, `REVALIDATE_SECRET` | shared limits on applying, uploads, codes and sign-in |
| `BACKEND_API_URL`, `INTERNAL_API_SECRET` | the emailed code; without both, applicants can't open their applications |
| `TRUST_CLOUDFLARE_HEADERS` = `1` | the visitor's real address, for those limits |

The backend sends "we got your application" and deletes files nobody sent. It needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, which it already has.

**Healthcheck:** type Container command, `node /app/healthcheck.mjs`, interval 5, timeout 5, retries 24, start period 10, then **Enable**.

**Storage:** a volume at `/app/apps/careers/.next/cache/images`.

**Domain, last:** `https://careers.tallaby.com`. The `*` record in Cloudflare already points here. Until this is set, the address opens the storefront.

## 5. GitHub

Settings › Secrets and variables › Actions:

- variable `COOLIFY_CAREERS_APP_UUID`: the app's id in Coolify
- secret `COOLIFY_CAREERS_DEPLOY_TOKEN`: a Coolify token with Deploy + Read

## 6. The first roles

Every Tallaby admin can open **Team & roles**, and nothing about applicants. Give yourself **HR manager** there to make jobs and read applications. Each person needs a Tallaby account first.

## 7. Check it

1. `/api/health` answers `{"ok":true}`, and `/` and `/jobs` open without signing in.
2. Make a job, publish it, and apply with your own email and a PDF. The confirmation email arrives within two minutes.
3. Open **My applications** with the emailed code, then delete your data there.
4. Sign in as a person without a role: the site says there is no access.
5. Check one job with Google's Rich Results Test.
6. Turn on the careers line in `.github/workflows/uptime.yml`.

Then change the job list on `tallaby.com/careers` (written by hand in `messages/marketing`) to send people to careers.tallaby.com, so there is one list of jobs.

## Undo

Remove the domain in Coolify to close the site. The tables can stay: only this app and the email loop read them.
