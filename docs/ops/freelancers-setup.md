# Put freelancers.tallaby.com live

`apps/freelancers` (ROADMAP.md F-182) is an app of its own with its own image. Do this once, in this order. The order matters: tallaby.com and the dashboard must not send people to the site before it answers.

## 1. Database, before any push

Apply migration `0223` on production, after the owner's OK. It only adds tables. The Admin, dashboard and backend code on `main` reads them, so it must be there **before** that code is deployed.

## 2. Supabase

Authentication › URL Configuration › Redirect URLs › add `https://freelancers.tallaby.com/**`. Without it the links in emails and Google sign-in open the wrong site. Google itself needs no change.

## 3. First push: everything before the switch

Push only up to `a24a46c53`, the commit before "Freelancers replaces Media Buyers" (`2942180e9`):

```bash
git push origin a24a46c53:main
```

Then wait until the storefront is deployed too: it must know that `freelancers` is not a store's name, or browsers can remember a wrong address for a day.

The `freelancers-image` workflow builds `ghcr.io/elsharkawy159/tallaby-freelancers:main`. It uses the dashboard's three public values (`DASHBOARD_NEXT_PUBLIC_SUPABASE_URL`, `…_SUPABASE_ANON_KEY`, `…_ROOT_DOMAIN`), so there are no new ones to add. The redeploy step is skipped until step 5.

Nothing changes for sellers yet. The new pages work by direct address (`/freelancers` in the dashboard).

Fixes made after the switch (picture limit, password message, pauses) come with the second push.

## 4. Coolify

New app `tallaby-freelancers` in the "Tallaby" project, from the image above, port 3000. Copy the network and restart settings of `tallaby-dashboard`.

**Environment** (runtime), all with the same values as `tallaby-dashboard` (`REDIS_CACHE_URL` is `{{project.REDIS_CACHE_URL}}`):

| Name | For |
|---|---|
| `DATABASE_URL` | the database |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | sign-in |
| `NEXT_PUBLIC_ROOT_DOMAIN` | the shared session cookie |
| `SUPABASE_SERVICE_ROLE_KEY` | picture uploads |
| `REDIS_CACHE_URL`, `REVALIDATE_SECRET` | shared limits on sign-in and uploads |
| `TRUST_CLOUDFLARE_HEADERS` = `1` | the visitor's real address, for those limits |

**Healthcheck:** type Container command, `node /app/healthcheck.mjs`, interval 5, timeout 5, retries 24, start period 10, then **Enable**.

**Storage:** a volume at `/app/apps/freelancers/.next/cache/images`, so resized pictures survive a deploy.

**Domain, last:** `https://freelancers.tallaby.com`. The `*` record in Cloudflare already points here, and an app's own domain wins over the storefront's catch-all. Until this is set, the address opens the storefront.

## 5. GitHub

Settings › Secrets and variables › Actions:

- variable `COOLIFY_FREELANCERS_APP_UUID`: the app's id in Coolify
- secret `COOLIFY_FREELANCERS_DEPLOY_TOKEN`: a Coolify token with Deploy + Read

From then on every push that touches the app redeploys it.

## 6. Check it

1. `https://freelancers.tallaby.com/api/health` answers `{"ok":true}`.
2. Sign up with a new email, confirm it, and add a service with a picture.
3. Approve the service in **Admin › Freelancers**. The email arrives.
4. Open **Freelancers** in a seller dashboard and tap WhatsApp.
5. Turn on the freelancers line in `.github/workflows/uptime.yml`.

## 7. Second push: sellers see it

When some services are approved, push the rest of `main`. Sellers get Freelancers in their menu, Media Buyers goes away, and tallaby.com links to the sign-up page.

Before this push:

- **The Media Buyers announcement.** `apps/marketing/content/changelog/{ar,en}/media-buyers.md` goes public with the first push, and it is true until this one. After this push it invites people to a page that is gone (its address opens the freelancer sign-up). The owner decides: delete it in this push, or leave it as history.
- **The Freelancers announcement.** Write its changelog entry, so it goes out the same day (CLAUDE.md rule 24).

## Undo

Remove the domain in Coolify. The new tables can stay. Sellers keep seeing the services, because those pages are in the dashboard.
