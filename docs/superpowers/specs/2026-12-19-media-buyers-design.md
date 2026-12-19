# Media Buyers directory (ROADMAP.md F-149) — design

Owner request 2026-12-19. Approved in conversation the same day (option A: contact only).

## Intent
Sellers want ad help. Media buyers (people who run paid ads) want clients. Tallaby lists vetted media buyers in the seller dashboard; the seller contacts one directly and the deal happens outside Tallaby. This is also the planned replacement for the hidden paid-ads page (F-65a).

## Goals
- A "Media Buyers" item in the seller sidebar that opens a list of approved profiles with filters and contact buttons.
- A public page `tallaby.com/media-buyers` where a media buyer signs in and fills one simple profile form, then edits or pauses it later.
- Admin approves each profile before sellers can see it.

## Non-goals / anti-goals
- No in-app chat, deal requests, payments, fees, ratings or reviews (maybe later).
- Signing in as a media buyer must never create a seller, store, wallet or trial.
- No contact details leak to anonymous visitors, search engines or unapproved profiles.

## Approaches
1. **Separate profile tables on the existing sign-in (chosen).** `media_buyers` row keyed by the auth user id; profile form on the marketing site. No change to roles or the dashboard's seller assumption.
2. New `media_buyer` account type plus a mini-dashboard: needs enum change, route guards, a second app surface. Rejected: much larger for the same result.
3. No sign-in, Admin adds profiles by hand. Rejected: buyers must add their own.

## Design
- **Data (migration `0215`, additive, idempotent):** server-only `media_buyers` (user_id PK → auth.users CASCADE; display_name, photo_path, years_experience 0–50, about ≤1000, charge_model `fixed|percent|both`, email, phone, links jsonb object (whatsapp, facebook, instagram, tiktok, website, other), platforms text[] (`meta|tiktok|google|snapchat|other`), status `pending|approved|rejected|paused`, reject_reason, approved_at, timestamps) and `media_buyer_reports` (seller × buyer, one open report per pair, reason ≤500). RLS on, no policies. Public `media-buyers` storage bucket with no policies (signed uploads into `<userId>/`, 2 MB, JPEG/PNG/WebP). Admin bell type `media_buyer_submitted` (check widened from live definition, guarded) with an AFTER INSERT/UPDATE trigger when a profile becomes `pending`; `media_buyer_reported` likewise.
- **Marketing site:** `/[locale]/media-buyers`: explains the program; sign-in (same Supabase auth as signup, but a separate flow and callback that never calls `completeSignup`); profile form; status banner (pending/approved/rejected + reason/paused); edit, pause/resume. Strings in `messages/marketing/media-buyers.<locale>.json`. Server actions read the user id from the session only, rate-limited, zod-validated, https-only links, Egyptian phone check.
- **Dashboard:** sidebar item and page `/media-buyers` (seller session required): cards for `approved` profiles only, filters (charge type, min years, platform), contact buttons (WhatsApp `wa.me`, call, email, social links), Report button, notice that Tallaby is not part of the deal. Contact data is read on the server for approved rows only.
- **Admin:** Admin › Media buyers: list by status, approve, reject with reason, pause; reports list. Admin bell links to it.
- **Shared code:** `packages/lib/src/media-buyers` (`.lib.ts` schema/consts, `.server.ts` queries, tests), mirrored in `schema.ts`/`relations.ts`.
- **Also required:** ar/en strings, docs page (ar+en, bundle regenerated, docs-links entry), changelog entry (changelog-entry skill, only when live: gets written at the end since the owner asked to finalize), ROADMAP F-149 (Status, tasks, §7 log), PLAN-free.

## Constraints
CLAUDE.md rules 3, 5, 6 (migration hand-written, not applied to production without owner approval), 10, 13, 14, 16, 21, 22, 23, 24.

## Left to the builder
Exact visual layout (follow existing dashboard cards), Arabic microcopy (content-writer skill), sidebar placement, Admin page style (follow theme requests).

## Calls made by me (owner can change)
Optional platforms tag; Arabic label «ميديا بايرز»; only contact check is the confirmed sign-in email; bell on submit and on report.
