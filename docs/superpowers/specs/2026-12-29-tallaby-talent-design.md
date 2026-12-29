# Tallaby Talent: talent.tallaby.com (F-189)

Date: 2026-12-29. Status: **approved by the owner on 2026-12-29.** Step 1 is built, not deployed.

It grows F-182 (freelancers.tallaby.com) into a full freelance marketplace. "Owner" marks what the owner asked for. "Call" marks my choice, which the owner can change; the main ones are in §3.

## 1. Where we start

F-182 is built and **not deployed**: none of its commits are on GitHub yet. Only its tables (`0223`) are on production. So the address can change now with no redirects and no lost links.

| Prompt section | Today | Work left |
| --- | --- | --- |
| Accounts (§4) | Done: email, Google, one shared session with the dashboard. A freelancer account creates no store or wallet | Clients who aren't sellers |
| Freelancer profile (§5) | Photo, title, country, bio, skills, WhatsApp, portfolio (6 works) | Username, public page, city, languages, cover, availability, experience |
| Directory, gigs (§6, §7) | Up to 3 services, Admin approval, edits reviewed, search, categories, "top rated" that is hard to fake. **Sellers only, inside the dashboard** | Public pages, filters, saved items, delivery time, revisions, FAQs, requests |
| WhatsApp (§11) | Done for freelancers: the number is never in a page, 30 contacts an hour | Clients' numbers on jobs |
| Reviews (§13) | Stars and a comment after a WhatsApp tap, Admin can hide | Tie them to completed projects, freelancer reply |
| Admin (§18) | Review, people, ratings, reports, audit log | Jobs, proposals, projects, categories, settings, numbers |
| Merchant dashboard (§15) | Freelancers list, service and profile pages | Post a job, unread messages, my projects |
| Jobs, proposals, chat, projects, notifications, credits | Nothing | All of it |
| Landing page, automatic checks (owner) | Nothing: the whole site is `noindex` and opens on a login page | All of it |

**This replaces three F-182 decisions of 2026-12-27:** sellers only, no public freelancer pages, no chat inside Tallaby.

## 2. Approaches

| | For | Against |
| --- | --- | --- |
| **A. Rename `apps/freelancers` to `apps/talent` and grow it** (recommended) | Keeps tested sign-in, profiles, services, uploads, Admin review and the image build. One app to host | The rename touches many files once |
| B. New `apps/talent` beside it | Clean start | Two apps for the same people, or rebuilding what already works |
| C. Put it in the dashboard or tallaby.com | No new deploy | Sends non-sellers through seller sign-up, or mixes private pages with the marketing site |

With A the `freelancer_*` tables keep their names: they are on production, and renaming adds risk with no gain. New tables start with `talent_`.

## 3. Choices for the owner to check

1. **Contact details are blocked until there is a deal** (§6). Before a proposal or quotation is accepted, phone numbers, emails, links and usernames can't be sent in proposals or chat. **After it is accepted they can**, because the two sides pay each other directly and need an InstaPay number or a file link. Bad words are always blocked.
2. **The WhatsApp button stays**, for people who turned it on. It is the one allowed way to share a number early: it is counted and limited, and credits can price it later.
3. A proposal that passes the checks goes to the client **at once**, with no Admin step. One that fails is not sent; the freelancer sees why, fixes it, or asks for a review.
4. Services keep Admin approval. Jobs that pass the checks go live at once, and Admin can remove them.
5. A review needs a **completed project**. Today a WhatsApp tap is enough. Nothing is live, so no review is lost.
6. We say **service** (خدمة), not gig, as the product already does.
7. No credit tables until credits are switched on. What we build now is the one gate every action passes through (§9).
8. All chat happens on talent.tallaby.com. The dashboard shows the unread count and links there, so there is one chat to maintain.

## 4. Pages

Arabic has no prefix, English is under `/en`, as today.

**Public, indexed**

