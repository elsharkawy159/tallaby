# WhatsApp through Twilio (ROADMAP.md F-109f)

Owner request and approval: 2026-12-01. Builds on F-109 (`docs/whatsapp.md`), which is built but off.

## 1. Intent

Tallaby wants to send the shopper a WhatsApp message when they place an order, starting now. The Meta Cloud API connection built in F-109 is waiting on Tallaby's business registration and Meta account. Twilio's WhatsApp Self Sign-up lets a business register a sender and send messages **before** Meta business verification finishes. Until then the account has lower messaging limits and at most two senders. So Twilio gets order messages going now.

The owner wants **both** providers in the code, with a switch `meta | twilio`, and **Twilio switched on for now**. The Meta connection stays as it is and must keep working when the switch is set back to `meta`.

## 2. Goals, non-goals, anti-goals

**Goals**
- A second WhatsApp provider, Twilio, behind the same outbox, gates, opt-in, opt-out, retries, Confirm/Cancel buttons, seller page and Admin page.
- Admin picks the active provider. Every message records the provider it was sent through.
- Launch with **only the order confirmation message** on (event `order_placed`, with Confirm/Cancel buttons when the order is `pending`). The other five events work through Twilio too, but stay off until Admin turns them on.
- The Admin usage page shows Tallaby's cost on Twilio: Meta's fee plus Twilio's per-message fee.

**Non-goals**
- SMS (F-38 stays delayed).
- Charging sellers. WhatsApp stays free for sellers (F-109 D3); charging needs owner approval (rule 4).
- Per-store numbers, marketing messages and OTP.
- Moving or rewriting the Meta code beyond what's needed to plug in a second provider.

**Anti-goals (a failure even if it "works")**
- Meta behaviour changes or breaks when the switch is `meta`.
- A message sent twice: no automatic re-send of an `unknown` row, as today.
- An unsigned or spoofed Twilio webhook can confirm or cancel an order.
- Twilio credentials reach a Next app, a client bundle, logs or docs (rules 10 and D7).
- Seller-written text appears in a template (D2 still holds).

## 3. Constraints

- Twilio's credentials live only in `apps/backend`, like Meta's (D7).
- The changes go in a **new migration, `0194_whatsapp_twilio.sql`** (`0193` is taken), additive, guarded and idempotent, applied right after `0180`. `0180` stays untouched. Editing `0180` was considered, but staging can't be checked right now, and a guarded `CREATE TABLE IF NOT EXISTS` would silently skip the new columns on any database that already has `0180`. A separate file is safe either way. Mirror the changes in `schema.ts`.
- Applying `0180` on staging, then production, still needs the owner's approval (rule 4). It's part of go-live, not this build.
- Rules 3, 5, 8, 10, 15, 16 and 21 apply. No cache for any of this.
- Twilio's own facts, checked in Twilio's docs on 2026-12-01:
  - Templates are **Content API** templates (`content.twilio.com/v1/Content`). Each has a Content SID (`HX…`) and is submitted to WhatsApp with `POST /v1/Content/{sid}/ApprovalRequests/whatsapp` (`name`, `category: UTILITY`).
  - A quick-reply button's `id` supports variables and comes back in the inbound `ButtonPayload` field. So the per-message signed payload (`TB1.<c|x>.<messageId>.<sig>`) works unchanged as a variable.
  - In a URL button, a variable is supported only at the end of the URL, which fits `https://tallaby.com/wa/t/{{n}}`.
  - Template rules: a body may not start or end with a variable, and two variables may not be adjacent. Every variable needs a sample value.

## 4. Approaches considered

| Approach | Trade-off | Verdict |
| -------- | --------- | ------- |
| **A. Twilio as a second provider inside the existing outbox** (adapter for send, templates, webhook, connection) | Reuses the queue, gates, retries, consent, buttons, seller and Admin pages; small, contained change | **Chosen** (owner, 2026-12-01) |
| B. A separate Twilio messaging module and tables | Duplicates consent, gates, outbox, buttons and pages; two sources of truth for one shopper's opt-out | Rejected |
| C. Replace Meta with Twilio | Owner wants the Meta connection kept | Rejected |

