# Automatic emails

Owner's words, 2026-11-04: "work on the Order Notification and integrate the emails with it and pause the automatic emails, keep only the one email to sellers that Store is ready, and we will integrate the MersalSMS to the Order notifications later".

Every email leaves through the backend (`apps/backend`). The states live in one list, `EMAIL_RULES` in `packages/lib/src/emails/email-policy.lib.ts`. To turn one back on, change its line to `"keep"`.

**When it applies:** only once billing is on (`billing_live`). Before that, everything sends as it did. The backend must be deployed for any of this to apply.

**Skipped means:** a `skipped` result, no delivery claim and no failed caller. Bell and push notifications are separate and don't change.

## Every store order (`store_order`)

Owner, 2026-12-03 (ROADMAP.md F-127): the order confirmation is free and on for every store. It sends for every store order with a customer email, and never counts against the campaign email allowance. It stops when the seller turns it off or removes the app «إشعارات الطلب للعميل بالبريد» (`store_order_email_settings`, 0202; no row = on), or stops messages to that customer (`store_message_mutes`, 0202). An order with no store doesn't send; a test order (F-76) doesn't either. Checkout's optional email field (F-64) shows on every store, for a guest or a customer with no real email.

| Email | Type | Trigger |
| --- | --- | --- |
| Order confirmation | `order_confirmation` | Order placed |

## Order status emails (paid pack)

These send only for a store that turned on "order status messages" in the app `customer_notifications` (a live `store_app_installs` row), and not to a customer the seller stopped messages to. An order with no store doesn't send. A card order waiting for its payment isn't charged, so an abandoned payment costs nothing. The order pays 1 cent once, on the first of these emails that really goes out; the confirmation is never charged.

| Email | Type | Trigger |
| --- | --- | --- |
| Order shipped | `order_shipped` | Order event |
| Order delivered | `order_delivered` | Order event |
| Order cancelled | `order_cancelled` | Order event |
| Refund issued | `refund_issued` | Refund, Kashier webhook |

## Kept