| Route | Page |
| --- | --- |
| `/` | The freelancer landing page until the marketplace opens (step 3), then the marketplace home |
| `/join` | The freelancer landing page, for good. **This is the link to share** |
| `/freelancers`, `/freelancers/[username]` | Directory and public profile |
| `/services`, `/services/[slug]` | Services (`slug` ends with a short id, so a new title never breaks a link) |
| `/jobs`, `/jobs/[slug]` | Open jobs. The WhatsApp button only shows to signed-in freelancers |
| `/categories/[slug]` | Indexed only with 3 or more live services |

`/how-it-works` is left out: `/join` explains it for freelancers and the home page for clients.

**Signed in, never indexed**

| Route | Page |
| --- | --- |
| `/welcome` | "I want to work" or "I want to hire", then one short step. Either can be added later |
| `/dashboard` | Overview, for the side you are on (working or hiring) |
| `/dashboard/profile`, `/services`, `/portfolio`, `/analytics`, `/settings` | Today's pages, moved under `/dashboard` |
| `/dashboard/proposals`, `/dashboard/jobs`, `/dashboard/jobs/new` | Proposals I sent; jobs I posted and their proposals |
| `/dashboard/projects/[id]`, `/dashboard/messages/[id]`, `/dashboard/saved` | Projects, chat, saved items |

Notifications are a bell, not a page. There is no `/dashboard/credits` until credits exist.

## 5. The landing page (`/join`)

One page that answers everything a freelancer asks, ready to share on WhatsApp and Facebook, with its own share image.

1. **Hero.** "Get clients from online stores. Free." / «عملاء من المتاجر الأونلاين. مجانًا.» One button: Create your profile.
2. **What you get:** a profile page, up to 3 services, 6 works, and numbers on who viewed and contacted you.
3. **How it works:** sign up → add a service → our team reviews it → clients contact you.
4. **What stores need:** the service categories.
5. **Money:** no commission and no fees. You agree the price and get paid directly. Tallaby doesn't handle or guarantee payment.
6. **What gets approved, and what gets refused:** clear title, real work, no contact details in the text.
7. **A real profile card**, so people see the result.
8. **Questions:** cost, who can join, countries, review, getting paid, a store and a profile on one account, deleting a profile.
9. The button again.

Every line must be true the day it is live. Jobs, proposals and chat join the page when they ship. No invented numbers or testimonials.

## 6. Automatic checks (owner)

One shared function, `checkTalentText`, runs on the **server** before anything is saved, and in the browser while typing as a hint. No AI: it is instant, free, and gives the same answer every time.

**What it finds**

| Kind | Examples |
| --- | --- |
| Phone numbers | `01012345678`, `+20 10 1234 5678`, `٠١٠١٢٣٤٥٦٧٨`, `0 1 0-1 2 3…`, digits written as words («صفر واحد صفر…») |
| Email | `name@mail.com`, `name at mail dot com`, «نيم آت جيميل دوت كوم» |
| Links and apps | `wa.me`, `t.me`, any web address except Tallaby's, `@username` next to an app's name |
| Bad words | An Arabic (Egyptian and Gulf), Franco-Arabic and English list that Admin can edit |

Before matching, the text is cleaned: Arabic digits, hidden characters, tashkeel, stretched letters, look-alike letters. Bad words match whole words, so an innocent word that contains one passes.

**What must pass** (each is a test): "budget 10,000,000 EGP", "1080x1920", "order #20261229", "from 01/12/2026 to 15/12/2026", "I ran ads on WhatsApp and Facebook".

**What happens**

| | Passes | Fails |
| --- | --- | --- |
| **Proposal** | Sent to the client at once | Not sent and not lost. The freelancer sees the exact part and the reason, fixes it and sends again, or taps "Ask for a review" and Admin decides |
| **Chat message** | Delivered | Not delivered. The sender sees why, and the text stays in the box |
| **Quotation, job, service, profile, review** | Continues as usual | Same as a proposal |

