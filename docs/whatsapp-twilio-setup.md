# WhatsApp go-live with Twilio (owner checklist)

How to take Tallaby's WhatsApp order messages live through Twilio (ROADMAP.md F-109f, design in [`whatsapp.md`](whatsapp.md) §1a). Do the Sandbox test first: [`whatsapp-twilio-local-test.md`](whatsapp-twilio-local-test.md). No secret values go in this file or in the repo (CLAUDE.md rule 10).

## Current state (2026-12-02): deployed; waiting for the backend env and template approval

- **Twilio account:** the Account SID (Console home; kept out of the repo), account type Direct Customer, primary compliance (Trust Hub) profile created.
- **Sender:** `+15513488332` (a Twilio US number, $1.15/month; the owner kept `01003272830` for the seller service), display name **Tallaby**, status `ONLINE`, 80 MPS. Meta business portfolio `901199702546937`, WhatsApp account "Tallaby - Twilio, Inc" `1844902353223128`. The empty WhatsApp account `1356333304220886` left by the first attempt is unused.
- **Go-live run 2026-12-02:** step 1 done (`0180` + `0194` applied on production after a rolled-back dry run; WhatsApp off, stores default on, `order_placed` only, provider Twilio), step 3 done (`6cb7a097` pushed and deployed on Coolify), step 4 done (inbound URL `https://api.tallaby.com/api/webhooks/twilio/whatsapp`, POST). **Open:** step 2 (the six backend env vars on Coolify `tallaby-backend`; production runs on Coolify, not Vercel; until then the webhook answers 503) and step 5 (Admin).
- **Tested 2026-12-02** from the local smoke script to a real phone: the seller-style `tallaby_order_placed` (commit `e34fc987`) was sent, delivered and read; Confirm tap received with a valid signature; unsigned requests refused (403). Bold renders correctly. No database was involved.
- **To do by the owner, any time:** WhatsApp profile (photo, description, website…: Twilio › Numbers & Senders › WhatsApp › the sender › Business profile information), and Meta business verification (lifts the daily new-customer limit).

### Go-live run (with the owner's approval, in this order)

1. Apply `0180` (if missing) then `0194` on production, right before the deploy (section 6).
2. Set the backend env (section 5): `TWILIO_ACCOUNT_SID` above, `TWILIO_AUTH_TOKEN` (Console home), `TWILIO_WHATSAPP_FROM=+15513488332`, `TWILIO_WEBHOOK_BASE_URL=https://api.tallaby.com`, `WHATSAPP_PAYLOAD_SECRET` (a new 32-byte hex, not the local one), `WHATSAPP_WORKER=1`; plus `ORDER_ACCESS_SECRET` on `tallaby-marketing` if not set.
3. Push and deploy.
4. Twilio sender › Configuration details › Messaging configuration: incoming messages URL `https://api.tallaby.com/api/webhooks/twilio/whatsapp`, POST. Leave the status callback empty.
5. Admin › WhatsApp: section 7 (provider Twilio, Submit and Sync `tallaby_order_placed` until approved; events default to order confirmation only already). The stores' default is now on, so the global switch alone would give every store the app at once. To try one store first: stores' default off, global switch on, enable the test store, place a test order, then turn the stores' default back on.

## 1. Twilio account

1. Create or open the Twilio account that will own the sender.
2. Note the Account SID (`AC…`) and the Auth Token. Optionally create an API key (`SK…` and its secret) for sending.
3. Add billing. Twilio charges its own fee per message on top of Meta's price.

## 2. Choose the number

- **Recommended: the owner's own Egyptian business number.** It must not be active in the WhatsApp or WhatsApp Business app (delete that account first), and it must be able to receive an SMS or a call for verification.
- A number bought from Twilio works, but shoppers see a foreign country code.
- A number sits with **one provider at a time**. Moving it back to Meta later needs a different number, or Meta's number migration.

## 3. Register the sender