| Email | Type | Why |
| --- | --- | --- |
| "Your store is ready on Tallaby" | `seller_store_created` | The one seller email the owner kept. Always sends. Since F-126 (2026-12-03) it also tells a seller who isn't activated how many free days are left and the smallest top-up. |
| Store goes offline within 24 hours (Arabic) | `seller_store_offline_soon` | Owner, 2026-12-03 (ROADMAP.md F-126): once per seller, ever, in the last 24 hours of the trial, when not activated and no top-up is in review. The smallest top-up (EGP 300) and the Free plan's fee per order (EGP 2), both in EGP from the billing constants, and that the balance never expires. No opt-out. Always sends. |
| Store still offline (Arabic) | `seller_store_offline_reminder` | Owner, 2026-12-03 (F-126): once per seller, ever, at least 2 days after the store went offline and after the store-offline email, while it is at most 10 days offline. The last top-up reminder. No opt-out. Always sends. |
| Store offline, top up (Arabic) | `seller_store_offline` | Owner, 2026-11-26 (ROADMAP.md F-113): once per seller, ever, when a seller who isn't activated reaches the end of the trial days and every store goes offline (`storeOffline`), sent only while that is at most 7 days ago. Says the store is offline, links to the wallet top-up, and explains the wallet in three lines. No opt-out. Always sends. |
| Weekly store insights (Arabic) | `seller_weekly_insights` | Owner, 2026-11-26 (ROADMAP.md F-113): activated sellers, once per finished week counted from signup (week 1 replaces the first-week email). Per store: visits, real orders, sales and the 3 best sellers, with last week's numbers. One-click opt-out (`seller_email_opt_outs`, 0183). Always sends. |
| First-week store insights (Arabic) | `seller_first_week` | F-104, **no longer sent** since F-113 (2026-11-26); its delivery rows still mark week 1 as sent. |
| Theme request ready / declined | `theme_request_ready`, `theme_request_declined` | Owner, 2026-11-06 (ROADMAP.md F-77): the seller asked for it. Always sends, once per request and outcome. |
| Freelancer service reviewed (Arabic and English) | `freelancer_service_reviewed` | ROADMAP.md F-182 (0223): Admin › Freelancers sends it to the account's login email after a service or its edit is approved or rejected, or a live one is taken down; the last two show the admin's reason. One email per decision (reference derived from service, decision and time). Always sends. |
| Talent jobs and proposals (Arabic and English) | `talent_proposal_received`, `talent_proposal_decided`, `talent_job_invitation`, `talent_text_reviewed`, `talent_job_removed` | ROADMAP.md F-189d (0229): on talent.tallaby.com the client gets each new proposal, the freelancer gets the answer or an invitation, and an author gets what Admin decided about a refused text or a removed job. To the login email, once per event, never with a phone number. Always sends. |
| Talent quotes, projects and reviews (Arabic and English) | `talent_quote_accepted`, `talent_project_step`, `talent_review_received` | ROADMAP.md F-189f (0231): on talent.tallaby.com the freelancer hears that a quote was accepted and that a client rated them, and each side hears that the other delivered the work, asked for changes, confirmed the end or cancelled. Starting the work is only in the bell. To the login email, once per event, never with the text of a note or a review. Always sends. |
| Talent unread message (Arabic and English) | `talent_message_unread` | ROADMAP.md F-189e (0230): a chat message on talent.tallaby.com its reader hasn't opened for 10 minutes. To the login email, at most one an hour for each conversation, with the sender's name and never the message. Turned off in the person's Talent settings (`talent_preferences`). The backend looks every 2 minutes. |
| Partner: merchant signed up (Arabic or English) | `partner_merchant_signed_up` | ROADMAP.md F-202a (0242): on partners.tallaby.com, a merchant signed up from the partner's link. Names the store, never the merchant's email or phone; a name that holds a link, an email or a long number is left out. The partner turns it off in Settings (`partners.email_merchants`). |
| Partner: first commission from a merchant (Arabic or English) | `partner_first_payment` | F-202a: the first payment of a merchant that earned the partner a commission. Same switch as above. |
| Partner: ID accepted or refused (Arabic or English) | `partner_identity_verified`, `partner_identity_rejected` | F-202a: Admin › ID checks (F-217) decided on the ID. A refusal shows the admin's reason, or says it is on the payouts page when it holds a link, an email or a long number. Never the ID number. Turned off in Settings (`partners.email_payouts`). |
| Partner: withdrawal sent or refused (Arabic or English) | `partner_payout_paid`, `partner_payout_rejected` | F-202a: Admin › Partners decided on the withdrawal. Shows the amount, and the reason of a refusal as for the ID; never the account or the transfer number. Same switch as the ID. For all six: to the login email, only after the partner accepted the terms, once per `partner_notifications` row, 3 tries 15 minutes apart. The backend looks every minute. |
| Careers: application received (Arabic or English) | `careers_application_received` | ROADMAP.md F-203 (0244): someone applied for a job on careers.tallaby.com. A short formal letter, only text: we have it and will review it soon. Names the job and links to the applicant's own page, never a name or an answer from the form. Once per application, 3 tries 15 minutes apart. The backend looks every minute. |
| Careers: interview set (Arabic or English) | `careers_interview_scheduled` | ROADMAP.md F-203e (0245): someone of the hiring team arranged an interview. To the applicant in the language they applied in and their own time zone, and to each interviewer in Cairo time, with a calendar file. No email or calendar file names the applicant. 3 tries, first day only, never after it began. |
| Careers: interview changed (Arabic or English) | `careers_interview_changed` | Its time, place or notes changed after they were told of it. With the new calendar file. |
| Careers: interview cancelled (Arabic or English) | `careers_interview_cancelled` | It was called off, or this interviewer was taken off it, after they were told. The file takes it out of the calendar. |
| Careers: interview reminder (Arabic or English) | `careers_interview_reminder` | A day before; 3 hours before when it was arranged less than 36 hours ahead; none under 8 hours. |
| Careers: another time asked for (Arabic or English) | `careers_interview_change_asked` | The applicant asked for another time. To whoever arranged it, or else the recruiter. The email doesn't repeat what they wrote. |
| Careers: message from the hiring team (Arabic or English) | `careers_message` | ROADMAP.md F-203e (0246): someone of the hiring team wrote to an applicant on their page, from a template or not. Plain text, in the language it was written in, with a button to the application. Answers go to its author's account email while they are on the team, else to the shared inbox. 200 a day per person; 3 tries, first day only. |
| Store setup reminders (Arabic) | `seller_setup_reminder_day1`, `seller_setup_reminder_day7` | Owner, 2026-11-13 (ROADMAP.md F-94): 24 hours and 7 days after signup while the store is not set up; once each per seller (own claim table `seller_setup_reminders`, 0170, not `email_deliveries`), capped 25 a Cairo day and 10 a run inside the shared cap below, one-click opt-out. A seller who signed up from 2026-12-04 gets only `day1`, until the "goes offline" email is due (F-126). Always sends. |
| Customer: digital delivery (Arabic or English) | `digital_delivery` | Owner, 2026-11-27 (ROADMAP.md F-108c): after an online payment (Paymob, Kashier, other gateways, Admin marking an order paid), `fulfillDigitalOrderItems` posts `{ orderId, digitalOrderIds }` to `POST /api/emails/digital-delivery`. One `account.<root>/d/<token>` link per digital order line that is `delivered` (a manual-delivery line waits), each opening once and expiring after 7 days. Sent under the store's name and colours for a store order, in the buyer's language (else the store's default). Goes to the order's own email, else the account's real one; a buyer with neither is skipped (`no_email`), as is a test order. Once per set of links (reference derived from their tokens), so a repeated webhook sends nothing and a new link mails again. Needs `BACKEND_API_URL` and `INTERNAL_API_SECRET` on the caller. Always sends, never charged. |

## Cart reminders (paid app)

These send only for a store that installed the app `cart_reminders_email`, while its Admin switch is on. The seller pays EGP 6 for each one that was sent. They stop when the customer orders or unsubscribes, and at the seller's daily and overall limits.

| Email | Type | Trigger |
| --- | --- | --- |
| Cart reminder (Arabic or English) | `cart_reminder` | ROADMAP.md F-158: every 10 minutes, 10:00 to 21:00 Cairo time, 1 to 24 hours after the customer left checkout (the seller picks). In the store's name, logo and colours, with a one-click unsubscribe. |

## Not automatic, unchanged

| Email | Type | Why |
| --- | --- | --- |
| Store email campaign | `store_campaign` | A seller chooses to send it |
| Campaign test send | `store_campaign_test` | A seller clicks send test |
| Affiliate sign-in code (Arabic or English) | `affiliate_sign_in_code` | Someone asks for a code on affiliate.tallaby.com (ROADMAP.md F-199, 0237); only to an email a store added as an affiliate, one email per code |
| Partner account closing code (Arabic or English) | `partner_close_code` | A partner asks to close their account in Settings on partners.tallaby.com (ROADMAP.md F-202a, 0242); to the login email, one email per code |
| Sales team invitation (Arabic or English) | `sales_team_invitation` | An admin presses “Send the invitation” in Admin › Sales team (ROADMAP.md F-202d); to the employee's own email, only while `sales_team_open` is on, at most once every ten minutes to the same address (at once if it didn't go out). Holds a one-time link: it sets a password, or for an email that already has a login it asks them to sign in, and says how to choose a new password and that this email must be opened again after it. Only this link opens the employee's page. Works for 14 days, and a newer try ends it, even one whose email doesn't go out. The link is made by the backend and is never logged or shown in Admin |
| Invite of a merchant (Arabic or English) | `merchant_invite` | A partner or a sales employee invites a merchant by email (ROADMAP.md F-202d, 0252); the worker sends it within a minute, at most 20 a run, tried 10 times over 4 days; one that may have arrived then stays open. From its own Resend key and sender (`INVITE_RESEND_API_KEY`, `INVITE_EMAIL_FROM`): without them it waits. Never to an address that asked for no more. Holds a link that works until the invite ends, and a one-click "Don't email me again" |
| Reminder of a partner's invite (Arabic or English) | `merchant_invite_reminder` | One only, 5 days after the invite went out, while the merchant has no account and the partner is active. An employee's invite has none |
| Careers sign-in code (Arabic or English) | `careers_sign_in_code` | An applicant asks to see their applications on careers.tallaby.com (ROADMAP.md F-203, 0244); only to an email that applied, one email per code |
| Tallaby Chat plan ends soon (Arabic or English) | `chat_plan_ends` | 7, 3 and 1 days before a paid plan on chat.tallaby.com ends (ROADMAP.md F-206f, 0259); one email each, only while `tallaby_chat_external` is on |
| Tallaby Chat stopped (Arabic or English) | `chat_stopped` | Once, when the trial or a plan and its 3 days of grace are over |
| Tallaby Chat data is deleted soon (Arabic or English) | `chat_data_deleted` | Once, 8 days before the data is deleted, 30 days after the chat stopped |
| Sign-up confirmation, password reset | Supabase Auth | Not sent by this code |