- **Every text field and file name** is checked, not only the cover letter.
- **Split numbers:** a chat message is also checked together with the sender's last messages of 10 minutes.
- **Repeat tries:** 5 blocked tries in a day pause sending for 24 hours and tell Admin. Limits are settings.
- **Races:** the check and the save run in one transaction, and the check runs again if the text changed.
- **Limits, said openly:** it doesn't read text inside pictures, and a determined person will find a way. Reports cover the rest. Work samples come from the person's Tallaby portfolio.

## 7. Data

```mermaid
erDiagram
  users ||--o| freelancers : "works as"
  users ||--o| talent_clients : "hires as"
  freelancers ||--o{ freelancer_services : offers
  talent_categories ||--o{ freelancer_services : groups
  talent_categories ||--o{ talent_jobs : groups
  talent_clients ||--o{ talent_jobs : posts
  stores |o--o{ talent_jobs : "optional store"
  talent_jobs ||--o{ talent_proposals : receives
  talent_jobs ||--o{ talent_invitations : has
  freelancers ||--o{ talent_proposals : sends
  talent_conversations ||--o{ talent_messages : holds
  talent_conversations ||--o{ talent_quotes : holds
  freelancer_services ||--o{ talent_service_requests : receives
  talent_projects ||--o{ talent_project_events : logs
  talent_projects ||--o{ freelancer_ratings : allows
```