## 5. Design

### 5.1 Provider switch

- `whatsapp_settings.provider text NOT NULL DEFAULT 'twilio'`, CHECK `provider IN ('meta', 'twilio')`.
- Admin › WhatsApp › Settings gets a **Provider** choice. Saving a provider whose backend env is incomplete is refused, using the same per-provider "configured" booleans that Connection shows. The global `enabled` switch keeps its current rule: it can't be turned on while the **active** provider isn't configured.
- At enqueue, the row gets `provider` = the active provider. A row is always dispatched, and its webhooks matched, through **its own** provider. Changing the switch affects only new rows.
- At dispatch, a row whose provider's env is now missing becomes `skipped` with `error_title = 'provider_not_configured'` (rather than staying queued forever).
- **Admin retry moves a row to the active provider.** A retried `failed`, `unknown` or `skipped` row gets `provider` = the active provider, `wamid` cleared, and its template looked up on that provider. The attempts reset and the gates are re-checked as today. This is the only time a row changes provider. Its earlier provider id is kept in `error_detail` for the record.
- **Phone numbers:** a number can sit with only one provider at a time. Twilio's sender is registered through Twilio's own WhatsApp Business Account. Switching back to `meta` later means either a different number on Meta, or moving the number from Twilio to Meta (Meta's number migration). Either way it's a setup step, not just the switch. `docs/whatsapp-twilio-setup.md` says so.
- The gate "the env is set" (docs §4 Gates, D6) becomes "the **row's** provider's env is set". The dispatcher no longer goes idle just because Meta's env is missing. It is idle only when Admin's switch is off, or when neither provider is configured.

### 5.2 Config and env (backend only)

Refactor `getWhatsAppConfig()` into a per-provider config:
- **Shared:** `WHATSAPP_PAYLOAD_SECRET` and `WHATSAPP_WORKER`.
- **Meta:** the current `WHATSAPP_*` variables, unchanged.
- **Twilio:**

| Variable | What |
| -------- | ---- |
| `TWILIO_ACCOUNT_SID` | `AC…` |
| `TWILIO_AUTH_TOKEN` | Signs webhooks (Twilio signs with the Auth Token, so it's required even when an API key is used) |
| `TWILIO_API_KEY_SID` / `TWILIO_API_KEY_SECRET` | Optional; when set, REST calls use them instead of the Auth Token |
| `TWILIO_WHATSAPP_FROM` | The registered sender, E.164 with `+` |
| `TWILIO_MESSAGING_SERVICE_SID` | Optional `MG…`; when set, sends use it instead of `From` |
| `TWILIO_WEBHOOK_BASE_URL` | The public base, e.g. `https://api.tallaby.com`. The signature covers the exact URL, and the backend sits behind a proxy, so the Host header can't be trusted |

Each value is validated by shape (`^AC[0-9a-f]{32}$`, `^HX…`, `^MG…`, E.164, https URL). A malformed value means "not configured".

`whatsAppEnvPresence()` reports both providers (booleans only, never values).

### 5.3 Sending through Twilio

- `POST https://api.twilio.com/2010-04-01/Accounts/{AccountSid}/Messages.json` (form-encoded, Basic auth, 15 s timeout as today). The fields:
  - `To=whatsapp:+<to_phone>`
  - `From=whatsapp:<TWILIO_WHATSAPP_FROM>`, or `MessagingServiceSid`
  - `StatusCallback=<base>/api/webhooks/twilio/whatsapp/status`
  - a template row: `ContentSid` (from `whatsapp_templates` for the row's name and language on the `twilio` provider) and `ContentVariables` (a JSON string)
  - a `text` row (in-session reply): `Body`
- A Twilio send can't quote the message it replies to, so `contextWamid` is ignored. That's fine.
- The response `sid` (`SM…`/`MM…`) is stored in the existing `wamid` column (provider message id, still UNIQUE). The column keeps its name to avoid churn; docs call it "provider message id".
- A template with no approved Content SID on the row's provider makes the row `failed` with `error_title = 'template_not_approved'`.
- **Variables:** the code template's named params map to Twilio variables through one pure function next to `buildTemplateSendComponents` (`templates.lib.ts`). It covers the body params, the two quick-reply payloads (`confirm`, `cancel`) and the tracking token. Each template's Twilio variable map is fixed in code. Numbered keys are used if Twilio requires them; the builder confirms this against the Content API docs.
- **Errors:** a pure `classifyTwilioError` (`errors.lib.ts` or a sibling) feeds the existing `sendErrorOutcome` shape, so backoff, max attempts and `unknown` handling are unchanged.
  - Retryable: HTTP 429 and 5xx, Twilio 20429 and 63018 (rate), and network errors before the request was sent.
  - Auth (one ops log line, no secrets): 20003 and 401.
  - Permanent: 21211, 21408, 21610, 63003, 63016, 63024, 63032, 63051, 63112 and the other 4xx.
  - A timeout after the body was sent becomes `unknown`.
  - The builder checks this list against Twilio's error docs and adjusts it in the test.
- **Failures reported later by the status callback.** Twilio usually accepts the send call, and most WhatsApp errors come back afterwards in the callback (`failed`/`undelivered` with `ErrorCode`). For a Twilio row, the callback classifies `ErrorCode` with the same `classifyTwilioError`:
  - **retryable** (rate limits such as 63018, the sender's messaging limit, Twilio or Meta 5xx-type errors): the row goes back to `queued` with the normal backoff and keeps its attempt count, while attempts remain. Re-sending is safe here, because Twilio reported the message as not delivered.
  - **permanent**, or no attempts left: `failed`.
  - This is the one exception to "failed is final". It applies only to a Twilio row still at `sending` or `sent`; it never moves a `delivered` or `read` row back. Its guard is `UPDATE … WHERE provider = 'twilio' AND wamid = $1 AND status IN ('sending', 'sent')`, with its own tests.
  - The backoff (1 min, 5 min, 30 min, 2 h) means a held message is either delivered within about 2.5 hours of the order or fails.
- **A late confirmation must not offer stale buttons:** at send time, an `order_placed` template row whose order is no longer `pending` (when it was queued as `pending`) becomes `skipped` (`order_moved_on`). This is a new send-time gate for both providers, and harmless for Meta.

### 5.4 Templates on Twilio

- `whatsapp_templates` gets `provider` (`meta | twilio`). The primary key becomes `(provider, name, language)`, and a new `content_sid text` column holds Twilio's `HX…`. Meta rows keep `meta_template_id`. Existing Meta code filters on `provider = 'meta'`.
- A pure `toTwilioContentDefinition(template, language)` (`templates.lib.ts`) builds the Content API body from the same code templates:
  - `friendly_name` = the template name
  - `language`
  - `variables` with the `TEMPLATE_EXAMPLES` samples
  - `types`:
    - `confirm_cancel` → `twilio/quick-reply`: the body and two actions with `id` = a variable and titles from `templateButtonLabels`
    - `track` → `twilio/call-to-action`: a URL action ending in the token variable
    - `none` → `twilio/text`
- **Footer:** if the chosen Twilio content type has no footer field, the footer is left out. The body already says "… from {store} on Tallaby" (D1), so the brand stays in the message. Builder's call, marked.
- A unit test asserts that no body starts or ends with a variable or has two adjacent variables, for every template × language.
- Admin › Templates works on the **active** provider:
  - **Submit** creates the Content (if there's no SID yet) and its WhatsApp approval request (`category UTILITY`).
  - **Sync** reads each SID's approval status (`GET /v1/Content/{sid}/ApprovalRequests`) and maps it to the existing status values.
  - Both are idempotent: a row that already has a SID isn't re-created.

### 5.5 Twilio webhooks (backend, public)

Two routes in a new `apps/backend/src/routes/twilio-whatsapp.ts`:
- `POST /api/webhooks/twilio/whatsapp`: inbound messages (configured on the sender in the Twilio Console).
- `POST /api/webhooks/twilio/whatsapp/status`: the status callback set on each send.

Both routes:
- Are size-capped (64 KB), form-encoded and answered fast. Inbound returns an empty TwiML `<Response/>` (`text/xml`); status returns 204.
- Answer 503 while the Twilio env is missing.
- Validate `X-Twilio-Signature` before doing anything else:
  - base64(HMAC-SHA1(`TWILIO_AUTH_TOKEN`, `TWILIO_WEBHOOK_BASE_URL + path` + every POST param sorted by key as `key+value`)), compared in constant time
  - a missing or invalid signature returns 403
  - a pure `verifyTwilioSignature` sits in `signature.lib.ts` with tests against Twilio's documented example
- Check that `AccountSid` equals ours, and that inbound `To` equals our sender. Otherwise ignore the request (200, no work).

**Status callback:** match `MessageSid` to `whatsapp_messages.wamid` where `provider = 'twilio'`. Map `MessageStatus` as follows, using the existing forward-only rule (`canAdvanceStatus`):

| Twilio `MessageStatus` | Our status |
| ---------------------- | ---------- |
| `queued`, `accepted`, `sending` | no change |
| `sent` | `sent` |
| `delivered` | `delivered` |
| `read` | `read` |
| `failed`, `undelivered` | `failed`, with `ErrorCode` |

Twilio's own idempotency header lets a repeated callback be a no-op. The forward-only rule already makes it one.

**Cost:** set when the status first becomes `sent` or `delivered`, in two columns:
- `meta_cost_micros` = Meta's fee: `meta_rate_micros.utility` for a template, 0 for an in-session reply. It's an estimate, because Twilio's callback carries no pricing category.
- `provider_fee_micros` (new) = `twilio_fee_micros` for every Twilio message, 0 for Meta rows.

Admin's Usage shows the two parts separately: "Meta cost" (marked estimated for Twilio rows), "Twilio fee", and total cost. Profit = revenue − (Meta cost + Twilio fee).

**Inbound:** parse `MessageSid` (stored as `whatsapp_inbound.wamid`, which gets a `provider` column), `WaId`/`From` (sender phone), `Body`, `MessageType`, `ButtonPayload`, `ButtonText` and `OriginalRepliedMessageSid` (context). Normalise it into the same `InboundMessage` shape that `inbound.lib.ts` produces for Meta. Then call the **same** handling as Meta (`handleInbound`: dedupe, contact touch, STOP opt-out, signed button tap bound to the message id and recipient, confirm or cancel through the shared order functions, reply). That handling is lifted out of `handleWhatsAppWebhook` so it can be shared, without behaviour change for Meta. Replies queue as `text` rows on the inbound's provider.

### 5.6 Data changes (`0194_whatsapp_twilio.sql`)

| Table | Change |
| ----- | ------ |
| `whatsapp_settings` | `provider text NOT NULL DEFAULT 'twilio'` + CHECK; `twilio_fee_micros integer NOT NULL DEFAULT 5000` + CHECK ≥ 0 (Twilio's WhatsApp fee, about $0.005; editable in Admin next to the Meta rates). Builder confirms the current fee on twilio.com/whatsapp/pricing. |
| `whatsapp_messages` | `provider text NOT NULL DEFAULT 'meta'` + CHECK; `provider_fee_micros integer NOT NULL DEFAULT 0` + CHECK ≥ 0. The enqueue code always sets `provider` explicitly. |
| `whatsapp_inbound` | `provider text NOT NULL DEFAULT 'meta'` + CHECK |
| `whatsapp_templates` | `provider text NOT NULL DEFAULT 'meta'` + CHECK, `content_sid text`, PK → `(provider, name, language)` |

The default `events_enabled` stays as it is. The launch scope ("only `order_placed`") is set by Admin, not code.

### 5.7 Admin

- **Settings:** a provider choice and a Twilio fee field (micro-USD shown as $), next to the Meta rates.
- **Connection:** both providers, each with its env booleans. For Twilio, the sender's status if a cheap read exists (Senders API `GET /v2/Channels/Senders`, filtered to our number); otherwise just "configured".
- **Templates:** the active provider's statuses and Submit/Sync, with a small label saying which provider.
- **Usage and Failed messages:** a provider column or filter. Usage shows Meta cost, Twilio fee and total cost (§5.5). Retry moves a row to the active provider (§5.1).

The seller page is unchanged. It never shows the provider.

### 5.8 Docs

- `docs/whatsapp.md`: D1 now allows Twilio as a BSP (owner, 2026-12-01). Add a provider section, the Twilio env and webhooks, and the cost estimate note.
- New `docs/whatsapp-twilio-setup.md`: Twilio account, buying or bringing a number, Self Sign-up, starting Meta business verification early, setting the inbound webhook URL on the sender, env on `tallaby-backend`, Submit/Sync templates, a test order, then turning on only the order confirmation event.
- `ROADMAP.md` F-109f tasks, §6 checklist and §7 log. `CLAUDE.md` rule 6 note for `0194` (not applied anywhere; apply right after `0180`; next free `0195`).

## 6. Go-live (owner steps, not part of the build)

1. Create the Twilio account and number, run Self Sign-up with display name "Tallaby", and start Meta business verification.
2. Set the env on `tallaby-backend` and the inbound webhook URL on the Twilio sender.
3. Apply `0180` then `0194` on staging, then production, with owner approval (rule 4).
4. In Admin › WhatsApp: provider = Twilio; Submit, then Sync templates until approved; events = order confirmation only; turn it on for one test store; place a test COD order and tap Confirm; then set the stores' default.

## 7. Left to the builder

- The exact Content API variable naming (named or numbered) and content types, checked against Twilio's docs.
- The final Twilio error-code lists (§5.3).
- Whether to read the sender's status in Connection (§5.7).
- File split, following rule 14 and the existing `whatsapp/` layout:
  - `twilio.server.ts` (REST client)
  - `twilio-webhook.server.ts`
  - pure parsing in `twilio-inbound.lib.ts`
  - signature in `signature.lib.ts`
- Tests:
  - unit: signature, variable mapping, content definitions, template rules, error classes, inbound parsing, status mapping
  - outbox integration: a `twilio` row dispatched with a mocked fetch, and a `meta` row unchanged
  - checks: `pnpm lint`, `pnpm typecheck` and `pnpm test` for `@workspace/lib`, `backend`, `admin` and `db`

## 8. Calls made without the owner (check these)

1. A new migration `0194` instead of editing `0180`, because staging can't be checked (§3).
2. A row whose provider is no longer configured becomes `skipped`, and Admin's retry moves it to the active provider (§5.1).
3. Drop the template footer on Twilio if its content type has none (§5.4).
4. Twilio cost is an estimate: Meta's utility rate plus a $0.005 fee setting (§5.5, §5.6).
5. Launch scope is an Admin setting (only `order_placed` on), not a code change (§5.6).
6. A Twilio failure reported later as temporary is retried on the normal backoff (up to about 2.5 hours). A confirmation whose order has already moved on is skipped (§5.3).
7. Twilio's fee is stored in its own column, and Usage shows Meta cost and Twilio fee separately (§5.5).
