# Freelancers: freelancers.tallaby.com (F-182)

Date: 2026-12-27. Status: approved by the owner on 2026-12-27.

"Owner" marks what the owner decided. "Call" marks a choice made in this document that the owner can change; the main ones are listed in §17. A second reviewer checked this design against the code on 2026-12-27.

## 1. What this is and why

Sellers need people: someone to run ads, shoot products, build a landing page, answer messages. Tallaby gives them a list of freelancers they can trust and contact on WhatsApp in one tap. Freelancers get a free place to show their services to Tallaby's sellers.

There are three parts:

1. **freelancers.tallaby.com**: freelancers sign up, build a profile, add services and past work, and see how they perform.
2. **Seller dashboard**: a Freelancers page with every approved service, top rated first, a page per service and a page per freelancer.
3. **Admin**: the owner approves each service before sellers see it.

The model is EasyOrders (`freelancers.easyorders.ai` and its Services page for sellers). We take the structure, not the design or the words.

## 2. Goals, non-goals, and what would make it fail

**Goals**
- A freelancer can go from sign-up to a service waiting for review in one sitting.
- A seller can go from the menu to an open WhatsApp chat in three taps.
- The owner can approve or reject a service from one Admin page.
- "Top rated" is hard to fake.

**Not at launch**
- Paid plans, paid ads, Billing and Ads pages (owner: all free at launch).
- Public freelancer pages, or anything for Google (owner: sellers only).
- Chat, orders, payments or fees between sellers and freelancers inside Tallaby.
- Changing the account email from the freelancer dashboard (call: the same email may also be a seller's login).

**It fails if**
- A freelancer sign-up creates a seller, a store, a store wallet or a trial.
- A service, or an edit to one, reaches sellers before Admin approves it.
- A freelancer's number appears in a page before the seller taps a contact button.
- A bug in the freelancers app can take down tallaby.com or the seller dashboard.
- Invented numbers appear anywhere (EasyOrders shows totals on its login page; we show none until they are real and worth showing).

## 3. Approaches

**Where the app lives**

| Way | For | Against |
| --- | --- | --- |
| **Its own app, `apps/freelancers`** (owner picked) | Own deploy. A bug stays inside it. Private pages don't mix with the public site. | One-time setup on Coolify and GitHub, and some server memory (similar apps use 130 to 225 MB) |
| Inside `apps/marketing` | No new deploy | Every change rebuilds tallaby.com, and signed-in pages mix with public ones |
| Inside `apps/dashboard` | Its design parts are there | It sends accounts without a store to create one, so the sellers' sign-in would have to change |

**Where the data lives**

| Way | For | Against |
| --- | --- | --- |
| **New tables** (call) | One clean model: a freelancer has many services | Media Buyers code is replaced, not extended |
| Extend `media_buyers` | Reuses its table | It holds one profile per person with ad-only fields, has no services, and has 0 rows, so there is nothing to keep |

## 4. Constraints

- `CLAUDE.md` rules 3 to 10, 13 to 15, 19 and 21 to 24.
- Next.js 16.5.1: read `node_modules/next/dist/docs/` first. `proxy.ts` replaces `middleware.ts`.
- Server code bypasses row-level security, so every query takes the freelancer or seller id from the session, never from the client.
- Arabic is the default language (no prefix), English under `/en`. Light and dark. 360 px and 1440 px.
- The guard hook and the owner's approval apply to production migrations, pushes and deploys.

## 5. Accounts and sign-in

- Email and password, or Google. Confirmation email, forgot password, set a new password. Follow `apps/dashboard` (`login`, `signup`, `reset-password`, `actions/auth.ts`, `lib/auth/safe-next.lib`) and its shared rate limiters.
- Own callback route in the new app, modelled on `media-buyers-callback`: it exchanges the code for a session and redirects to a path from a fixed list. It never touches sellers, stores or wallets.
- A new Supabase account gets a `public.users` row and an empty customer wallet from existing database triggers, as every account does today. Nothing else is created.
- After the first sign-in, one short step: name, job title, country, WhatsApp. Saving it creates the `freelancers` row and opens the overview.
- **Shared session.** Auth cookies are set on `.tallaby.com`, so a signed-in seller who opens freelancers.tallaby.com is already signed in and only sees that short step. One person can be both. Signing out signs them out of both, and so does a password change. Settings says this in one line.
- The proxy checks only the session and sends signed-out visitors to `/login`. The signed-in layout sends people without a `freelancers` row (or with a deleted one) to `/welcome`, as the dashboard does for people without a store. Every page and action checks again on the server.
- The dashboard has rate limits on sign-up and resend only. The new app also needs them on login and password reset.

## 6. Data (migration `0223_freelancers.sql`)

All tables are server-only: RLS on, no policies. Mirror them in `schema.ts` and `relations.ts`.

**`freelancers`**, one per account
- `user_id` uuid PK → `auth.users` on delete cascade
- `display_name` (2–80), `photo_path`, `job_title` (≤80), `country` (2-letter code), `bio` (≤4000), `skills` text[] (≤15, each ≤30)
- `whatsapp` (`+` and 8–15 digits), and optional `phone`, `telegram`, `contact_email`
- `status` `active` | `paused`, `paused_by` `freelancer` | `admin`, `pause_reason`, `deleted_at`, timestamps
- A freelancer can end only their own pause, never one Admin set.
- Deleting a profile clears the personal data (name, photo, bio, skills, contact details), deletes the works and images, and marks the services deleted. The row stays with `deleted_at` and its pause. Coming back through `/welcome` reuses that row, so an Admin pause can't be escaped by deleting and signing up again.

**`freelancer_services`**
- `id`, `freelancer_id`, `title` (5–100), `category` (code list, §9), `description` (30–8000, plain text), `cover_path`, `gallery_paths` text[] (≤8)
- `price_from` numeric(10,2) null, `currency` (`EGP`, `SAR`, `AED`, `USD`), `is_visible`
- `status` `pending` | `approved` | `rejected`, `reject_reason` (≤500), `submitted_at`, `approved_at`, `reviewed_by`
- `pending_changes` jsonb null, `changes_submitted_at`, `changes_reject_reason` (§8)
- `last_decision` `approved` | `rejected` | `changes_approved` | `changes_rejected` | `taken_down`, and `last_decision_at`: what the email reads, because `status` alone can't tell an approved edit from a rejected one
- `rating_count`, `rating_sum`, `rating_score` (§10)
- `deleted_at`: a delete hides the service and keeps its history

**`freelancer_portfolio_items`**: `id`, `freelancer_id`, `title`, `link` (https only), `description` (≤2000), `cover_path`, `image_paths` text[] (≤8), `position`, `hidden_at`, `hidden_by`, timestamps

**`freelancer_events`**: one row per seller, per thing, per day
- `freelancer_id`, `service_id` null, `seller_id`, `kind` `view` | `contact`, `channel` null | `whatsapp` | `phone` | `telegram` | `email`, `day` (Cairo date), `created_at`
- A unique index across those fields with `ON CONFLICT DO NOTHING`, so refreshing a page never inflates a number
- It feeds the analytics **and** proves that a seller contacted a service, so its rows are never pruned

**`freelancer_ratings`**: `service_id`, `seller_id`, `store_id`, `stars` 1–5, `comment` (≤500), `hidden_at`, `hidden_by`, `hidden_reason`, timestamps. Unique on (`service_id`, `seller_id`).

When a seller account is purged, its events and ratings keep their numbers and lose the link to the seller (`ON DELETE SET NULL`), so scores don't jump.

**`freelancer_reports`**: like `media_buyer_reports`, with an optional `service_id`. One open report per seller and freelancer.

**Also in the migration**
- Public `freelancers` storage bucket: 5 MB, JPEG, PNG and WebP, no policies. The server signs each upload into `<userId>/<uuid>.<ext>`.
- Admin bell types `freelancer_service_submitted` and `freelancer_reported`, widened from the live constraint as `0215` does. Triggers never block a write.
- `freelancer` and `freelancers` added to `is_reserved_subdomain`, starting from the full list in `0200`, and to `RESERVED_SUBDOMAINS`. No store uses either name (checked on production, 2026-12-27).

**Risk and undo.** The migration only adds. Nothing live reads the new tables, so a problem leaves the current site as it is. Undo: drop the new tables and bucket, and restore the previous function and constraint. The empty `media_buyers` tables stay; dropping them would be a separate approval.

## 7. freelancers.tallaby.com, page by page

Menu: **Workspace** (Overview, Analytics, Profile, Services, Portfolio) and **Account** (Settings). No Ads or Billing entries, not even "coming soon" (call).

- **Login, sign-up:** split screen, form on one side, three short true lines about Tallaby on the other. Language and theme switches.
- **Overview:** profile views, service views, contacts, average rating, all for the last 30 days except the rating. A "finish your profile" checklist (photo, job title, bio, skills, WhatsApp, first service, first work) that disappears when done. Latest ratings. "Add a service" button.
- **Analytics:** 7, 30 or 90 days, each against the period before. Profile views, service views, contacts, contact rate (contacts ÷ service views). One line chart for views and one for contacts, contacts by channel, and a table per service.
- **Profile:** photo, name, job title, country, bio, skills, WhatsApp, and optional phone, Telegram and email. A live preview of the card sellers see. Changes go live at once (call); Admin can pause a freelancer.
- **Services:** list with status (in review, live, hidden, rejected with the reason, edit in review), "2 of 3 used", add, edit, show or hide, delete.
- **Service form:** title, category, description, cover, gallery, optional "starts from" price and currency, visible switch. A note says the team reviews it before sellers see it.
- **Portfolio:** up to 6 works: title, link, description, cover, more images. Live at once (call); Admin can hide one.
- **Settings:** set or change password, sign out other devices, language, theme, pause my profile, delete my freelancer profile. Deleting removes the freelancer's personal data and images (§6), never the account, because the account may also own a store. It asks for a typed confirmation.

A freelancer needs a photo and WhatsApp before sending the first service (call).

**Limits:** 3 services and 6 works (owner). Constants in one shared file, checked on the server under an advisory lock. Deleted services free their place. To stop someone from deleting a badly rated service and adding it again with a clean score, the freelancer's overall rating keeps counting ratings of deleted services, and Admin sees those ratings next to every service sent for review.

## 8. Review rules

1. A new service is `pending`. Sellers can't see it. The freelancer can still edit it.
2. **Approve:** it is live if it is visible and the freelancer is active.
3. **Reject** needs a reason. The freelancer sees it, edits and sends again.
4. **Editing a live service** (title, category, description, images) stores the edit in `pending_changes`. The approved version stays live until Admin decides (call; EasyOrders reviews every edit too). Admin sees old and new side by side. Approve replaces the live version; reject keeps it and shows the freelancer why.
5. Price, currency and visibility change at once, with no review (call).
6. Approve and reject act only on the version Admin was looking at. If the freelancer changed it in between, Admin gets "this changed, look again".
7. **Take down a live service:** Admin can reject an approved service at any time, with a reason. It leaves the seller pages at once. The freelancer can fix it and send it again (call).
8. One email per decision to the freelancer, through `apps/backend` and `sendOnce`. It goes to the account's login email (`contact_email` is optional), and it reads `last_decision` and `last_decision_at` from the row, never from the request.

## 9. Seller dashboard

- Menu item **Freelancers** (Arabic: **المستقلون**), with the "new" badge, in the place of Media Buyers. Store owners only (owner), as Media Buyers is today. Staff don't see it, and `requireSeller` refuses anyone without a seller account of their own.
- **What sellers can see:** a service that is approved, visible and not deleted, whose freelancer is active and not deleted, whose user account is not suspended (`users.is_suspended`), and with no pending account deletion (`seller_account_deletions`). One shared condition used by every seller query and by the contact route. It is computed on read, so a cancelled account deletion brings the services back with no change to that flow. A suspended *seller* account doesn't hide the freelancer by itself; Admin sees it on the freelancer's card and decides (call).
- **`/freelancers`:** search, categories with counts, sort (top rated by default, or newest), cards (cover, category, title, freelancer's photo and name, rating and count, "starts from" price), "load more". A "Work as a freelancer" link to the new site.
- **`/freelancers/services/[id]`:** gallery, title, rating, description, price, **WhatsApp** as the main button, other contact ways as small icons, freelancer card, ratings, "rate this service", report, similar services.
- **`/freelancers/[id]`:** photo, name, job title, country, member since, rating across services, about, skills, services, portfolio, contact.

Categories (call): ads and media buying, marketing, landing pages, store setup, development, design, product photos, video, UGC, page moderation, business advice, accounting. Fixed keys in code, names in `ar.json` and `en.json`.

**Contact**
- Numbers and emails are never in the page. Pages only say which ways exist.
- A contact button is a small form that posts to a route handler and opens a new tab. The server checks the seller's session, that the freelancer is active and the service live, records the event, then redirects to `wa.me`, `tel:`, `t.me` or `mailto:`. A post avoids link prefetching and requests from other sites. For `tel:` and `mailto:` a server action returns the address instead, if redirects don't open the app on phones.
- WhatsApp opens with a ready message naming the service, in the seller's language. The seller can edit it before sending.
- If saving the event fails, WhatsApp still opens, and the error is logged.

**Ratings**
- A seller can rate a service when both are true (owner): they tapped WhatsApp on **that service**, and they have published a store at least once (`stores.first_published_at`, store not deleted). On 2026-12-27 that is 305 of 699 sellers. Anyone else sees one line that says what is missing.
- One rating per seller per service; they can change or delete it.
- A freelancer can't rate their own service with the same account.
- A rating shows the store's name. The form sends an explicit `storeId`, which must be a published store of the session's seller.

## 10. "Top rated"

A plain average would put one 5.0 above 4.9 from 600 sellers. So every service starts with five imaginary ratings of 3.5:

`rating_score = (5 × 3.5 + rating_sum) ÷ (5 + rating_count)`

| Service | Score |
| --- | --- |
| 4.9 from 600 ratings | 4.89 |
| 5.0 from 20 ratings | 4.70 |
| 5.0 from 1 rating | 3.75 |
| No ratings yet | 3.50 |
| 2.0 from 5 ratings | 2.75 |

A new service sits below well-rated ones and above badly rated ones. Ties go to more ratings, then the newest approval. Adding, changing, hiding or deleting a rating recomputes the count, sum and score from the ratings table in the same transaction. Sellers see the real average and count, never the score.

## 11. Admin

One **Freelancers** entry in the Marketing group, in the place of Media buyers, with tabs. Permission: `canManageUsers`, as Media Buyers has today.

- **To review:** new services and edits, oldest first. Images, text, freelancer card, approve, reject with a reason.
- **Freelancers:** search, status, counts, contact details, whether they also sell, pause with a reason, resume, hide a work, take down a live service.
- **Ratings:** newest first, filter by stars, hide with a reason, show again. Each shows the store, how old the seller account is and how many orders it has, so a fake stands out.
- **Reports:** open and resolved.

The to-do page and the bell show new services and reports. Admin actions check the permission on the server. Every decision writes an `admin_audit_log` row with a target and a reason (Media Buyers never did; other Admin pages do). It needs no migration.

## 12. Replacing Media Buyers

The last step, in its own commit, so it can wait until there are services to show:

- Dashboard `/media-buyers` → `/freelancers?category=media_buying`.
- tallaby.com `/media-buyers` and `/en/media-buyers` → freelancers.tallaby.com, permanent redirects. The footer link becomes "Work as a freelancer". Sitemap and `llms.txt` updated.
- Media Buyers code is removed from the dashboard, marketing, Admin, backend and emails. Database tables and past migrations stay.
- The docs page `marketing/media-buyers` becomes `marketing/freelancers` in both languages, with a redirect and a new `docs-links.ts` entry. Then `docs:bundle`.
- The changelog entry is written the day sellers can see it.

Until this step, the new seller pages work by direct address and have no menu link, so the owner can try them first.

## 13. Build and launch order

Each step passes its checks and gets its own commit on `main`.

1. Migration, schema, reserved names, shared types and rules, with tests
2. Server functions for freelancers, services, portfolio, events, ratings and reports, with database tests
3. The new app: shell, sign-in, welcome step, settings
4. Profile, services, portfolio, uploads
5. Admin review, ratings, reports, bell, to-do, emails
6. Seller pages, contact, ratings (no menu link yet)
7. Overview and analytics
8. Dockerfile, image workflow, uptime check
9. Replace Media Buyers, open to sellers, docs, changelog

**What the owner does, once**
- Approves migration `0223` on production, before the code goes live
- Creates the Coolify app for `freelancers.tallaby.com` with its server settings
- Adds the GitHub settings: this app's own `FREELANCERS_NEXT_PUBLIC_*` variables (the ones without a prefix belong to Admin), the Coolify app id, and a Coolify deploy token as a secret
- Adds the new address to Supabase's allowed redirect addresses
- Says when to push and deploy

The exact values and clicks come in a short checklist with step 8. The wildcard DNS record should already cover the new address; that is checked at setup, not assumed.

## 14. Security

- Ids come from the session. Every freelancer query filters by `freelancer_id = session user`; every seller action uses `requireSeller`.
- Uploads: signed by the server, only into the caller's own folder, type and size checked in the browser, at signing and by the bucket. A save accepts only paths in the caller's folder.
- Text is shown as plain text. No HTML, no clickable links in descriptions. Portfolio links are https only and open with `rel="noopener noreferrer nofollow"`.
- Rate limits on sign-up, login, reset, upload, sending a service, contact, rating and report.
- The service-role key stays in server code. The whole site is `noindex` at launch.

## 15. Checks

- Unit tests: phone and link rules, limits, review transitions, rating score, who can rate.
- Database tests on `tallaby_test`: one freelancer can't read or change another's rows, limits hold under two parallel saves, a pending service or edit never reaches the seller queries, contact then rate, no rating without contact or without a published store, hiding a rating changes the score, deleting a profile doesn't lift an Admin pause, a suspended or closing account disappears from the seller queries, creating a freelancer profile creates no seller or store. The trigger that makes `public.users` rows is not in the repo's migrations, so tests insert that row themselves.
- Browser: Arabic and English, 360 and 1440 px, light and dark, console clean.
- `lint`, `typecheck` and `test` for every package touched, and for the apps that use a changed package.

## 16. Left to the builder

File layout inside the new app (rule 14's file split), chart parts, exact copy in both languages (`content-writer` skill), the look within the design rules in `docs/seller-dashboard-design.md` (Tallaby teal and amber), cleaning up replaced images, and how much of the dashboard's `seller-ui` is reused. Moving `seller-ui` into a shared package is out of scope.

## 17. Choices made here for the owner to check

1. Editing a live service keeps the old version live until the edit is approved. Price and show/hide change at once.
2. Profile and portfolio changes go live without approval. Admin can pause a freelancer or hide a work.
3. Admin can take down a live service. The freelancer can fix it and send it again.
4. No Ads or Billing entries in the menu until they exist.
5. WhatsApp is the main button. Phone, Telegram and email are optional extras, as on EasyOrders.
6. No email change in the freelancer settings, because the same account may own a store.
7. tallaby.com/media-buyers sends people to the freelancers sign-up page. There is no new marketing page.
8. The menu link for sellers comes last, so the first services can be approved before sellers look.