1. Twilio Console: Messaging > Senders > WhatsApp senders > Self Sign-up.
2. Log in to the Tallaby Meta Business portfolio when asked.
3. Display name: **Tallaby**.
4. Verify the number with the code Twilio or Meta sends.
5. Start **Meta business verification** now (Business Settings > Security Center). It takes days. Before it is done, WhatsApp limits you to 2 senders and a lower daily number of new customers.

## 4. Inbound webhook

On the sender, set the inbound ("When a message comes in") URL to:

`https://api.tallaby.com/api/webhooks/twilio/whatsapp`

Method POST. Do not set a status callback on the sender: the code sets one on every message.

## 5. Env on `tallaby-backend`

Set these on the backend app only (names and shapes; values stay in the host's secret store). Full table: [`whatsapp.md`](whatsapp.md) §7.

- `TWILIO_ACCOUNT_SID` (`AC` + 32 hex)
- `TWILIO_AUTH_TOKEN` (32+ chars)
- `TWILIO_API_KEY_SID` and `TWILIO_API_KEY_SECRET` (optional; both or neither)
- `TWILIO_WHATSAPP_FROM` (the sender in E.164, e.g. `+20…`)
- `TWILIO_WHATSAPP_REMINDER_FROM` (optional: the second sender, for cart reminders; [`whatsapp.md`](whatsapp.md) §12)
- `TWILIO_MESSAGING_SERVICE_SID` (optional, `MG` + 32 hex)
- `TWILIO_WEBHOOK_BASE_URL` (`https://api.tallaby.com`, no trailing slash)
- `WHATSAPP_PAYLOAD_SECRET` (32+ chars; already set if Meta was ever configured)
- `WHATSAPP_WORKER` = `1`

A malformed value counts as not configured, and the webhooks answer `503`.

## 6. Database

Apply `0180_whatsapp.sql` (if it is not there yet) and then `0194_whatsapp_twilio.sql`, on staging first and then on production with the owner's approval. Do both **before** deploying the code, because Drizzle selects every `whatsapp_*` column. `0194` stops with an error if `0180` is missing.

Apply `0194` only together with deploying this code, right before the deploy, never days ahead. It swaps the templates key to `(provider, name, language)`. Older code still upserts templates on `(name, language)`, and that upsert fails after the swap ("no unique constraint matching ON CONFLICT").

Applying `0194` also switches an existing `whatsapp_settings` row to `twilio` (the new column's default). If Meta was sending before, it stops: new messages are not queued for Meta until Admin > WhatsApp switches the provider back to Meta.

## 7. Turn it on in Admin

Admin > WhatsApp:

1. Settings: provider **Twilio**. Check the Twilio fee per message (default $0.005).
2. Connection: the sender shows its status (for example `ONLINE`).
3. Templates: **Submit** each template, then **Sync** until it shows `approved`. Approval can take minutes to a day.
4. Events: turn on **order confirmation only**. Leave the rest off.
5. The stores' default is **on** (owner, 2026-12-02: the order confirmation app is installed for every store), so turning the global switch on gives every store the app at once. To try one store first, turn the stores' default **off** and save, then turn the global switch on.
6. Turn WhatsApp on for **one test store**.
7. Place a COD test order on that store with the WhatsApp box ticked, using your own phone.
8. Check the message arrives with the Confirm and Cancel buttons. Tap **Confirm**: the order must become confirmed and you get a short reply.
9. Look at Admin > WhatsApp > Usage: the message shows delivered, with the Meta estimate and the Twilio fee.
10. When it all works, turn the stores' default back **on**. Stores whose seller removed the app stay off.

## If something fails

- `provider_not_configured`: the env above is missing or malformed on the backend.
- `template_pending` on a queued message: Meta is still reviewing the template. The message goes out by itself if the approval comes within 24 hours.
- `template_not_approved`: the template is missing or refused, or was in review for over 24 hours. Submit and Sync it again, then Retry the message.
- Webhooks answer `403`: `TWILIO_WEBHOOK_BASE_URL` or the Auth Token does not match what Twilio calls.
- Switching back to Meta: the number cannot be on both. Use Meta's own number, see [`whatsapp-meta-setup.md`](whatsapp-meta-setup.md).
