# Media Buyers Directory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Sellers see a "Media Buyers" sidebar page of Admin-approved media-buyer profiles and contact them directly; media buyers sign in and manage their profile on tallaby.com/media-buyers.

**Architecture:** Server-only `media_buyers` + `media_buyer_reports` tables keyed by the Supabase auth user id (no role change, no seller created). Shared logic in `packages/lib/src/media-buyers`; three thin UIs (marketing, dashboard, admin) call it. Contact data is only read on the server and only for `approved` rows.

**Tech Stack:** Next.js 16.5.1 (read `node_modules/next/dist/docs/` first; `proxy.ts` replaces `middleware.ts`), Drizzle + hand-written SQL migrations, Supabase auth/storage, zod, next-intl-style JSON messages, vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-media-buyers-design.md`
**Reference feature with the same shape:** "Request a theme" (migration `0156_theme_requests.sql`, `packages/lib/src/theme-requests/*`, `packages/lib/src/admin/theme-requests-admin.server.ts`, `apps/admin/app/(dashboard)/theme-requests/*`, `packages/emails/emails/seller-theme-request.tsx`). Copy its patterns.

## Global Constraints
- CLAUDE.md rules 3, 5, 6, 8, 10, 13, 14, 16, 22, 23 apply. Main checkout, branch `main`, commit only your own files by path (never `git add -A`, `git commit -a`, stash, reset --hard).
- Migration `0215_media_buyers.sql`: hand-written, idempotent, additive; mirror in `packages/db/src/drizzle/schema.ts` and `relations.ts`; do NOT run `drizzle-kit generate`; do NOT apply to any database (production needs owner approval, rule 4/6).
- New server-only tables: RLS enabled, no policies.
- Arabic is the default locale; every dashboard/admin string in both `ar.json` and `en.json`; tallaby.com strings in `apps/marketing/messages/marketing/media-buyers.<locale>.json`. Arabic label for the feature: «ميديا بايرز». Brand: طلبي.
- Never trust ids from the client: the buyer's id and the seller's id come from the session only.
- Charge models: `fixed | percent | both`. Statuses: `pending | approved | rejected | paused`. Platforms: `meta | tiktok | google | snapchat | other`. Link keys: `whatsapp | facebook | instagram | tiktok | website | other`.
- Limits: display name 2–80, about 20–1000, years 0–50, reason ≤500, photo ≤2 MB JPEG/PNG/WebP, links https only and ≤300 chars.
- Checks to run per task: `pnpm --filter <pkg> typecheck`, `lint`, `test` for touched packages.

## Review Focus
- Unapproved, paused, rejected or deleted profiles never reach the seller list or leak email/phone (test the query).
- A user who is also a seller signs in as a buyer: no seller/store/wallet row is created or changed.
- Editing an approved profile's text/contact sends it back to review; editing only years/charge/platforms does not.
- Phone formats: `01012345678`, `+201012345678`, `+966501234567`, junk, empty; WhatsApp link accepts a number or a `wa.me` link, rejects other hosts.
- Double submit / double report: one profile per user, one open report per seller × buyer; rapid repeats are rate-limited.
- Photo path must start with the caller's own `<userId>/`; another user's path is rejected.

---

### Task 1: Database — migration, schema, relations
**Files:** Create `packages/db/migrations/0215_media_buyers.sql`; modify `packages/db/src/drizzle/schema.ts`, `relations.ts`.
**Produces:** tables `mediaBuyers`, `mediaBuyerReports` (Drizzle exports with those names); bucket `media-buyers`; admin bell types `media_buyer_submitted`, `media_buyer_reported`.
- [ ] Write the migration (idempotent, guarded): `media_buyers` (`user_id uuid PK → auth.users ON DELETE CASCADE`, `display_name`, `photo_path`, `years_experience int`, `about`, `charge_model`, `email`, `phone`, `links jsonb` object CHECK, `platforms text[]` ≤5, `status` default `pending`, `reject_reason`, `approved_at`, `reviewed_by` (SET NULL), `created_at`, `updated_at`; CHECKs for every limit above; partial index on `(status, approved_at DESC)`), `media_buyer_reports` (`id`, `seller_id → sellers CASCADE`, `buyer_user_id → media_buyers CASCADE`, `reason`, `status open|resolved`, `created_at`; unique partial index one open report per seller × buyer). RLS on, no policies.
- [ ] Storage bucket `media-buyers`: public, 2 MB, JPEG/PNG/WebP, no storage policies (as `0153`/`0156` do).
- [ ] Widen `admin_notifications_type_check` from its LIVE definition (copy the technique of `0173`/`0156`, guarded) with the two new types; AFTER INSERT trigger on `media_buyers` (when `status='pending'`) and AFTER UPDATE (status becomes `pending` from another status; dedupe key includes updated_at minute bucket so it never blocks), AFTER INSERT trigger on `media_buyer_reports`. Triggers never block a write (EXCEPTION WHEN OTHERS → NULL).
- [ ] Mirror in `schema.ts`/`relations.ts` (follow `themeRequests`).
- [ ] Verify: `pnpm --filter @workspace/db typecheck`. If `TEST_DATABASE_URL` is set run the SQL twice to prove idempotency; otherwise state it was not run. Commit by path.

### Task 2: Shared library `@workspace/lib/media-buyers`
**Files:** Create `packages/lib/src/media-buyers/{index.ts,server.ts,media-buyers.lib.ts,media-buyers.server.ts,media-buyers.lib.test.ts}` and `packages/lib/src/admin/media-buyers-admin.server.ts`; add package exports like `theme-requests` has.
**Interfaces (Produces):**
- `media-buyers.lib.ts`: consts above; `mediaBuyerProfileInputSchema` (zod: displayName, photoPath|null, yearsExperience, about, chargeModel, email, phone, links, platforms); `normalizeContactPhone(raw: string): string | null` (Egyptian `01…` → `+20…`, accepts `+` and 8–15 digits); `whatsappUrl(link: string | null, phone: string): string`; `needsReReview(prev, next): boolean` (true when displayName, photoPath, about, email, phone or links changed); `parseMediaBuyerFilters(sp: Record<string,string|string[]|undefined>): MediaBuyerFilters` (`chargeModel?`, `minYears?`, `platform?`, `page`); types `MediaBuyerCard`, `OwnMediaBuyerProfile`.
- `media-buyers.server.ts` (all take ids from the caller's session, never from input): `getOwnMediaBuyerProfile(userId)`, `saveOwnMediaBuyerProfile(userId, sessionEmailConfirmed: boolean, input)` → `{status}` (first save → `pending`; `needsReReview` → `pending` unless `paused`; else keeps status), `setOwnMediaBuyerPaused(userId, paused)`, `deleteOwnMediaBuyerProfile(userId)`, `createMediaBuyerPhotoUploadUrl(userId, contentType)` (signed upload into `<userId>/<uuid>.<ext>`), `listApprovedMediaBuyers(filters)` → `{cards: MediaBuyerCard[]; hasMore}` (page size 24, only `status='approved'`), `reportMediaBuyer(sellerId, buyerUserId, reason)` (one open report per pair, idempotent).
- `admin/media-buyers-admin.server.ts`: `listMediaBuyersAdmin(status?)`, `setMediaBuyerStatus(adminUserId, userId, 'approved'|'rejected'|'paused', reason?)` (reject needs a reason; writes `approved_at`, `reviewed_by`), `listMediaBuyerReports()`, `resolveMediaBuyerReport(adminUserId, reportId)`.
- [ ] TDD the `.lib.ts` functions with vitest (phone table in Review Focus, `whatsappUrl` host check, `needsReReview`, filter parsing, schema limits). Run, see fail, implement, see pass.
- [ ] Implement the server files with Drizzle; DB integration tests only when `TEST_DATABASE_URL` is set: list returns only approved; a paused/pending/rejected row never appears; duplicate report is a no-op; foreign `photoPath` rejected.
- [ ] `pnpm --filter @workspace/lib typecheck lint test`; commit by path.

### Task 3: Marketing site — tallaby.com/media-buyers
**Files:** Create `apps/marketing/app/[locale]/(marketing)/(site)/media-buyers/page.tsx` plus `media-buyers.server.ts` (actions), `media-buyers-form.client.tsx`, `media-buyers.dto.ts`; `apps/marketing/messages/marketing/media-buyers.{ar,en}.json` (register like other groups, see `docs/marketing-site-rules.md`); sitemap entry and header/footer link only if the site pattern lists comparable pages.
**Consumes:** Task 2 server functions.
- [ ] Page: hero explaining the program in short plain words (content-writer skill; very short everyday words), 3 benefit points, sign-in (Supabase Google/email like `signup-dialog.client.tsx` but its own callback that NEVER calls `completeSignup` and never creates a seller; reuse `app/api/auth/*` patterns, return to `/media-buyers`), then the profile form (all fields, photo upload via signed URL, charge-type radio, platform chips, link inputs), status banner (pending / approved / rejected + reason / paused), save, pause/resume, delete profile.
- [ ] Server actions: user id from the Supabase session only; rate-limit with `createRateLimiter`; zod validation; map errors to message keys; email must be a confirmed session email.
- [ ] Page is indexable but contains no buyer data; `noindex` on the signed-in form state is not needed. Add metadata and ar/en strings.
- [ ] Verify typecheck/lint/test for `marketing`; if the dev server can run, load the page in both locales; commit by path.

### Task 4: Seller dashboard — Media Buyers page
**Files:** Create `apps/dashboard/app/[locale]/(main)/media-buyers/{page.tsx,media-buyers.data.tsx,media-buyers.server.ts,media-buyers.client.tsx,media-buyers.dto.ts}`; modify `apps/dashboard/components/layout/dashboard-routes.lib.ts`, the sidebar/command-palette/bottom-nav lists as the existing apps/marketing items are wired, `apps/dashboard/messages/{ar,en}.json`, `packages/lib/src/docs/docs-links.ts`.
**Consumes:** `listApprovedMediaBuyers`, `parseMediaBuyerFilters`, `whatsappUrl`, `reportMediaBuyer`.
- [ ] Sidebar item "Media Buyers" / «ميديا بايرز» (follow how a recent top-level item such as Apps was added; make sure the route-lists tests in `dashboard-routes`, `command-palette-pages`, `bottom-nav` still pass and include the new page).
- [ ] Page (server component, seller session required, filters in the URL): card grid (photo, name, years, charge-type badge, platform chips, about excerpt, contact buttons WhatsApp / call / email / social icons), filters (charge type, min years, platform), empty state, "Load more". Report dialog (reason ≤500) calls a server action with the seller id from the session. Visible note: "Tallaby is not part of the deal. Check the buyer before you pay."
- [ ] Docs link entry pointing at the docs page created in Task 6 (key name follows existing entries).
- [ ] Verify typecheck/lint/test for `dashboard`; commit by path.

### Task 5: Admin — review media buyers
**Files:** Create `apps/admin/app/(dashboard)/media-buyers/{page.tsx,media-buyers.data.ts,media-buyers.server.ts,media-buyers-actions.client.tsx}`, `packages/emails/emails/media-buyer-reviewed.tsx`; modify the Admin sidebar and the admin bell renderer for the two new bell types (find where `theme_requested` is rendered), admin messages.
**Consumes:** `listMediaBuyersAdmin`, `setMediaBuyerStatus`, `listMediaBuyerReports`, `resolveMediaBuyerReport`.
- [ ] Page with status tabs (pending first, with count in the sidebar like theme requests), each row shows the full profile and photo; Approve / Reject (reason required) / Pause buttons; Reports tab with Resolve and "Pause this buyer".
- [ ] After approve/reject the buyer gets one email (ar + en body, link back to tallaby.com/media-buyers) sent through the existing email sender; a send failure never blocks the status change.
- [ ] Bell items open this page. Verify typecheck/lint/test for `admin` and `emails`; commit by path.

### Task 6: Docs, roadmap, rules text
**Files:** `apps/marketing/content/docs/{ar,en}/<section>/media-buyers.md` (pick the section and format from `docs/superpowers/specs/2026-12-03-docs-site-design.md`, short answer-first), `packages/lib/src/docs/docs-bundle.generated.json` (run `pnpm --filter @workspace/lib docs:bundle`), `ROADMAP.md` (F-151 feature, tasks checklist, Status `[Built, not deployed]`, §7 log entry incl. migration 0215 not applied), `CLAUDE.md` rule 6 (next free number `0216`; one-line `0215` note: not applied anywhere, additive, apply BEFORE deploying the code that reads it).
- [ ] No changelog entry yet (rule 24: written the day it goes live; list in ROADMAP Status "changelog on go-live").
- [ ] Run docs tests (`pnpm --filter @workspace/lib test`, `pnpm --filter marketing test`); commit by path.

### Final: whole-branch checks
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test` at the root; review the full diff (`git diff <base>..HEAD`) against the Review Focus list; report what was and wasn't verified (no browser E2E unless the dev server ran).

## Self-review
Spec coverage: data/RLS/bucket/bells (T1), schemas/limits/phone/WhatsApp/review rules/report (T2), public sign-in + form + status + pause (T3), sidebar + cards + filters + contact + report + notice (T4), Admin approve/reject/pause/reports + email + bell (T5), docs + roadmap + rules (T6); changelog deferred by rule 24. Names are consistent across tasks (`listApprovedMediaBuyers`, `setMediaBuyerStatus`, `whatsappUrl`).
