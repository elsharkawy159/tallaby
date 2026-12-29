# Put talent.tallaby.com live

`apps/talent` (Tallaby Talent, ROADMAP.md F-189, first built as freelancers.tallaby.com in F-182) is an app of its own with its own image. Do this once, in this order.

## 1. Database, before the push

- `0223` is on production since 2026-12-27.
- `0226` reserves the name `talent`, so no store can take it. It needs the owner's approval, and a rolled-back dry run first. If a store already uses the name, it stops and changes nothing.
- `0227` adds the public addresses, categories and settings. It needs the owner's approval too, and must be applied **before** the push: the seller dashboard and Admin read its columns as soon as they deploy.
- `0228` adds clients and saved items. Same approval, after `0227` and **before** the push. Only the Talent site reads it.
- `0229` adds jobs, proposals and the refused texts. Same approval, after `0228` and **before** the push: the Talent site and Admin read its settings columns as soon as they deploy.
- `0230` adds chat, private files and notifications, with the private bucket `talent-files`. Same approval, after `0229` and **before** the push: the Talent site, Admin and the backend read its tables.
- `0231` adds service requests, quotes, projects and reviews. Same approval, after `0230` and **before** the push: the Talent site, the seller dashboard, Admin and the backend read its columns.

## 2. Supabase

Authentication › URL Configuration › Redirect URLs › add `https://talent.tallaby.com/**`. Without it the links in emails and Google sign-in open the wrong site. Google itself needs no change.

## 3. Push

One push of `main` is enough. Freelancers stays out of the seller menu until step 7.

The `talent-image` workflow builds `ghcr.io/elsharkawy159/tallaby-talent:main`. It uses the dashboard's three public values (`DASHBOARD_NEXT_PUBLIC_SUPABASE_URL`, `…_SUPABASE_ANON_KEY`, `…_ROOT_DOMAIN`), so there are no new ones to add. The redeploy step is skipped until step 5.

**Do step 4 straight after.** This push also puts the "Work as a freelancer" link in the tallaby.com footer, sends the old `/media-buyers` page to `talent.tallaby.com/join`, takes Media Buyers out of the seller menu and publishes the Freelancers help page. Until step 4 is done, talent.tallaby.com opens the storefront instead. Set the domain only after the storefront is deployed too: it must know that `talent` is not a store's name.

## 4. Coolify, right after the image is built

New app `tallaby-talent` in the "Tallaby" project, from the image above, port 3000. Copy the network and restart settings of `tallaby-dashboard`.

**Environment** (runtime), all with the same values as `tallaby-dashboard` (`REDIS_CACHE_URL` is `{{project.REDIS_CACHE_URL}}`):

| Name | For |
|---|---|
| `DATABASE_URL` | the database |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | sign-in |
| `NEXT_PUBLIC_ROOT_DOMAIN` | the shared session cookie |
| `SUPABASE_SERVICE_ROLE_KEY` | pictures and private files |
| `REDIS_CACHE_URL`, `REVALIDATE_SECRET` | shared limits on sign-in and uploads, and live chat when the site runs on more than one server |
| `BACKEND_API_URL`, `INTERNAL_API_SECRET` | emails about jobs and proposals; without both, none is sent |
| `TRUST_CLOUDFLARE_HEADERS` = `1` | the visitor's real address, for those limits |

The backend (`tallaby-backend`) sends the emails about unread messages and deletes unused files. It needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; it already uses both for product photos.

**Healthcheck:** type Container command, `node /app/healthcheck.mjs`, interval 5, timeout 5, retries 24, start period 10, then **Enable**.

**Storage:** a volume at `/app/apps/talent/.next/cache/images`, so resized pictures survive a deploy.

**Domain, last:** `https://talent.tallaby.com`. The `*` record in Cloudflare already points here, and an app's own domain wins over the storefront's catch-all. Until this is set, the address opens the storefront.

## 5. GitHub

Settings › Secrets and variables › Actions:

- variable `COOLIFY_TALENT_APP_UUID`: the app's id in Coolify
- secret `COOLIFY_TALENT_DEPLOY_TOKEN`: a Coolify token with Deploy + Read

From then on every push that touches the app redeploys it.

## 6. Check it

1. `https://talent.tallaby.com/api/health` answers `{"ok":true}`, and `https://talent.tallaby.com/join` opens without signing in.
2. Sign up with a new email, confirm it, and add a service with a picture.
3. Approve the service in **Admin › Freelancers**. The email arrives. The service now opens at its public address without signing in, and `/sitemap.xml` lists it.
4. With another email, choose "I want to hire" and save that service. It appears under Saved.
5. With the second email, write to the freelancer from the service's page. Keep both conversations open in two browsers: a reply shows within a second or two. If it takes about 5 seconds, `/api/stream` is held back by a proxy; chat still works, because the page then asks by itself. Send a phone number: it is refused. Send a PDF: it downloads. Leave a message unread for 10 minutes: the email arrives.
6. With the second email, tap "Request this service". As the freelancer, answer with a quote. Accept it, start the work, deliver a PDF, confirm it and leave a review. The emails arrive, and the review shows on the service's page.
7. Open `/freelancers` in a seller dashboard and tap WhatsApp. Then tap "Post a job" and "Message on Tallaby" on a service: both open talent.tallaby.com already signed in. After that, **Admin › Freelancers › Projects** and **Numbers** show the work from step 6.
8. Turn on the talent line in `.github/workflows/uptime.yml`.

At three live services the home page `/` changes by itself from the freelancers page to the marketplace. `/join` stays the link to share with freelancers.

## 7. Open it to sellers

When some services are approved, turn on the `talent_open` switch (a `platform_switches` row, like the others). Sellers then see Freelancers in their menu, within a minute.

The same day:

- **The Media Buyers announcement.** `apps/marketing/content/changelog/{ar,en}/media-buyers.md` invites people to a page that is gone. The owner decides: delete it, or leave it as history.
- **The Freelancers announcement.** Write its changelog entry (CLAUDE.md rule 24).

## Undo

Turn `talent_open` off to hide the menu link. Remove the domain in Coolify to close the site. The tables can stay.
