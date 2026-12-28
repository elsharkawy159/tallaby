# Project audit, 27–28 December 2026 (F-189)

The owner asked for a full check of Tallaby: find gaps, test everything, improve the roadmap, the systems and the AI, and keep it easy for sellers.

This page lists what is **still open**, most useful first. What was fixed is in `git log` (27–28 December). The payment, checkout and sign-in fixes that need the owner's yes are not described here: they are in the git-ignored folder `.superpowers/audit-2026-12-27/`, with a guide in `README.md`.

Every point was read in the code by one reader and tried to be disproved by a second one. "Nobody today" means the production data showed no seller or shopper it had hurt by 28 December.

## The size of Tallaby today

About 715 stores, 704 sellers, 335 orders and 3,472 active products. The largest store has 127 orders and 1,643 products. So a first sale and ease of use matter more now than very large stores. The scale points below can wait until a store passes about 1,000 orders.

## 1. For the owner

| Task | What | Why |
| --- | --- | --- |
| F-189a | Read the approval package and say yes or no to each part | Payments first |
| F-189b | Bring `main` and `origin/main` together before the next deploy | About 200 local commits aren't on the remote and 14 remote ones aren't here (the cart reminder apps and the database hotfix). Seven files conflict, two changes use migration number `0221` and two features use the name F-158 |
| F-189c | Build and deploy the worker | It still runs the old database code that stopped all stores in the night of 28 December |
| F-189d | Add one GitHub secret, steps in [`docs/ops/server-actions-key.md`](../ops/server-actions-key.md) | Until then every deploy breaks the pages sellers have open |
| F-189e | An uptime check from outside GitHub | `uptime.yml` should run every 30 minutes; GitHub ran it only every 4 to 7 hours |
| F-189f | Correct the Terms of use (`legal.*.json`, terms, "Activating your account") | They say a seller must top up to see orders, and that AI is limited to 20 requests a month until then. Orders are always shown, and the limit is 3 a week, and none once the 3 days are over |
| F-189g | Decide: more store languages | Basic promises 3 languages and Pro unlimited, but only Arabic and English can be chosen (F-144b isn't built). Build it or change the promise |
| F-189h | Decide: prices in open carts | A cart keeps the price of the day the product was added: 636 of 4,073 lines differ from today's price |

## 2. Money and orders

| Task | What happens today | Where |
| --- | --- | --- |
| F-189i · P1 | Cancelling an order in Admin never gives the stock back, and reopening it can take the stock twice | `apps/admin/actions/orders.ts` (`updateOrderStatus`) |
| F-189j · P1 | "Edit prices" in Admin removes the discounts of the order's lines | `apps/admin/actions/orders.ts` (`updateOrderPricing`); the dashboard already has `editedLineDiscounts` |
| F-189k · P1 | Admin's product form writes back the stock and prices it opened with, over sales made meanwhile | `apps/admin/app/(dashboard)/products/_components/form.tsx` |
| F-189l · P1 | A coupon use isn't given back when the order is cancelled or never paid (nobody today) | `packages/lib/src/orders/place-order.ts` |
| F-189m · P2 | Turning the deposit off and on again loses its rules and starts at 20% at once | `payments.client.tsx`, dashboard payment settings |
| F-189n · P2 | An InstaPay order that isn't confirmed yet shows as cash to collect on the Delivery page | `apps/dashboard/actions/shipping.ts` (`codDue`) |
| F-189o · P2 | A store that takes cards can't turn cash on delivery off | `packages/lib/src/payments/store-methods.ts` |
| F-189p · P2 | Archived stores and deleted accounts keep paying for their apps and plan (nobody today) | `packages/lib/src/billing/app-billing.server.ts`, `plan-billing.server.ts` |
| F-189q · P2 | A paid AI step keeps the point when it fails after the answer, or when the seller deleted that section meanwhile | `builder-run.lib.ts`; `editor-agent-chat.lib.ts` (`stale`) |

## 3. Promises that aren't true yet

| Task | What happens today | Where |
| --- | --- | --- |
| F-189r · P1 | A seller can add their own riders, but a rider can't sign in: no invite, a random password. The rider's screen also shows the full total after a deposit. Finish it, or take it out of the dashboard and the help pages | `apps/dashboard/actions/shipping.ts`; `apps/shipping/app/[locale]/rider/` |
| F-189s · P1 | Messages from tallaby.com/contact are saved and nobody sees them. One has waited since 2 December (table `contacts`). An Admin page with To do is enough | `apps/marketing/components/marketing/contact/contact.server.ts` |
| F-189t · P1, before F-133 opens | Bought domains: a refused renewal is never tried again, there is no renewal after expiry, and automatic renewal can't be turned off | `packages/lib/src/domains/domain-renewals.server.ts` |
| F-189u · P2 | The seller's private sign-up phone is also the store's public phone (670 of 694 stores). Two triggers copy it both ways, so it needs a migration | `0065_drop_store_policies.sql` |
| F-189v · P3 | The blog newsletter collects addresses that no one writes to, and signs up again a person who left | `newsletter.server.ts` |

## 4. Simpler for sellers and shoppers

| Task | What happens today | Where |
| --- | --- | --- |
| F-143i · P1 | Header and footer settings don't reach the themes made with Liquid, so a changed menu may not show | `ROADMAP.md`, F-143i |
| F-189aa · P1 | After the connection drops, the Drag & Drop editor waits for the seller to press Try again: 12 seconds after it came back, the text was still not saved. It should save by itself | `packages/store-editor/src/state/use-editor-autosave.client.ts` |
| F-189ab · P2 | While the connection is down, the section being edited turns into a red "this code can't be shown now" box, and it stays after the connection returns. Keep the last good picture and draw it again | the editor's Liquid preview |
| F-189ac · P2 | Clicking a text on the page can move the section's settings sideways, so the start of every label is cut (Arabic, 1440 px). Cause not found yet | the editor's settings panel |
| F-189w · P2 | Missed orders stop at 200 and Reviews at 100, without a word | the two list pages |
| F-189x · P2 | Shoppers' order notifications are in English only | database function `handle_order_status_change` |
| F-189y · P2 | The Freelancers page is open with a "new" badge while the list is empty. Hide it until a few profiles are approved | dashboard sidebar |
| F-189z · P3 | Small words: «الدومين» in the menu and «ربط النطاق» in the guide; "You're offline" when only our server didn't answer; English names for screen readers on the text editor's buttons | dashboard |

## 5. Systems

| Task | What | Why |
| --- | --- | --- |
| F-190a · P1 | Image builds wait for the new checks (`.github/workflows/test.yml`) | The apps are built with type errors ignored, so today a broken `main` can be deployed. Look at the time first: about 60 to 90 runner minutes a push |
| F-190b · P1 | A safe local setup in the repo: local database, stand-in sign-in, a guard that refuses production | A dev server on a developer's computer reads and writes the **live** database today |
| F-190c · P2 | Background loops (WhatsApp, webhooks, clean-up) report their errors and appear in `/status` | They hide errors now (`apps/backend`, `loops.ts`) |
| F-190d · P2 | `postgres` v4 with one query in flight, or a direct connection, and `idle_in_transaction_session_timeout` | The lasting cure for the 28 December outage; the hotfix covers it for now |
| F-190e · P2 | Admin: the password reset link opens a missing page; the order export loads every order | `apps/admin/actions/auth.ts`, `orders.ts` |
| F-190f · P3 | Win-back emails reach only the first 200 stores | `email-campaigns.server.ts` |
| F-190g · P3 | Turbopack for `next dev` | The dev server now takes about 5 GB of memory |

## 6. Speed, when stores grow

- Customer lists read only the newest 5,000 orders (`customers.server.ts`), and customer search groups all orders twice.
- The order count in the side menu is calculated again on every page (`sidebar.data.tsx`).
- The review count on Home scans the reviews of all stores (`home.queries.ts`).
- Every full page load sends 892 KB of Arabic text (`apps/dashboard/i18n/request.tsx`). Sending each page only its own part, as tallaby.com does, is the largest win on a slow phone.

## 7. AI

The AI is cheap: about $2.55 in 45 days. 206 sellers used product writing, only 15 used Mate.

| Task | What | Why |
| --- | --- | --- |
| F-191a · P1 | Mate's help answers free, within a daily limit (owner decides) | 50 answers cost $0.04. New sellers stop asking when points run out, just when they need help |
| F-191b · P1, before 1 January 2027 | Check the point price of the "smart" website edits | `gemini-3.6-flash` doubles in price that day; `site_edit_smart: 12` was set from the old price |
| F-191c · P2 | One shared limit check | The same code is in about seven places, and the site's daily limit counts only its own calls |
| F-191d · P3 | Log the cost of an answer that timed out | It is paid but not counted |

## Not checked

In the browser: the shop's new error pages, tallaby.com's new sign-up phone field, Excel import, bulk actions, a manual order, coupon and settings saves, and the store from product to checkout.

Elsewhere: the merged code of `main` and `origin/main`, the Docker image builds, the new CI workflow (it runs on the first push), a real phone, real payments, and Redis suites.
