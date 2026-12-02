# Test the Twilio WhatsApp message on your own phone

This is a local smoke test. It uses the Twilio WhatsApp Sandbox. It touches no database and needs no deploy and no migration. It sends the order confirmation (`tallaby_order_placed`, with Confirm and Cancel buttons) to your phone, then shows delivery status and your button taps in a terminal.

Script: `apps/backend/scripts/twilio-whatsapp-smoke.ts`. Run every command from `C:\dev\tallaby` in Git Bash or PowerShell.

## 1. Join the Sandbox from your phone

1. Open the Twilio Console: Messaging > Try it out > Send a WhatsApp message.
2. It shows the Sandbox number (`+1 415 523 8886`) and a join code, for example `join happy-tiger`.
3. On your phone, send that exact `join ...` message to the Sandbox number on WhatsApp.
4. You get a "joined" reply. This opens a 24-hour window. Inside it, the template can be sent without WhatsApp approval.

## 2. Set the env

Open `apps/backend/.env.local` and add these names. Do not commit real values.

| Name | Where to get it |
| --- | --- |
| `TWILIO_ACCOUNT_SID` | Console home, "Account SID" (starts with `AC`). |
| `TWILIO_AUTH_TOKEN` | Console home, "Auth Token" (click to show). |
| `TWILIO_WHATSAPP_FROM` | `+14155238886` (the Sandbox number). |
| `WHATSAPP_PAYLOAD_SECRET` | Make one (below). At least 32 characters. |
| `TWILIO_WEBHOOK_BASE_URL` | The https tunnel URL from step 3. No path, no trailing slash. |

Make the payload secret:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

The script reads `.env.local` first, then `.env`. It uses only the Twilio values and `WHATSAPP_PAYLOAD_SECRET`. It never reads `DATABASE_URL`.

## 3. Start a tunnel

Install once:

```
winget install Cloudflare.cloudflared
```

Start it (leave it running):

```
cloudflared tunnel --url http://localhost:8787
```

Copy the `https://....trycloudflare.com` URL it prints into `TWILIO_WEBHOOK_BASE_URL`. The URL changes each time you restart the tunnel, so update the env and the Sandbox setting again.

## 4. Point the Sandbox at the tunnel

In the Console: Messaging > Try it out > Send a WhatsApp message > Sandbox settings.

- "When a message comes in": `<tunnel URL>/api/webhooks/twilio/whatsapp`, method `POST`.
- "Status callback URL" can stay empty. The script sets it per message.

Save.

## 5. Run it

Terminal 1, the listener:

```
pnpm --filter backend exec tsx scripts/twilio-whatsapp-smoke.ts --listen
```

Terminal 2, the send (use your own number):

```
pnpm --filter backend exec tsx scripts/twilio-whatsapp-smoke.ts --to +2010XXXXXXXX
```

Add `--lang en` for English. Use `--port` if 8787 is taken (and start the tunnel on the same port).

The first send creates the Content template and saves its ID in `apps/backend/.twilio-smoke.json` (git-ignored), keyed by language and a hash of the template. Later sends reuse it; when the template text changes, the next send creates a new one.

## 6. What you should see

- Phone: the Arabic order message with two buttons, Confirm and Cancel.
- Listener: `[status] sent`, then `delivered`, then `read` (after you open it).
- Tap Confirm: `[inbound] Confirm tapped ✔ (signature ok)`. Tap Cancel: `[inbound] Cancel tapped`.
- Type any text: `[inbound] text from ...`.

The script prints only masked phones and never prints a secret.

## Troubleshooting

- `63016` (window closed): send `join <code>` to the Sandbox again, then re-run.
- `63015` (phone not in the Sandbox): the phone has not joined. Do step 1.
- `20003` (authentication): wrong `TWILIO_ACCOUNT_SID` or `TWILIO_AUTH_TOKEN`.
- `403 bad signature` in the listener: `TWILIO_WEBHOOK_BASE_URL` is not the same as the tunnel URL. Fix it and restart the listener.
- Nothing reaches the listener: check the tunnel is running on the same port, and the Sandbox "When a message comes in" URL is current.
- "Twilio config is missing or malformed": the script lists which names are missing (set/MISSING). Fix `.env.local`.
- The script refuses to run when `NODE_ENV=production`.