## Paused

| Email | Type | Trigger | Queue |
| --- | --- | --- | --- |
| Seller: new order | `seller_new_order` | Order event, card webhooks | Not sent later |
| Seller: order cancelled | `seller_order_cancelled` | Order event | Not sent later |
| Seller: low stock | `seller_low_stock` | Order event | Not sent later |
| Seller: wallet top-up | `seller_wallet_top_up` | Top-up approved or paid | Not sent later |
| Seller: fee trial reminder | `fee_trial_reminder_t7`, `fee_trial_reminder_t1` | Daily cron | Not sent later |
| Customer: abandoned cart | `abandoned_cart` | Daily cron | Cron stops first. Carts age out after 7 days. |
| Customer: back in stock | `back_in_stock` | Daily cron | Cron stops before claiming, so alerts wait |
| Customer: win-back | `store_winback` | Campaign cron | Cron stops before planning, so nothing is queued |
| Customer: welcome | `welcome` | Backend route, no caller in this repo | Not sent later |

## Enforcement

`sendEmail` in `apps/backend/src/lib/resend.ts` requires a send decision, so a new call site doesn't compile without asking `decideEmail`. `sendOnce` asks before taking a delivery claim.

## Trial emails and weekly insights (F-113, F-126)

**What runs them:** the hourly ecommerce job `seller-setup-reminders` (the one scheduled in Coolify) first asks the backend for this batch, then sends the setup reminders. Until F-126 the batch had only its own job, `seller-first-week`, which was never added to Coolify, so no store-offline or weekly email went out before that deploy. That route still works by hand; running both is safe.