| Migration | Adds | Step |
| --- | --- | --- |
| `0226` | Reserves `talent` (it stops if a store already uses the name) | 1 |
| `0227` | `talent_categories` (Arabic and English names, slug, icon, order, parent; today's 12 keys kept), `talent_settings` (limits); username, city, languages, cover, availability on `freelancers`; slug, delivery days, revisions, FAQs on `freelancer_services` | 2 |
| `0228` | `talent_clients`, `talent_saved` | 3 |
| `0229` | `talent_jobs`, `talent_proposals`, `talent_invitations`, `talent_blocked_texts` | 4 |
| `0230` | `talent_conversations`, `talent_messages`, `talent_blocks`, `talent_notifications`, private `talent-files` bucket | 5 |
| `0231` | `talent_service_requests`, `talent_quotes`, `talent_projects`, `talent_project_events`; `project_id`, `client_id` and a reply on `freelancer_ratings`; `client_id` on `freelancer_events` | 6 |

All are additive. Numbers move if another task takes one first. Every table has RLS on and no policies, like F-182.

**Rules the database enforces:** one active proposal per freelancer and job; one conversation per pair of people, with the job, service or proposal kept on the message that started it; one project per accepted proposal, quotation or request; one review per side and project; nobody hires, messages or reviews themselves.

**Statuses**

- Job: `draft → open ⇄ paused → in_progress → completed`, or `closed`, `cancelled`, `removed` (Admin)
- Proposal: `needs_changes | in_review → submitted → shortlisted → accepted | rejected | withdrawn | expired`
- Project: `pending → in_progress → delivered ⇄ revision_requested → completed`, or `cancelled`. The client confirms completion. No status ever says "paid"

## 8. How it runs

**Server functions.** As everywhere in this repo: rules and queries in `packages/lib/src/talent` (today's `freelancers` folder moves there), thin server actions in the app. The Hono backend only sends emails. No public API.

| Area | Functions |
| --- | --- |
| Jobs | `saveJob`, `setJobStatus`, `listOpenJobs`, `inviteFreelancer` |
| Proposals | `sendProposal`, `askForReview`, `withdrawProposal`, `shortlistProposal`, `decideProposal` |
| Chat | `openConversation`, `sendMessage`, `listMessages` (cursor), `markRead`, `blockUser`, `reportConversation` |
| Deals | `requestService`, `sendQuote`, `decideQuote`, `moveProject`, `reviewProject`, `replyToReview` |
| Routes | `POST /api/contact` (WhatsApp), `GET /api/stream` (live updates), `GET /api/files/[id]` (checks membership, then a 5-minute signed link) |

**Live chat.** Supabase Realtime isn't a good fit here: on production the sign-in cookie is `httpOnly`, so the browser can't open a private channel, and the bells we have today fall back to a 60-second poll. Instead the app keeps one open stream per person (server-sent events), signed in by the same cookie and fed by our Redis. If it drops, the chat polls every few seconds. No sign-in token reaches the browser and there is no new service. First task of step 5: prove it through Cloudflare and Coolify before building the screens.

**Notifications.** A Talent bell plus emails through the existing `sendOnce`, which never sends twice. A new-message email goes only if it is still unread after 10 minutes, at most one per conversation an hour. The retry queue (`job_outbox`) is built but off by default, so without it a failed email isn't retried.

**Who can do what**

- The user id always comes from the session. Every query filters by it: the job's owner, the proposal's sender, the conversation's two members.
- "Not yours" and "doesn't exist" give the same answer.
- `store_id` on a job must be a store of that same seller, and never gives a freelancer access to it.
- A suspended, paused or closing account disappears from every public page, as today.
- Admin can open a private conversation only from a report, and each opening is written to the audit log.
- Limits on sign-up, contact, proposals, messages, uploads and reports, through the shared Redis limiter.
- Text is shown as plain text. Files: pictures and PDF, 10 MB, type checked on the server.

**Search engines.** Public pages are rendered on the server and cached with tags. Each has its own title, share image, Arabic and English links, and a place in the sitemap. A profile is indexed only with a photo, a bio and one approved service. A closed or expired job leaves the sitemap and becomes `noindex`. Structured data only for what is true: profile, service, breadcrumbs, and ratings that exist.

## 9. Credits, later

Every paid-later action calls one gate, `useTalentAction(userId, action, reference)`. At launch it only checks the limits in `talent_settings` (3 services, proposals a day) and answers "free".

When the owner turns credits on, the ledger goes behind that same gate, built like the AI credits ledger (`0137`): append-only, one charge per `reference` so a retry never charges twice, charged in the same transaction as the action so a failed action costs nothing, and never below zero. Prices, packages and promotions become Admin tables then. That step changes the business model, so it needs its own approval (`CLAUDE.md` rule 4).

Paid labels (Featured, Sponsored) will always say so and never change "top rated".

## 10. Steps

Each step is usable on its own, passes its checks, and gets its own commits and your OK for its migration.

| Step | What you get | Size |
| --- | --- | --- |
| **1. Talent, and the page to share** | The app becomes `apps/talent` on talent.tallaby.com; workspace under `/dashboard`; the landing page; `0226`; new setup checklist | Medium |
| **2. Public profiles and services** | The checks of §6 on profiles and services; usernames; Admin categories; public pages; `0227` | Large |
| **3. Marketplace home and hiring side** | Clients without a store, filters, saved items, new home page; `0228` | Medium |
| **4. Jobs and proposals** | Post a job, WhatsApp switch, proposals **checked and sent automatically**, Admin review queue; `0229` | Large |
| **5. Live chat** | Chat with the checks, files, block, report, bell, emails; `0230` | Large |
| **6. Deals** | Requests, quotations, projects, reviews; `0231` | Large |
| **7. Dashboard and Admin** | Hire an Expert for sellers, Tallaby Expert and other earned badges, numbers | Medium |

**Later:** agencies, credits, subscriptions, matching, temporary store access for freelancers.

**Going live changes too.** F-182's checklist needs two pushes, because the seller menu link comes with the second one. Step 1 puts that link behind a switch (`talent_open`), so one push is enough and you open it to sellers when services are approved.

**You do, once, at the first deploy:** the Coolify app, Supabase's allowed address `https://talent.tallaby.com/**`, two GitHub settings, and the word to push.

## 11. Risks

| Risk | Answer |
| --- | --- |
| Empty marketplace: clients find no one | Freelancers first (steps 1 and 2), and open to clients when there are enough approved services |
| The checks block honest messages | The "must pass" list, a clear reason, "Ask for a review", and Admin sees what gets blocked |
| Deals move to WhatsApp and leave no project or review | Accepted: no commission is lost. Reviews need a project, which gives freelancers a reason to record it |
| People think Tallaby guarantees payment | One plain line on every proposal, quotation and project |
| The shared account code breaks the dashboard | Step 1 changes no sign-in rule, only the address and the list of public pages |

## 12. Checks

- **Unit:** the text checker (every example in §6), statuses, limits.
- **Database:** someone else's job, proposal, conversation or file is never readable; two proposals at once leave one; two accepts at once make one project; the limits hold under parallel saves; a client account creates no store or wallet.
- **Browser:** the prompt's 15 journeys as they become possible, in Arabic and English, 360 and 1440 px, light and dark. There is no E2E runner in the repo, so they are run by hand and logged in `PLAN.md` §23.
- Types, lint and tests of every package touched, and a production build of the app.

## Step 2 as built (2026-12-29)

- `talent_clients` and `talent_saved` move to step 3, where they are first used. Category icons are left out.
- The text check runs on the server when a freelancer saves a profile, service or work. A chat link can't be a work link. Asking for a review of a blocked text comes with proposals (step 4). It can't read text inside pictures.
- Public pages: `/freelancers`, `/freelancers/[username]`, `/services`, `/services/[slug]`, `/categories/[slug]`. They are read fresh, so a paused profile is gone at once. The landing page stays at `/` and `/join`.
- The contact button opens the same service or profile in the seller dashboard. No public page shows a number or says which contact ways exist.
- Search engines get a profile only with a photo, a bio and a live service, and a category page only with three live services.

## Step 3 as built (2026-12-29)

- A client is a name and nothing else (`talent_clients`, `0228`), beside a freelancer profile if the account has one. It creates no seller and no store. `/welcome` asks "offer services or hire", and Settings adds or removes the other side.
- The switch between the two sides is a cookie that only chooses what is shown. Every page checks the profile itself.
- Anyone signed in can save up to 200 services and freelancers, client or not. Someone signed out signs in or up first, then returns to the service or profile. Only our own fixed pages, a service and a profile are allowed as return addresses.
- Filters: services by highest starting price (in one currency), delivery time and rating; freelancers by language, country, rating and availability. A filtered list stays out of search engines.
- `/` becomes the marketplace home by itself at three live services (`HOME_MIN_SERVICES`). Before that, or if the read fails, it is the landing page. `/join` stays the page to share.
- **Limit until steps 4 and 5:** the contact button still opens the seller dashboard, so a client without a Tallaby store can browse and save, but must create a store to contact a freelancer. The home page and the client's overview say so.

## Step 4 as built (2026-12-29)

- **Jobs:** `/jobs` and `/jobs/<title>-<short id>` are public; `/dashboard/jobs` is the client's side. A job that passes the automatic check goes live at once. It leaves the site after its "last day to apply" (at most 90 days ahead).
- **Proposals:** sent from the job's page. One that passes reaches the client in the same transaction. A refused one is kept, only its author sees it, and "Ask for a review" puts it in Admin › Freelancers › Refused texts. An edit of a live job with a refused text isn't saved.
- **Pauses:** 5 refused texts in 24 hours (a setting) stop posting and sending for 24 hours. Admin can end a pause.
- **WhatsApp:** off unless the client turns it on. No page holds a number: the button posts to `/api/contact`, which checks the person, the job and a limit of 20 an hour. After a proposal is accepted, each side can open the other's.
- **Accepting** moves the job to in progress and ends the other offers. The client marks it completed or cancelled. Nothing is ever called paid.
- **A job's store** is a note for the client only. It gives a freelancer no access.
- **Emails:** new proposal, the answer, an invitation, Admin's decision on a refused text, a removed job. Once each, never with a number.
- **Left for step 5:** files on jobs and proposals (they need the private bucket) and chat. **Step 6:** projects and reviews.

## Step 5 as built (2026-12-29)

- **Who writes first:** a client to any open freelancer page, service or proposal they received. A freelancer only to a client who invited, shortlisted or accepted them. A pair has one conversation, made with the first message; 20 new ones a day, 60 messages in 10 minutes.
- **The check:** a message with contact details or a blocked word isn't sent or kept; the sender sees why and the text stays in the box. A number split over messages within 10 minutes is caught. Refusals count towards the same 24-hour pause. After an accepted proposal the pair may share contact details; blocked words stay refused. It can't read text inside pictures or PDFs.
- **Live:** `/api/stream` (server-sent events) only says "look again"; the page then asks through the normal checks. Without it the page asks every 5 seconds. Not proven through Cloudflare and Coolify until the first deploy.
- **Files:** messages, jobs and proposals take up to 5 (JPEG, PNG, WebP or PDF, 10 MB each) from the private bucket `talent-files`. The server reads the first bytes before anything uses a file. A link works for 5 minutes, only for people allowed to see the place. A job's files open for signed-in people. The backend deletes unused ones hourly.
- **Block** stops messages, proposals and invitations both ways. **Report** goes to Admin › Freelancers › Reported chats: Admin can open a conversation only while its report is open, each opening is an audit row, and Admin can stop the conversation.
- **Bell and emails:** the bell covers proposals, answers, invitations and our decisions. One email when a message is unread for 10 minutes, at most one an hour for each conversation, never with the message; the person can turn it off.
- **Left for step 6:** quotations, service requests, projects and reviews (`0231`).

## Step 6 as built (2026-12-29)

- **Service request:** "Request this service" on a service's page (`/request/<service id>`). It arrives as a card in the conversation, with what the client needs, an optional budget and files. One open request for each client and service. The freelancer answers with a quote or declines; there is no plain "accept", so work always has a price and a time.
- **Quote:** a freelancer sends one in any of their conversations with a client: title, what it includes, price, days, an optional last day. A new quote for the same request withdraws the one before. Requests and quotes pass the same check as messages.
- **Project** ("اتفاق" in Arabic, because "مشروع" is a job): made in the same transaction as an accepted proposal or quote, one for each. Not started, in progress, delivered, changes requested, completed, cancelled. Only the client completes it. Both can cancel, but the freelancer can't after delivering, so nobody escapes a review. A job ends with its project. Every step is in the history, with a note and files. Nothing says "paid".
- **Contact details** are allowed while the two have a project that isn't cancelled; blocked words stay refused.
- **Review:** only the client of a completed project, one for each project, with stars and an optional comment. It can change until the freelancer answers. The freelancer has one public answer, can edit it, and can report the review; Admin hides or keeps it. Both texts refuse contact details. Freelancers don't review clients.
- **The old rating is gone:** a seller no longer rates a service after a WhatsApp tap. The seller dashboard only shows reviews.
- **Leaving a side** ends its waiting requests and quotes and cancels unfinished projects. Delivered work stays, so the client can still confirm and review it.
- **Emails:** quote accepted, work delivered, changes requested, completed, cancelled, new review. Requests, new quotes and the start of work are in the bell, and an unread one is emailed like any message.
- **Left for step 7:** the way in from the seller dashboard, Admin pages for jobs and projects, and the marketplace numbers.

## Step 7 as built (2026-12-29)

- **Seller dashboard › Freelancers:** a card with "Post a job", My jobs, Messages and Projects, with what is new in each. Service and profile pages have "Request this service" and "Message on Tallaby". All of it opens on talent.tallaby.com with the same account, so jobs and chat exist once. A seller who never hired goes straight to the step that asks for a name.
- **Admin › Freelancers › Projects:** search and state, with "Late" after the agreed day. Read only. Notes and files stay private, and nothing says whether a price was paid.
- **Admin › Freelancers › Numbers:** what is live now, and totals with the last 30 days.
- **Not built:** Tallaby Expert and the other earned badges. They need new columns, so a new migration.
