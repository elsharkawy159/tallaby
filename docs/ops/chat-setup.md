# Put chat.tallaby.com live

**Live as "soon" since 2027-01-02:** steps 1 to 3 and 5 are done (`tallaby-chat`, `dm35gq5k1awenh0k0ndmtpuo`), **except `CHAT_VISITOR_SECRET`**: type it in Coolify and redeploy before step 8, or no shopper can chat. Also left: step 4, step 6 (until then, press Redeploy after each `chat-image` build), step 7 number 3, and step 8. Cloudflare kept an old redirect of `/widget.js` from before the app existed; it ends by itself on 2027-01-03, so open that address once more before step 8.

`apps/chat` (Tallaby Chat for websites outside Tallaby, ROADMAP.md F-206f) is an app of its own with its own image. Do this once, in this order. **Every step waits for the owner's word.**

Nobody can sign up until the last step. Until then every page says "soon". The chat of stores **on** Tallaby (F-206b) has its own switch, `tallaby_chat`, and doesn't wait for this.

## 1. Database, before the push

**Done on production 2027-01-01.** When `0242` and `0244` (Partners, Careers) run later, run `0256` once more right after them: they put back a list of reserved names without `chat`.

Run `0256_store_chat.sql`, then `0259_chat_external.sql`, each as one transaction (`psql -1 -v ON_ERROR_STOP=1 -f …`), after a rolled-back dry run. First check that no store has the address `chat`: `0256` stops if one does.

They must be there **before** the push: the storefront, the dashboard, Admin and the backend all read their columns. Order with the other waiting migrations: `CLAUDE.md` rule 6.

**Undo:** not needed. The code live today works with both.

## 2. Supabase

Authentication › URL Configuration › Redirect URLs: add `https://chat.tallaby.com/**`. Without it, the links in the confirmation and password emails open another site.

**Supabase (checked 2027-01-02):** `https://*.tallaby.com/**` is already a redirect URL, so nothing needs adding.

## 3. Push

One push of `main`. The `chat-image` workflow builds `ghcr.io/elsharkawy159/tallaby-chat:main` with the dashboard's three public values. Its redeploy step is skipped until step 6.

Deploy the **storefront** too (it must know that `chat` is not a store's name), the **dashboard** (the daily cleanup), **Admin** and the **backend** (payments, emails, reading websites).

## 4. The backend's settings

It has what it needs for payments and emails. Check two in Coolify:

| Name | For |
|---|---|
| `NEXT_PUBLIC_ROOT_DOMAIN` | the links in the emails |
| `GOOGLE_GENERATIVE_AI_API_KEY` | suggested questions after a long first reading. Without it there are none, and everything else works |

## 5. Coolify, right after the image is built

New app `tallaby-chat` in the "Tallaby" project, from the image above, port 3000. Copy the network and restart settings of `tallaby-dashboard`.

**Environment** (runtime). Copy each value from the app named here:

| Name | Same as | For |
|---|---|---|
| `DATABASE_URL` | dashboard | the database |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | dashboard | signing in |
| `NEXT_PUBLIC_ROOT_DOMAIN` | dashboard | the shared session and the site's own address |
| `SUPABASE_SERVICE_ROLE_KEY` | dashboard | the chat button's own image |
| `GOOGLE_GENERATIVE_AI_API_KEY` | dashboard | the answers |
| `REDIS_CACHE_URL`, `REVALIDATE_SECRET` | dashboard | shared limits on messages, readings and payments |
| `TRUST_CLOUDFLARE_HEADERS` = `1` | dashboard | the visitor's real address, for those limits |
| `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_CARD_INTEGRATION_ID`, `PAYMOB_TOP_UP_INTEGRATION_IDS`, `PAYMOB_WEBHOOK_URL` | dashboard | opening the payment page. The address must be the backend's `https://api.tallaby.com/api/paymob/webhook` |
| `CHAT_VISITOR_SECRET` | **new**: 40 or more random characters | signs a shopper's id. Changing it later starts every open chat again |

**Healthcheck:** type Container command, `node /app/healthcheck.mjs`, interval 5, timeout 5, retries 24, start period 10, then **Enable**.

**Domain, last:** `https://chat.tallaby.com`. The `*` record in Cloudflare already points here. Until this is set, the address opens the storefront.

**Cloudflare:** no rule may challenge `/widget.js`, `/frame/*` or `/api/*` (Bot Fight Mode, "Under attack"). They are opened from inside other websites, where nobody can answer a challenge.

**Undo:** remove the domain.

## 6. GitHub

Settings › Secrets and variables › Actions:

- variable `COOLIFY_CHAT_APP_UUID`: the app's id in Coolify
- secret `COOLIFY_CHAT_DEPLOY_TOKEN`: a Coolify token with Deploy + Read

## 7. Check it while it is closed

1. `https://chat.tallaby.com/api/health` answers `{"ok":true}`.
2. `/widget.js` opens, and every page says "soon".
3. Admin › AI › **Tallaby Chat** opens and says it is closed.

## 8. Open it, then test at once

Admin › AI › **Tallaby Chat** › **Open**. It takes up to a minute.

1. Sign up with an email of your own that has no Tallaby account. The confirmation email's link must come back to chat.tallaby.com. Then sign in once with Google.
2. Paste the link of a store that is yours. Products appear within a minute.
3. Put the line of code on that site. Ask about a product, delivery and something it can't know. Try it on a real iPhone and a real Android phone.
4. Upload a PDF and ask about it.
5. Pay for **Start** with your own card (EGP 299). The page says it arrived, and Admin shows it under **Payments**. Refund it in Paymob, then end the plan in Admin.
6. Turn on the `widget.js` line in `.github/workflows/uptime.yml`.

**Undo:** **Close** on the same Admin page. The chat leaves every outside website within a minute. Emails, readings and deletions stop too, and no data is lost.

## Every day after

| Look at | Where |
|---|---|
| Payments to check | Admin › AI › Tallaby Chat. Paid twice, or a wrong amount: refund in Paymob by its order number. Nothing is refunded by itself |
| Failed readings | The same page. "Its site map is off": the seller turns on the site map in Easy Orders. "Needs JavaScript" or "refuses readers": they upload a product file |
| AI cost | The same page, and Admin › AI › Usage |

What runs by itself: lost payment answers and emails every 5 minutes, readings every minute, each website with our code read again once a day (the backend); chats older than 90 days, the data of accounts that ended 30 days ago and unused images once a day (the dashboard's `store-chat-cleanup`, 02:15 UTC).

Paymob doesn't renew a plan by itself: sellers get an email 7, 3 and 1 days before the end.