`GET /api/cron/seller-first-week` (path kept from F-104, `CRON_SECRET`) and the hourly job send an empty `POST /api/emails/seller-insights` to the backend with `INTERNAL_API_SECRET`. The backend keeps `POST /api/emails/seller-first-week` as an alias, so deploy the backend first. The response is `{ soon, offline, reminder: { sent, failed, skipped } each, weekly: { sent, failed, skipped } | { status: "migration_missing" | "not_configured" } }`; counts only, no emails or names. One kind failing doesn't stop the others; all failing returns HTTP 500 (502 from `seller-first-week`).

- **Order and caps** (Resend's free plan: 100 a day and 3,000 a month for every email together): all the reminders share 60 a Cairo day (`SELLER_REMINDERS_DAILY_CAP` in `packages/lib/src/emails/seller-insights.lib.ts`), which leaves 40 for store-created and order emails. Inside it, in this order: goes offline (20 a day), offline (20), still offline (10), weekly (10), setup reminders (25); 5 a run each, 10 for setup. When there are more due than the cap, sellers with an active product go first. At about 25 sign-ups a day the whole sequence needs about 125 emails a day, so some sellers miss some of them; on a bigger Resend plan raise these numbers.
- **Trial emails** (`seller_store_offline_soon`, `seller_store_offline`, `seller_store_offline_reminder`, reference = seller id): the query narrows to sellers who aren't activated, have no manual top-up in review and whose trial end is inside the stage's window (the next 24 hours; the last 7 days; 2 to 10 days ago with the store-offline email at least 2 days old); each is confirmed with `readOrderLockStrict` (an error skips the seller for that run, never a guess). The fee line follows the `fee_on_delivery` switch.
- **Weekly insights** (`seller_weekly_insights`, reference = `md5('seller_weekly_insights:<seller id>:<week start>')` as a uuid, metadata `{ sellerId, weekStart }`): week N covers the Cairo days [signup + 7(N−1), signup + 7N); only the latest finished week is sent, never older ones. Week 1 is skipped for a seller who already got `seller_first_week`. A not-activated seller never gets it (they get the store-offline email at the end of the trial instead). Every live store of the seller (up to 10): GA4 sessions for all of them in one report (shown as "not available" when GA4 isn't set up or fails), real orders (not test, not `payment_processing`), sales in the store's currency (the seller's line totals not cancelled, refunded or returned, as on the Reports page) and the 3 best sellers by quantity, each with last week's number.
- **Opt-out:** `List-Unsubscribe` + one-click POST to the dashboard's `/api/email/weekly-insights/unsubscribe?token=…` (GET only confirms). The token is the seller id with an HMAC-SHA256 tag whose key is derived (HKDF) from `INTEGRATIONS_ENCRYPTION_KEY`, so the backend and the dashboard need the same value; without it the weekly email reports `not_configured` and sends nothing. Without migration 0183 the weekly email reports `migration_missing` and sends nothing; the store-offline email doesn't need it.

Configure `GA4_PROPERTY_ID`, `GA4_SERVICE_ACCOUNT_EMAIL` and `GA4_SERVICE_ACCOUNT_PRIVATE_KEY` on the backend (the dashboard's storefront GA4 setup) for visits.
