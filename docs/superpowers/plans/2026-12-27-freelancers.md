# Freelancers (F-182) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build freelancers.tallaby.com, the seller dashboard's Freelancers pages and the Admin review, and replace Media Buyers with them.

**Architecture:** New server-only tables (migration `0223`) read and written only through `@workspace/lib/freelancers` and `@workspace/lib/admin/server`. A new Next.js app `apps/freelancers` for freelancers, new pages in `apps/dashboard` for sellers and in `apps/admin` for the owner. Emails go through `apps/backend`.

**Tech Stack:** Next.js 16.5.1 (`cacheComponents`), React 19, Tailwind 4, next-intl 4, Drizzle 0.45.1, Supabase Auth and Storage, zod 4, vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-freelancers-design.md` (approved by the owner on 2026-12-27)

**Execution:** native, in the main worktree on `main`. The owner said to start building right after this plan, with no push or deploy.

## Global Constraints

- Work on `main` only. Commit by path, only our own files. No push, no deploy, no production migration.
- `ROADMAP.md` holds another session's uncommitted changes: don't commit it while it does.
- Ids come from the session, never from the client. Every query filters by the session's freelancer or seller.
- Limits: 3 services, 6 works per freelancer. Bucket `freelancers`: 5 MB, JPEG, PNG, WebP.
- Text caps: name 2–80, job title ≤80, bio ≤4000, skills ≤15 of ≤30, service title 5–100, service description 30–8000, gallery ≤8, reject reason 3–500, work description ≤2000, rating comment ≤500, report reason ≤500.
- Categories, in this order: `media_buying`, `marketing`, `landing_pages`, `store_setup`, `development`, `design`, `product_photos`, `video`, `ugc`, `page_moderation`, `business_advice`, `accounting`.
- Currencies: `EGP`, `SAR`, `AED`, `USD`.
- `rating_score = (5 × 3.5 + rating_sum) ÷ (5 + rating_count)`.
- A rating needs a WhatsApp contact on that service **and** a store with `first_published_at` set and `deleted_at` null.
- Contact details never reach a seller page. Pages get only the list of channels that exist.
- Arabic default without prefix, English under `/en`. Every string in both languages. Short everyday words.
- Every page `noindex`. No invented numbers. No Ads or Billing entries.
- Design tokens only (`--s-*`), light and dark, 360 px and 1440 px.

## Review Focus

1. **Arabic digits, spaces and `00` in a WhatsApp number** (`٠١٠ ١٢٣٤ ٥٦٧٨`): saved as `+201012345678`. Test in Task 1.
2. **A double tap on "Send for review"**: one service, not two. The form makes the id; saving the same id twice updates it. Test in Task 2.
3. **Searching for `%` or `_`**: matches the character, not everything. Test in Task 3.
4. **A seller account that is purged after contacting and rating**: the score stays and the delete doesn't fail on the unique index. Test in Task 3.
5. **A freelancer who deletes their profile and comes back**: old services stay gone, an Admin pause stays. Test in Task 2.

---

### Task 1: Tables, shared rules, reserved names

**Files:**
- Create: `packages/db/migrations/0223_freelancers.sql`, `packages/lib/src/freelancers/freelancers.lib.ts`, `packages/lib/src/freelancers/index.ts`
- Modify: `packages/db/src/drizzle/schema.ts`, `packages/db/src/drizzle/relations.ts`, `packages/lib/package.json` (exports), `packages/lib/src/storefront/index.ts` (`RESERVED_SUBDOMAINS`), `packages/lib/src/storefront/platform-hosts.lib.ts` (`freelancersOrigin()`), `docs/ops/migrations-log.md`, `CLAUDE.md` rule 6
- Test: `packages/lib/src/freelancers/freelancers.lib.test.ts`, the existing storefront tests

**Interfaces, produced:**
- Tables `freelancers`, `freelancerServices`, `freelancerPortfolioItems`, `freelancerEvents`, `freelancerRatings`, `freelancerReports`, as in spec §6, plus `freelancer_services.version` (integer, starts at 1, up by one on each content change).
- An edit waits when `pending_changes` is set and `changes_reject_reason` is null. A rejected edit keeps both, so the freelancer's text isn't lost.
- `freelancer_events` is unique on `(seller_id, freelancer_id, coalesce(service_id, nil uuid), kind, coalesce(channel, ''), day)`. `seller_id` stays plain there, so two purged sellers (null) never collide.
- From `@workspace/lib/freelancers`: the constants above; `freelancerPhone(raw): string | null`; `telegramName(raw): string | null`; `ratingScore(count, sum): number`; `ratingAverage(count, sum): number | null` (one decimal); `buildFreelancerImagePath(userId, fileId, type)`, `isOwnFreelancerImagePath(userId, path)`, `freelancerImageProblem(file)`, `freelancerImageUrl(path)`; `contactUrl(channel, value, message): string`; schemas `freelancerWelcomeSchema`, `freelancerProfileSchema`, `freelancerServiceSchema`, `freelancerWorkSchema`, `freelancerRatingSchema`, `freelancerReasonSchema`; `serviceContentOf(value): ServiceContent` and `sameServiceContent(a, b): boolean`; `serviceState(row): "in_review" | "live" | "hidden" | "rejected" | "edit_in_review" | "edit_rejected"`.

- [ ] Write the unit tests: `freelancerPhone("٠١٠ ١٢٣٤ ٥٦٧٨") === "+201012345678"`, `freelancerPhone("0020 10 1234 5678") === "+201012345678"`, `freelancerPhone("abc") === null`; `telegramName("https://t.me/ahmed_ads") === "ahmed_ads"`; the five rows of spec §10 to two decimals; `ratingAverage(0, 0) === null`; image path of another user refused; `contactUrl("whatsapp", "+201012345678", "أهلاً & سلام")` keeps the message in one `text` parameter; a work link with `http:` or `javascript:` refused; every `serviceState`.
- [ ] Run them: they fail (no module).
- [ ] Write the lib. Run them: they pass.
- [ ] Write the migration from the patterns of `0215` (bell, bucket, RLS) and `0200` (reserved names, full list). Bell on: a service becoming `pending`, an edit starting to wait, a new report.
- [ ] Mirror it in `schema.ts` and `relations.ts`. Apply it twice to the local `tallaby_test`: both runs succeed. Compare the columns of the six tables with `schema.ts`.
- [ ] `pnpm --filter @workspace/lib typecheck` and the storefront tests pass. Commit.

### Task 2: Freelancer server functions

**Files:**
- Create: `packages/lib/src/freelancers/own.server.ts`, `packages/lib/src/freelancers/images.server.ts`, `packages/lib/src/freelancers/server.ts`
- Test: `packages/lib/src/freelancers/own.integration.test.ts`

**Interfaces, produced** (all take the session's `userId`; results are `{ success: true, … } | { success: false, error }`):
- `getOwnFreelancer(userId): Promise<OwnFreelancer | null>` (null when deleted), `createFreelancer(userId, input)`, `saveFreelancerProfile(userId, input)`, `setOwnFreelancerPaused(userId, paused)`, `deleteOwnFreelancer(userId)`
- `signFreelancerUpload(userId, { type, size }): { path, token }`
- `listOwnServices(userId): OwnService[]`, `getOwnService(userId, id)`, `saveOwnService(userId, id, input)`, `setOwnServiceVisible(userId, id, visible)`, `deleteOwnService(userId, id)`
- `listOwnWorks(userId)`, `getOwnWork(userId, id)`, `saveOwnWork(userId, id, input)`, `deleteOwnWork(userId, id)`
- Errors: `invalid_input`, `invalid_image`, `not_found`, `limit_reached`, `profile_incomplete` (no photo or WhatsApp), `paused_by_admin`

- [ ] Write the database tests: another freelancer can't read, change or delete a service or a work; two parallel saves with 2 services end with 3, not 4; the same id saved twice is one service; a fourth service is `limit_reached`, and works after a delete; no photo is `profile_incomplete`; editing a live service leaves its live title and fills `pending_changes`; a price change on a live service is live at once and needs no review; editing back to the live text clears the wait; editing a rejected one makes it `pending`; deleting the profile clears personal data, and after coming back the old services are gone and an Admin pause is still there; creating a profile adds no `sellers`, `stores` or store wallet row.
- [ ] Run them: they fail. Write the functions: one advisory lock per freelancer (`freelancers:<userId>`) around every write, images deleted only when no live or waiting text uses them. Run them: they pass. Commit.

### Task 3: Seller server functions

**Files:**
- Create: `packages/lib/src/freelancers/seller.server.ts`
- Test: `packages/lib/src/freelancers/seller.integration.test.ts`

**Interfaces, produced:**
- `listFreelancerServices({ q, category, sort: "top" | "new", page }): { cards: FreelancerServiceCard[]; hasMore }` (24 a page), `countFreelancerServices(q): Partial<Record<FreelancerCategory, number>>`
- `getFreelancerService(sellerId, serviceId): FreelancerServiceDetail | null`, `getFreelancerProfile(sellerId, freelancerId): FreelancerPublicProfile | null`
- `recordFreelancerView(sellerId, { freelancerId, serviceId })`
- `contactFreelancer(sellerId, { freelancerId, serviceId, channel, message }): { success: true, url } | { success: false, error: "not_found" }`
- `saveFreelancerRating(sellerId, { serviceId, storeId, stars, comment })` with errors `not_found`, `own_service`, `contact_first`, `publish_first`, `invalid_input`; `deleteFreelancerRating(sellerId, serviceId)`
- `reportFreelancer(sellerId, { freelancerId, serviceId, reason }): { success: true, created }`
- `recomputeServiceRating(tx, serviceId)`, used by Task 5 too
- `FreelancerServiceDetail.rateState`: `"can_rate" | "contact_first" | "publish_first" | "own_service"`; `channels`: the ways that exist, never their values

- [ ] Write the database tests: pending, rejected, hidden, deleted, paused, suspended (`users.is_suspended`) and closing (`seller_account_deletions` pending) are all absent from the list, the detail page and contact; a waiting edit never shows; order is 4.9 from 600, 5.0 from 1, no ratings, 2.0 from 5; `%` finds only a title with `%`; no returned object contains the phone, email or Telegram name; two views on one day count once; own views don't count; rating without contact is `contact_first`, without a published store `publish_first`, with another seller's store `invalid_input`; a phone tap doesn't unlock rating; a second rating replaces the first; deleting the seller keeps the score.
- [ ] Run, write, run, commit.

### Task 4: The new app: shell, sign-in, welcome, settings

**Files:**
- Create: `apps/freelancers/` (`package.json` on port 3005, configs, `proxy.ts`, `i18n/*`, `supabase/*`, `lib/auth/*`, `app/globals.css`, `app/[locale]/layout.tsx`, `(auth)/{login,signup,forgot-password,reset-password}`, `welcome`, `(workspace)/layout.tsx`, `(workspace)/settings`, `app/api/auth/callback/route.ts`, `components/ui/*`, `components/shell/*`, `messages/{ar,en}.json`)
- Test: `apps/freelancers/lib/auth/next-path.lib.test.ts`, `apps/freelancers/messages/messages.test.ts` (same keys in both languages)

**Interfaces, produced:**
- `requireFreelancer(): Promise<{ userId; email; freelancer: OwnFreelancer }>`: signed out → `/login`, no profile → `/welcome`
- `sessionUserId(): Promise<string | null>` for server actions
- `nextPath(value): string`: only `/`, `/welcome`, `/reset-password`; anything else is `/`
- UI parts with the dashboard's names and props where both exist: `PageHeader`, `Card`, `Button`, `Field`, `TextInput`, `TextArea`, `SelectInput`, `StatusBadge`, `EmptyState`, `Note`

- [ ] Tests first for `nextPath("//evil.com")`, `nextPath("https://evil.com")`, `nextPath("/reset-password")`, and equal message keys.
- [ ] Build it. Rate limits (`createSharedRateLimiter`): sign-up, login, reset, resend. The callback only exchanges the code. Settings: password, sign out other devices, language, theme, pause, delete with a typed word.
- [ ] `lint`, `typecheck`, `test`, `next build` pass; the pages open in both languages, themes and widths. Commit.

### Task 5: Profile, services, portfolio

**Files:**
- Create: `apps/freelancers/app/[locale]/(workspace)/{profile,services,services/[serviceId],portfolio,portfolio/[workId]}/*`, `apps/freelancers/components/image-upload.client.tsx`, `apps/freelancers/components/service-card.tsx`

- [ ] Forms use Task 2's functions through server actions that read the user from the session. `/services/new` and `/portfolio/new` create the id on the server and render the same form. Images upload to the signed address, with progress and a clear error for type and size. Unsaved text survives a failed save.
- [ ] Checks as in Task 4. Commit.

### Task 6: Admin review and emails

**Files:**
- Create: `packages/lib/src/admin/freelancers-admin.server.ts`, `apps/admin/app/(dashboard)/freelancers/*`, `packages/emails/src/FreelancerServiceReviewedEmail.tsx`, `apps/backend/src/lib/emails/freelancer-email.ts`
- Modify: Admin `todo.lib.ts`, `sidebar.config.ts`, `notification-bell.lib.ts`; lib `todo.lib.ts`, `todo.server.ts`, `admin.lib.ts` (audit actions), `emails/email-policy.lib.ts`, `orders/notify.ts`; backend `email-delivery.ts`, `routes/emails.ts`; `docs/email-inventory.md`
- Test: `packages/lib/src/admin/freelancers-admin.integration.test.ts`, `packages/emails/src/FreelancerServiceReviewedEmail.test.ts`, the existing Admin tests

**Interfaces, produced:**
- `listFreelancerReviews()`, `decideFreelancerService(adminId, { serviceId, version, approve, reason })` with errors `not_admin`, `not_found`, `changed`, `reason_required`; `takeDownFreelancerService(adminId, serviceId, reason)`
- `listFreelancersAdmin({ q, status, page })`, `setFreelancerPaused(adminId, userId, paused, reason)`, `setFreelancerWorkHidden(adminId, workId, hidden)`
- `listFreelancerRatingsAdmin({ stars, page })`, `setFreelancerRatingHidden(adminId, ratingId, hidden, reason)`, `listFreelancerReports()`, `resolveFreelancerReport(adminId, reportId)`
- `sendFreelancerServiceReviewedEmail(serviceId)` → backend `POST /freelancer-service-reviewed`
- To-do types `freelancer_service`, `freelancer_report`

- [ ] Database tests: a non-admin is refused; approving version 1 after an edit made version 2 is `changed`; approving an edit replaces the live text and rejecting keeps it; a take-down removes it from Task 3's list; hiding a rating changes the score and showing it restores it; Admin's pause can't be lifted by the freelancer; each decision writes one audit row.
- [ ] Build, checks, commit.

### Task 7: Seller pages

**Files:**
- Create: `apps/dashboard/app/[locale]/(main)/freelancers/{page.tsx,*.data.tsx,*.client.tsx,*.server.ts,services/[serviceId]/page.tsx,[freelancerId]/page.tsx}`, `apps/dashboard/app/api/freelancers/contact/route.ts`
- Modify: `apps/dashboard/messages/{ar,en}.json`
- Test: `apps/dashboard/app/api/freelancers/contact/route.test.ts`

- [ ] Route tests: signed out → 303 to `/login`; a channel outside the list → 400; WhatsApp → 303 to `https://wa.me/…`; if recording fails, still 303 to WhatsApp.
- [ ] WhatsApp and Telegram are POST forms that open a new tab. Phone and email use a server action that returns the address. No menu link yet.
- [ ] Checks, browser, commit.

### Task 8: Overview and analytics

**Files:**
- Create: `packages/lib/src/freelancers/stats.server.ts`, `apps/freelancers/app/[locale]/(workspace)/{page.tsx,analytics/*}`
- Test: `packages/lib/src/freelancers/stats.integration.test.ts`

**Interfaces, produced:** `getFreelancerOverview(userId)`, `getFreelancerAnalytics(userId, days: 7 | 30 | 90)` with this period, the one before, a full list of days (zeros included) and one row per service.

- [ ] Tests: days are Cairo days; the previous period doesn't overlap; no division by zero; only the freelancer's own rows. Load the `dataviz` skill before the charts. Checks, commit.

### Task 9: Image build and setup checklist

**Files:**
- Create: `apps/freelancers/Dockerfile`, `.github/workflows/freelancers-image.yml`, `docs/ops/freelancers-setup.md`
- Modify: `.github/workflows/uptime.yml`

- [ ] The workflow redeploys only when `COOLIFY_FREELANCERS_APP_UUID` is set. The uptime line is added commented out until the site is live, so it can't raise a false alarm. A standalone build starts and serves `/login`. Commit.

### Task 10: Replace Media Buyers

**Files:** every Media Buyers file found by `git grep -il "media.\?buyer" -- apps packages .claude docs`, except migrations, `schema.ts`, `relations.ts` and history logs.

- [ ] Menu link, command palette and route list in the dashboard; redirects in the dashboard (`/media-buyers` → `/freelancers?category=media_buying`) and marketing (`/media-buyers`, `/en/media-buyers` → `freelancersOrigin()`, permanent); footer, sitemap, `llms.txt`; Admin page, to-do types, bell; email and its route; docs page `marketing/freelancers` in both languages with a redirect, `docs-links.ts`, `docs:bundle`.
- [ ] The changelog entry is written the day it goes live (rule 24). Tests of every touched package. Commit.

### Task 11: Final checks

- [ ] `lint`, `typecheck`, `test` for every package touched and the apps that use them; the database tests; production builds of the apps touched.
- [ ] A fresh reviewer reads the whole diff against the spec. Fix what it finds, check again.
- [ ] `ROADMAP.md` F-182 section, checklist and log. Report.
