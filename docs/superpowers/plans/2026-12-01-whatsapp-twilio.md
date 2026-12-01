# WhatsApp through Twilio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Twilio as a second WhatsApp provider (`meta | twilio`) behind the existing F-109 outbox, gates, consent, buttons and Admin page, with Twilio as the default, while Meta keeps working unchanged when the switch is `meta`.
**Architecture:** Every `whatsapp_messages` / `whatsapp_inbound` / `whatsapp_templates` row carries a `provider`. Enqueue stamps the active provider; dispatch, status callbacks and template lookups always use the row's own provider. Twilio code is a REST client (`twilio.server.ts`), pure parsing/signature/mapping libs, and one webhook handler that reuses the inbound handling lifted unchanged out of the Meta webhook. Credentials stay in `apps/backend` (D7).
**Tech Stack:** TypeScript, Hono (`apps/backend`), Drizzle + hand-written SQL migration, vitest, Next.js 16 Admin (English-only UI, no i18n files).
**Spec:** docs/superpowers/specs/2026-12-01-whatsapp-twilio-design.md

## Global Constraints
- Migration file: `packages/db/migrations/0194_whatsapp_twilio.sql`; additive, guarded, idempotent; `0180` untouched; next free after it `0195`. Not applied anywhere (rule 4: staging, then production with owner approval, right after `0180`). Mirror in `packages/db/src/drizzle/schema.ts`. Never run `drizzle-kit generate` (rule 6).
- Provider values: `'meta' | 'twilio'` (`WHATSAPP_PROVIDERS`), CHECK `provider IN ('meta', 'twilio')` on every table below.
- `whatsapp_settings.provider text NOT NULL DEFAULT 'twilio'`; `whatsapp_settings.twilio_fee_micros integer NOT NULL DEFAULT 5000` CHECK `>= 0`.
- `whatsapp_messages.provider text NOT NULL DEFAULT 'meta'`; `whatsapp_messages.provider_fee_micros integer NOT NULL DEFAULT 0` CHECK `>= 0`. Enqueue and reply code always set `provider` explicitly.
- `whatsapp_inbound.provider text NOT NULL DEFAULT 'meta'`.
- `whatsapp_templates.provider text NOT NULL DEFAULT 'meta'`, `content_sid text` (CHECK `content_sid IS NULL OR content_sid ~ '^HX[0-9a-f]{32}$'`), PK `whatsapp_templates_pkey (provider, name, language)`.
- Env (backend only, rule 10, D7): `TWILIO_ACCOUNT_SID` (`^AC[0-9a-f]{32}$`), `TWILIO_AUTH_TOKEN` (≥ 32 chars), `TWILIO_API_KEY_SID` (`^SK[0-9a-f]{32}$`) + `TWILIO_API_KEY_SECRET` (≥ 32 chars; both or neither), `TWILIO_WHATSAPP_FROM` (`^\+[1-9]\d{7,14}$`), `TWILIO_MESSAGING_SERVICE_SID` (`^MG[0-9a-f]{32}$`, optional), `TWILIO_WEBHOOK_BASE_URL` (`https://` origin, optional path, no query/fragment, trailing `/` stripped). Shared: `WHATSAPP_PAYLOAD_SECRET` (≥ 32), `WHATSAPP_WORKER`. A malformed value = not configured.
- Routes: `POST /api/webhooks/twilio/whatsapp` (inbound → `200 text/xml` `<?xml version="1.0" encoding="UTF-8"?><Response/>`), `POST /api/webhooks/twilio/whatsapp/status` (→ `204`). Both: 64 KB cap (`413`), `503` while Twilio env is missing, `403` on a missing/invalid `X-Twilio-Signature`, `200`/`204` with no work when `AccountSid` ≠ ours or inbound `To` ≠ `whatsapp:<TWILIO_WHATSAPP_FROM>`.
- Signature: base64(HMAC-SHA1(`TWILIO_AUTH_TOKEN`, `TWILIO_WEBHOOK_BASE_URL + path + rawQuery` + every POST param sorted by key (byte order) as `key+value`)), constant-time compare. Twilio's documented example: token `12345`, URL `https://example.com/myapp.php?foo=1&bar=2`, params `CallSid=CA1234567890ABCDE, Caller=+14158675310, Digits=1234, From=+14158675310, To=+18005551212` → `L/OH5YylLD5NRKLltdqwSvS0BnU=`.
- Send: `POST https://api.twilio.com/2010-04-01/Accounts/{AccountSid}/Messages.json`, form-encoded, Basic auth (API key pair if set, else `AccountSid:AuthToken`), 15 s timeout (`GRAPH_TIMEOUT_MS`). `StatusCallback = <base>/api/webhooks/twilio/whatsapp/status?m=<whatsapp_messages.id>` (see contradictions in the report). Response `sid` (`^(SM|MM)[0-9a-f]{32}$`) → `whatsapp_messages.wamid`.
- Content API: `POST https://content.twilio.com/v1/Content` (JSON), `POST /v1/Content/{sid}/ApprovalRequests/whatsapp` body `{ name, category: "UTILITY" }`, `GET /v1/Content/{sid}/ApprovalRequests` → `whatsapp.status`. Variables are **numbered** (`"1"`, `"2"`, …, sequential, required by WhatsApp via Twilio). Quick-reply title ≤ 20 chars, action id ≤ 200 chars. Footer dropped (spec §8 #3).
- Sender read: `GET https://messaging.twilio.com/v2/Channels/Senders?Channel=whatsapp&PageSize=50`, match `sender_id === "whatsapp:" + TWILIO_WHATSAPP_FROM`, report its `status` (e.g. `ONLINE`); any error → `null`.
- Twilio error classes (`classifyTwilioError`): retryable 20429, 63018, HTTP 429, HTTP ≥ 500, `before_send`; auth 20003, HTTP 401; permanent 21211, 21408, 21610, 63003, 63016, 63024, 63032, 63051, 63112 and every other 4xx; `after_send` with no HTTP status → `unknown` (unchanged `sendErrorOutcome` rule).
- Status map: `queued|accepted|sending` → no change; `sent` → `sent`; `delivered` → `delivered`; `read` → `read`; `failed|undelivered` → `failed` with `ErrorCode`. Forward-only (`canAdvanceStatus`). Async-failure requeue only via `UPDATE … WHERE provider = 'twilio' AND (wamid = $sid OR (wamid IS NULL AND id = $m)) AND status IN ('sending', 'sent')`.
- Cost on first `sent`/`delivered` of a Twilio row: `meta_cost_micros = coalesce(meta_cost_micros, kind = 'template' ? meta_rate_micros.utility : 0)`, `provider_fee_micros = twilio_fee_micros` (only while `meta_cost_micros` was NULL). Meta rows: `provider_fee_micros` stays 0.
- Skip/fail titles: `provider_not_configured` (skipped), `order_moved_on` (skipped, both providers), `template_not_approved` (failed).
- No cache anywhere (rule 8). Seller page unchanged. Admin UI strings are English (Admin has no message files), so rule 13 does not apply. File split rule 14. Checks rule 15. `git add` exact files only (rule 16).
- Package checks: `@workspace/lib` → `typecheck`, `test` (no lint script); `@workspace/db` → `typecheck`, `test`; `backend` → `typecheck` (no lint or test script); `admin` → `lint`, `typecheck`, `test`.

## Review Focus
1. **Status callback before the send response is stored** (Twilio can call back before `sendOne` writes the SID): the callback must match the row by `?m=<id>` when `wamid IS NULL`, and a `failed` applied while the row is still `sending` must survive the dispatcher's later success write (row stays `failed`/`queued`, `wamid` is set). Test in Task 8.
2. **Signature with real-world input**: Arabic `Body`, `+` and spaces in values, the `?m=` query, and a `TWILIO_WEBHOOK_BASE_URL` with a trailing slash must all verify; a re-ordered or re-encoded URL must not. Test in Task 3.
3. **Repeated or late failure callbacks**: a second `undelivered` for the old SID after the row was re-queued (status `queued`) is a no-op; `failed` after `delivered`/`read` never moves the row back; a retryable failure with no attempts left becomes `failed`, not `queued`. Test in Task 5 (pure plan) and Task 8 (SQL guard).
4. **Default `'twilio'` on a Meta-only environment**: with only Meta env set, enqueue returns `not_configured` and writes nothing, while already-queued `meta` rows still dispatch; the existing Meta integration test sets `provider: 'meta'` explicitly. Test in Task 7.
5. **Twilio template limits**: every template × language has quick-reply titles ≤ 20, sequential numbered variables, no variable at body start/end, no adjacent variables, ≥ 2x+1 non-variable words, and a parameter value with a newline is collapsed before it goes into `ContentVariables`. Test in Task 4.

---

### Task 1: Migration 0194 and schema

**Files**
- Create: `packages/db/migrations/0194_whatsapp_twilio.sql`
- Modify: `packages/db/src/drizzle/schema.ts` (`whatsappSettings` ~5012, `whatsappMessages` ~5076, `whatsappInbound` ~5143, `whatsappTemplates` ~5170)
- Test: `packages/db/src/drizzle/whatsapp-twilio.test.ts` (new)

**Interfaces** — Produces: Drizzle columns `whatsappSettings.provider`, `.twilioFeeMicros`; `whatsappMessages.provider`, `.providerFeeMicros`; `whatsappInbound.provider`; `whatsappTemplates.provider`, `.contentSid`; PK `(provider, name, language)`.

- [ ] Write the failing test:
```ts
import { readFileSync } from "node:fs";
import { getTableConfig } from "drizzle-orm/pg-core";
import { whatsappInbound, whatsappMessages, whatsappSettings, whatsappTemplates } from "./schema";
const SQL = readFileSync(new URL("../../migrations/0194_whatsapp_twilio.sql", import.meta.url), "utf8");
describe("0194 whatsapp twilio", () => {
  it("is additive and guarded", () => {
    expect(SQL).not.toMatch(/DROP TABLE|DELETE FROM|TRUNCATE/i);
    for (const t of ["whatsapp_settings", "whatsapp_messages", "whatsapp_inbound", "whatsapp_templates"])
      expect(SQL).toMatch(new RegExp(`ALTER TABLE public\\.${t} ADD COLUMN IF NOT EXISTS provider`));
    expect(SQL).toMatch(/twilio_fee_micros integer NOT NULL DEFAULT 5000/);
    expect(SQL).toMatch(/provider_fee_micros integer NOT NULL DEFAULT 0/);
    expect(SQL).toMatch(/PRIMARY KEY \(provider, name, language\)/);
  });
  it("mirrors the schema", () => {
    expect(whatsappSettings.provider.default).toBe("twilio");
    expect(whatsappSettings.twilioFeeMicros.default).toBe(5000);
    expect(whatsappMessages.provider.default).toBe("meta");
    expect(whatsappMessages.providerFeeMicros.default).toBe(0);
    expect(whatsappInbound.provider.default).toBe("meta");
    expect(getTableConfig(whatsappTemplates).primaryKeys[0]!.columns.map((c) => c.name)).toEqual(["provider", "name", "language"]);
    expect(whatsappTemplates.contentSid.name).toBe("content_sid");
  });
});
```
- [ ] Run `pnpm --filter @workspace/db exec vitest run src/drizzle/whatsapp-twilio.test.ts` → FAIL (file missing).
- [ ] Implement the SQL, one `BEGIN … COMMIT`, header comment saying "apply right after 0180; not applied anywhere":
  - each column `ADD COLUMN IF NOT EXISTS` with the Global Constraints defaults; each CHECK in a `DO $$ … IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '…') …` block (names: `whatsapp_settings_provider_check`, `whatsapp_settings_twilio_fee_check`, `whatsapp_messages_provider_check`, `whatsapp_messages_provider_fee_check`, `whatsapp_inbound_provider_check`, `whatsapp_templates_provider_check`, `whatsapp_templates_content_sid_check`).
  - PK swap guarded: only when `whatsapp_templates_pkey`'s columns are exactly `(name, language)` (`pg_get_constraintdef` = `PRIMARY KEY (name, language)`), `DROP CONSTRAINT` then `ADD CONSTRAINT whatsapp_templates_pkey PRIMARY KEY (provider, name, language)`.
  - The whole file is wrapped in `DO $$ BEGIN IF to_regclass('public.whatsapp_settings') IS NULL THEN RAISE EXCEPTION '0194 needs 0180 first'; END IF; END $$;` at the top.
- [ ] Mirror in `schema.ts` with doc comments (`/** 'meta' | 'twilio' (0194) */`), the checks, and `primaryKey({ columns: [table.provider, table.name, table.language], name: "whatsapp_templates_pkey" })`. `relations.ts` unchanged (no new FKs).
- [ ] Run the test → PASS. Run `pnpm --filter @workspace/db typecheck` and `pnpm --filter @workspace/db test`.
- [ ] Commit: `git add packages/db/migrations/0194_whatsapp_twilio.sql packages/db/src/drizzle/schema.ts packages/db/src/drizzle/whatsapp-twilio.test.ts` — `feat(db): 0194 WhatsApp provider columns for Twilio (F-109f)` + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

### Task 2: Provider type, per-provider config and settings

**Files**
- Modify: `packages/lib/src/whatsapp/events.lib.ts`, `graph.server.ts` (31–43 env presence; 82 `networkStage` → exported), `order-message.lib.ts` (`WhatsAppGlobalSettings` ~74, skip reasons ~113), `settings.server.ts` (315–330), `server.ts`
- Create: `packages/lib/src/whatsapp/config.server.ts`, `config.server.test.ts`
- Test: also extend `events.lib.test.ts`, `order-message.lib.test.ts`

**Interfaces** — Produces:
- `WHATSAPP_PROVIDERS = ["meta", "twilio"] as const`, `type WhatsAppProvider`, `isWhatsAppProvider(v: unknown): v is WhatsAppProvider` (events.lib).
- `interface TwilioConfig { accountSid: string; authToken: string; apiKeySid: string | null; apiKeySecret: string | null; from: string; messagingServiceSid: string | null; webhookBaseUrl: string; payloadSecret: string }`
- `getTwilioConfig(env?: NodeJS.ProcessEnv): TwilioConfig | null`
- `type WhatsAppProviderConfigs = { meta: WhatsAppConfig | null; twilio: TwilioConfig | null }`; `getWhatsAppProviderConfigs(env?): WhatsAppProviderConfigs`; `isWhatsAppProviderConfigured(provider: WhatsAppProvider, env?): boolean`; `anyWhatsAppProviderConfigured(env?): boolean`
- `TWILIO_WEBHOOK_PATHS = { inbound: "/api/webhooks/twilio/whatsapp", status: "/api/webhooks/twilio/whatsapp/status" } as const`; `twilioStatusCallbackUrl(config: TwilioConfig, messageId: string): string`
- `whatsAppEnvPresence` adds `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_API_KEY_SID`, `TWILIO_API_KEY_SECRET`, `TWILIO_WHATSAPP_FROM`, `TWILIO_MESSAGING_SERVICE_SID`, `TWILIO_WEBHOOK_BASE_URL` (booleans). `getWhatsAppConfig` unchanged (it is the Meta config).
- `WhatsAppGlobalSettings` += `provider: WhatsAppProvider; twilioFeeMicros: number`; `DEFAULT_TWILIO_FEE_MICROS = 5000`; `isStaleConfirmation(templateName: string | null, orderStatus: string | null | undefined): boolean` (true when `templateName === "tallaby_order_placed"` and status ≠ `pending`).

- [ ] Write failing tests (`config.server.test.ts`):
```ts
const T = { TWILIO_ACCOUNT_SID: "AC" + "a".repeat(32), TWILIO_AUTH_TOKEN: "t".repeat(32), TWILIO_WHATSAPP_FROM: "+201000000001",
  TWILIO_WEBHOOK_BASE_URL: "https://api.tallaby.com/", WHATSAPP_PAYLOAD_SECRET: "p".repeat(40) } as NodeJS.ProcessEnv;
it("reads a complete Twilio env", () => {
  expect(getTwilioConfig(T)).toMatchObject({ webhookBaseUrl: "https://api.tallaby.com", apiKeySid: null, messagingServiceSid: null });
  expect(twilioStatusCallbackUrl(getTwilioConfig(T)!, "0b6b7f7e-2a8c-4a3f-9f3e-1c2d3e4f5a6b"))
    .toBe("https://api.tallaby.com/api/webhooks/twilio/whatsapp/status?m=0b6b7f7e-2a8c-4a3f-9f3e-1c2d3e4f5a6b");
});
it("treats a malformed value as not configured", () => {
  for (const bad of [{ TWILIO_ACCOUNT_SID: "AC123" }, { TWILIO_WHATSAPP_FROM: "201000000001" }, { TWILIO_WEBHOOK_BASE_URL: "http://x.com" },
    { TWILIO_WEBHOOK_BASE_URL: "https://x.com/?a=1" }, { TWILIO_MESSAGING_SERVICE_SID: "MG1" }, { TWILIO_API_KEY_SID: "SK" + "b".repeat(32) },
    { WHATSAPP_PAYLOAD_SECRET: "short" }, { TWILIO_AUTH_TOKEN: "" }])
    expect(getTwilioConfig({ ...T, ...bad })).toBeNull();
});
it("reports each provider", () => {
  expect(getWhatsAppProviderConfigs(T)).toMatchObject({ meta: null, twilio: expect.any(Object) });
  expect(isWhatsAppProviderConfigured("meta", T)).toBe(false);
  expect(anyWhatsAppProviderConfigured({})).toBe(false);
  expect(whatsAppEnvPresence(T)).toMatchObject({ TWILIO_ACCOUNT_SID: true, TWILIO_API_KEY_SID: false, WHATSAPP_ACCESS_TOKEN: false });
  expect(JSON.stringify(whatsAppEnvPresence(T))).not.toContain(T.TWILIO_AUTH_TOKEN!);
});
```
  Plus `isWhatsAppProvider("twilio") === true`, `isWhatsAppProvider("sms") === false`; `isStaleConfirmation("tallaby_order_placed", "confirmed") === true`, `("tallaby_order_placed", "pending") === false`, `("tallaby_order_received", "cancelled") === false`.
- [ ] Run `pnpm --filter @workspace/lib exec vitest run src/whatsapp/config.server.test.ts src/whatsapp/events.lib.test.ts src/whatsapp/order-message.lib.test.ts` → FAIL.
- [ ] Implement as specified. `settings.server.ts` maps `provider: isWhatsAppProvider(row.provider) ? row.provider : "twilio"`, `twilioFeeMicros` (integer ≥ 0 else `DEFAULT_TWILIO_FEE_MICROS`). Add `export * from "./config.server"` to `server.ts`.
- [ ] Run → PASS; `pnpm --filter @workspace/lib typecheck`, `pnpm --filter @workspace/lib test` (existing Meta `server.test.ts` must stay green).
- [ ] Commit the touched files: `feat(whatsapp): provider type and per-provider config (F-109f)` + Co-Authored-By line.

### Task 3: Twilio signature and error classes

**Files**
- Modify: `packages/lib/src/whatsapp/signature.lib.ts`, `errors.lib.ts` (`sendErrorOutcome` 443)
- Test: `signature.lib.test.ts`, `errors.lib.test.ts`

**Interfaces** — Produces:
- `twilioSignature(url: string, params: ReadonlyArray<readonly [string, string]>, authToken: string): string`
- `verifyTwilioSignature(url: string, params: ReadonlyArray<readonly [string, string]>, header: string | null | undefined, authToken: string | null | undefined): boolean`
- `TWILIO_RETRYABLE_CODES`, `TWILIO_AUTH_CODES`, `TWILIO_PERMANENT_CODES` (`ReadonlySet<number>`), `classifyTwilioError(error: GraphSendError): GraphErrorClass`
- `sendErrorOutcome(error: GraphSendError, attempt: number, classify: (e: GraphSendError) => GraphErrorClass = classifyGraphError): SendErrorOutcome` (Meta callers unchanged).

- [ ] Write failing tests:
```ts
const EX = [["Digits","1234"],["To","+18005551212"],["From","+14158675310"],["Caller","+14158675310"],["CallSid","CA1234567890ABCDE"]] as const;
it("matches Twilio's documented example", () => {
  expect(twilioSignature("https://example.com/myapp.php?foo=1&bar=2", EX, "12345")).toBe("L/OH5YylLD5NRKLltdqwSvS0BnU=");
  expect(verifyTwilioSignature("https://example.com/myapp.php?foo=1&bar=2", EX, "L/OH5YylLD5NRKLltdqwSvS0BnU=", "12345")).toBe(true);
});
it("rejects missing, wrong, re-ordered URL or other token", () => {
  const url = "https://example.com/myapp.php?foo=1&bar=2";
  expect(verifyTwilioSignature(url, EX, null, "12345")).toBe(false);
  expect(verifyTwilioSignature(url, EX, "L/OH5YylLD5NRKLltdqwSvS0BnU=", "54321")).toBe(false);
  expect(verifyTwilioSignature("https://example.com/myapp.php?bar=2&foo=1", EX, "L/OH5YylLD5NRKLltdqwSvS0BnU=", "12345")).toBe(false);
  expect(verifyTwilioSignature(url, EX, "not-base64!!", "12345")).toBe(false);
});
it("signs Arabic, '+' and spaces as decoded values (Review Focus 2)", () => {
  const url = "https://api.tallaby.com/api/webhooks/twilio/whatsapp/status?m=0b6b7f7e-2a8c-4a3f-9f3e-1c2d3e4f5a6b";
  const params = [...new URLSearchParams("Body=%D8%A5%D9%8A%D9%82%D8%A7%D9%81+now&From=whatsapp%3A%2B201000000001")];
  const sig = createHmac("sha1", "tok").update(url + "Body" + "إيقاف now" + "From" + "whatsapp:+201000000001").digest("base64");
  expect(verifyTwilioSignature(url, params, sig, "tok")).toBe(true);
});
```
  Errors: `classifyTwilioError` → `{code:63018}` retryable, `{code:20429}` retryable, `{httpStatus:503}` retryable, `{network:"before_send"}` retryable, `{code:20003}` auth, `{httpStatus:401}` auth, each of 21211, 21408, 21610, 63003, 63016, 63024, 63032, 63051, 63112 permanent, `{httpStatus:400}` permanent; `sendErrorOutcome({network:"after_send"}, 1, classifyTwilioError)` → `{status:"unknown"}`; `sendErrorOutcome({code:63018, httpStatus:429}, 1, classifyTwilioError)` → `{status:"queued", delayMs: 60_000}`; `({code:20003, httpStatus:401}, 1, classifyTwilioError)` → `{status:"failed", auth:true}`.
- [ ] Run `pnpm --filter @workspace/lib exec vitest run src/whatsapp/signature.lib.test.ts src/whatsapp/errors.lib.test.ts` → FAIL.
- [ ] Implement. Signature body (algorithm not implied by the signature):
```ts
export function twilioSignature(url: string, params: ReadonlyArray<readonly [string, string]>, authToken: string): string {
  const sorted = [...params].sort(([a, av], [b, bv]) => (a < b ? -1 : a > b ? 1 : av < bv ? -1 : av > bv ? 1 : 0));
  return createHmac("sha1", authToken).update(url + sorted.map(([k, v]) => k + v).join(""), "utf8").digest("base64");
}
// verify: header must match /^[A-Za-z0-9+/]{27}=$/; compare Buffer.from(header) vs Buffer.from(expected) with timingSafeEqual.
```
  Before finalising the code lists, check them against twilio.com/docs/api/errors and adjust the test in the same commit.
- [ ] Run → PASS; lib typecheck + test.
- [ ] Commit: `feat(whatsapp): Twilio webhook signature and error classes (F-109f)` + Co-Authored-By line.

### Task 4: Twilio variables and Content definitions

**Files**
- Modify: `packages/lib/src/whatsapp/templates.lib.ts` (after `buildTemplateSendComponents`, after `toMetaTemplateDefinition`)
- Test: `templates.lib.test.ts`

**Interfaces** — Produces:
- `TWILIO_LIMITS = { body: 1024, quickReplyTitle: 20, actionId: 200, urlTitle: 25 } as const`
- `type TwilioVariableKeys = { params: Partial<Record<TemplateParam, string>>; confirm?: string; cancel?: string; token?: string }`; `twilioVariableKeys(template: WhatsAppTemplate): TwilioVariableKeys` — body params `"1"…"k"` in `template.params` order, then `confirm = k+1`, `cancel = k+2` (confirm_cancel) or `token = k+1` (track).
- `toTwilioBody(template: WhatsAppTemplate, locale: WhatsAppLocale): string` — `{{name}}` → `{{n}}`.
- `buildTwilioContentVariables(input: SendComponentsInput): Record<string, string>` — same throws as `buildTemplateSendComponents` (missing payloads / bad token); values via `sanitizeTemplateParam`.
- `type TwilioContentType = "twilio/quick-reply" | "twilio/call-to-action" | "twilio/text"`; `interface TwilioContentDefinition { friendly_name: string; language: WhatsAppLocale; variables: Record<string, string>; types: Partial<Record<TwilioContentType, unknown>> }`; `toTwilioContentDefinition(template: WhatsAppTemplate, language: WhatsAppLocale): TwilioContentDefinition` — quick-reply: `{ body, actions: [{ title, id: "{{k+1}}" }, { title, id: "{{k+2}}" }] }`; call-to-action: `{ body, actions: [{ type: "URL", title, url: "https://tallaby.com/wa/t/{{k+1}}" }] }`; text: `{ body }`. Samples from `TEMPLATE_EXAMPLES`, button ids sample `TB1.c.00000000-0000-0000-0000-000000000000.0000000000000000` / `TB1.x…`, token sample `sample-token`. No footer.

- [ ] Write failing tests:
```ts
it("numbers variables in body order", () => {
  const t = WHATSAPP_TEMPLATES.tallaby_order_placed;
  expect(twilioVariableKeys(t)).toEqual({ params: { customer_name: "1", order_number: "2", store_name: "3", total: "4" }, confirm: "5", cancel: "6" });
  expect(toTwilioBody(t, "en")).toContain("Hi {{1}},\nYour order {{2}} from {{3}} on Tallaby");
  expect(twilioVariableKeys(WHATSAPP_TEMPLATES.tallaby_order_shipped).token).toBe("7");
});
it("builds ContentVariables, collapsing newlines (Review Focus 5)", () => {
  const vars = buildTwilioContentVariables({ template: WHATSAPP_TEMPLATES.tallaby_order_placed,
    params: { customer_name: "Mona\nAli", order_number: "TB-1", store_name: "Rose", total: "EGP 450" },
    quickReplyPayloads: { confirm: "TB1.c.x", cancel: "TB1.x.x" } });
  expect(vars).toEqual({ "1": "Mona Ali", "2": "TB-1", "3": "Rose", "4": "EGP 450", "5": "TB1.c.x", "6": "TB1.x.x" });
  expect(() => buildTwilioContentVariables({ template: WHATSAPP_TEMPLATES.tallaby_order_placed, params: {} })).toThrow();
});
it("every template × language passes WhatsApp's variable rules (Review Focus 5)", () => {
  for (const template of WHATSAPP_TEMPLATE_LIST) for (const lang of WHATSAPP_LOCALES) {
    const def = toTwilioContentDefinition(template, lang);
    const [type, content] = Object.entries(def.types)[0] as [string, { body: string; actions?: { title: string; id?: string; url?: string }[] }];
    const body = content.body;
    expect(body.length).toBeLessThanOrEqual(TWILIO_LIMITS.body);
    expect(body.trim()).not.toMatch(/^\{\{\d+\}\}/);
    expect(body.trim()).not.toMatch(/\{\{\d+\}\}[\s\p{P}]*$/u);
    expect(body).not.toMatch(/\}\}\s*\{\{/);
    const nums = [...body.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
    const unique = [...new Set(nums)].sort((a, b) => a - b);
    expect(unique).toEqual(unique.map((_, i) => i + 1));
    const words = body.replace(/\{\{\d+\}\}/g, " ").split(/\s+/).filter(Boolean).length;
    expect(words).toBeGreaterThanOrEqual(2 * new Set(nums).size + 1);
    for (const key of Object.keys(def.variables)) expect(def.variables[key]).toBeTruthy();
    for (const a of content.actions ?? []) expect(a.title.length).toBeLessThanOrEqual(type === "twilio/quick-reply" ? TWILIO_LIMITS.quickReplyTitle : TWILIO_LIMITS.urlTitle);
    expect(def).toMatchObject({ friendly_name: template.name, language: lang });
    expect(type).toBe({ confirm_cancel: "twilio/quick-reply", track: "twilio/call-to-action", none: "twilio/text" }[template.buttons]);
  }
});
```
- [ ] Run `pnpm --filter @workspace/lib exec vitest run src/whatsapp/templates.lib.test.ts` → FAIL.
- [ ] Implement (pure; no Meta function changes).
- [ ] Run → PASS; lib typecheck + test.
- [ ] Commit: `feat(whatsapp): Twilio content definitions and variable mapping (F-109f)` + Co-Authored-By line.

### Task 5: Twilio webhook parsing and status plan (pure)

**Files**
- Create: `packages/lib/src/whatsapp/twilio-inbound.lib.ts`, `twilio-inbound.lib.test.ts`
- Modify: `packages/lib/src/whatsapp/index.ts` (export it)

**Interfaces** — Consumes: `verifyTwilioSignature`, `InboundMessage`, `canAdvanceStatus`, `nextAttemptDelayMs`, `classifyTwilioError`, `WhatsAppMessageStatus`. Produces:
- `TWILIO_FORM_MAX_BYTES = 64 * 1024`
- `parseTwilioForm(raw: string): [string, string][]` (`URLSearchParams` entries; `[]` on garbage)
- `type TwilioWebhookKind = "inbound" | "status"`
- `checkTwilioWebhook(input: { kind: TwilioWebhookKind; url: string; params: ReadonlyArray<readonly [string, string]>; signature: string | null | undefined; config: Pick<TwilioConfig, "accountSid" | "authToken" | "from"> }): { ok: true; fields: Record<string, string> } | { ok: false; status: 403 } | { ok: false; status: "ignore" }` — signature first; then `AccountSid` and (inbound) `To === "whatsapp:" + from`.
- `parseTwilioInbound(fields: Record<string, string>): InboundMessage | null` — `wamid = MessageSid` (`^(SM|MM)[0-9a-f]{32}$`), `fromPhone` from `WaId` else `From` minus `whatsapp:+`, `waUserId = null`, `type = ButtonPayload ? "button" : (MessageType || "text")`, `text = Body` (capped `INBOUND_BODY_MAX`, only for text), `button = { payload: ButtonPayload, text: ButtonText }`, `contextWamid = OriginalRepliedMessageSid`, `profileName = ProfileName`, `at = null`.
- `type TwilioMessageStatus = "queued" | "accepted" | "sending" | "sent" | "delivered" | "read" | "failed" | "undelivered"`; `interface TwilioStatusUpdate { messageSid: string; status: TwilioMessageStatus; errorCode: number | null }`; `parseTwilioStatus(fields): TwilioStatusUpdate | null`; `TWILIO_STATUS_MAP: Record<TwilioMessageStatus, WhatsAppWebhookStatus | null>`.
- `type TwilioStatusPlan = { kind: "none" } | { kind: "advance"; to: WhatsAppWebhookStatus; priceNow: boolean } | { kind: "requeue"; delayMs: number } | { kind: "fail"; code: number | null }`
- `planTwilioStatus(row: { status: WhatsAppMessageStatus; attempts: number; metaCostMicros: number | null }, update: TwilioStatusUpdate): TwilioStatusPlan`

- [ ] Write failing tests (use the signature helper from Task 3 to sign fixtures):
  - `checkTwilioWebhook`: valid → `ok:true`; bad signature → `{status:403}`; other `AccountSid` → `{status:"ignore"}`; inbound `To` other number → `"ignore"`; status kind ignores `To`.
  - `parseTwilioInbound`: a button tap `{ MessageSid: "SM"+"a".repeat(32), From: "whatsapp:+201012345678", WaId: "201012345678", MessageType: "button", ButtonPayload: "TB1.c.…", ButtonText: "Confirm order", OriginalRepliedMessageSid: "SM"+"b".repeat(32) }` → `{ type: "button", fromPhone: "201012345678", contextWamid: "SM"+"b"…, button: { payload, text } }`; a text `Body: "STOP"` → `{ type: "text", text: "STOP" }`; bad `MessageSid` → `null`; no phone → `null`.
  - `planTwilioStatus` (Review Focus 3):
```ts
const sid = "SM" + "c".repeat(32);
expect(planTwilioStatus({ status: "sending", attempts: 1, metaCostMicros: null }, { messageSid: sid, status: "accepted", errorCode: null })).toEqual({ kind: "none" });
expect(planTwilioStatus({ status: "sending", attempts: 1, metaCostMicros: null }, { messageSid: sid, status: "sent", errorCode: null })).toEqual({ kind: "advance", to: "sent", priceNow: true });
expect(planTwilioStatus({ status: "sent", attempts: 1, metaCostMicros: 3600 }, { messageSid: sid, status: "delivered", errorCode: null })).toEqual({ kind: "advance", to: "delivered", priceNow: false });
expect(planTwilioStatus({ status: "sent", attempts: 1, metaCostMicros: 3600 }, { messageSid: sid, status: "undelivered", errorCode: 63018 })).toEqual({ kind: "requeue", delayMs: 60_000 });
expect(planTwilioStatus({ status: "sent", attempts: 5, metaCostMicros: 3600 }, { messageSid: sid, status: "failed", errorCode: 63018 })).toEqual({ kind: "fail", code: 63018 });
expect(planTwilioStatus({ status: "sent", attempts: 1, metaCostMicros: 3600 }, { messageSid: sid, status: "failed", errorCode: 63016 })).toEqual({ kind: "fail", code: 63016 });
expect(planTwilioStatus({ status: "queued", attempts: 1, metaCostMicros: 3600 }, { messageSid: sid, status: "undelivered", errorCode: 63018 })).toEqual({ kind: "none" });
expect(planTwilioStatus({ status: "delivered", attempts: 1, metaCostMicros: 3600 }, { messageSid: sid, status: "failed", errorCode: 63016 })).toEqual({ kind: "none" });
expect(planTwilioStatus({ status: "unknown", attempts: 1, metaCostMicros: null }, { messageSid: sid, status: "failed", errorCode: 63018 })).toEqual({ kind: "fail", code: 63018 });
```
  Rules: requeue only from `sending`/`sent` with a retryable class and `nextAttemptDelayMs(attempts, code) !== null`; otherwise failure → `fail` when `canAdvanceStatus(row.status, "failed")`, else `none`; `priceNow` = `metaCostMicros === null` and `to ∈ {sent, delivered, read}`.
- [ ] Run `pnpm --filter @workspace/lib exec vitest run src/whatsapp/twilio-inbound.lib.test.ts` → FAIL; implement; → PASS; lib typecheck + test.
- [ ] Commit: `feat(whatsapp): Twilio webhook parsing and status plan (F-109f)` + Co-Authored-By line.

### Task 6: Twilio REST client

**Files**
- Create: `packages/lib/src/whatsapp/twilio.server.ts`, `twilio.server.test.ts`
- Modify: `packages/lib/src/whatsapp/server.ts` (export)

**Interfaces** — Consumes: `TwilioConfig`, `GraphError`, `GraphResult`, `networkStage`, `GRAPH_TIMEOUT_MS`, `TwilioContentDefinition`. Produces:
- `TWILIO_API_BASE = "https://api.twilio.com/2010-04-01"`, `TWILIO_CONTENT_BASE = "https://content.twilio.com/v1"`, `TWILIO_MESSAGING_BASE = "https://messaging.twilio.com/v2"`
- `sendTwilioMessage(config: TwilioConfig, form: URLSearchParams): Promise<{ ok: true; sid: string } | { ok: false; error: GraphError }>`
- `createTwilioContent(config, definition: TwilioContentDefinition): Promise<GraphResult<{ sid: string }>>`
- `requestTwilioApproval(config, contentSid: string, name: string): Promise<GraphResult<{ status: string | null }>>`
- `getTwilioApproval(config, contentSid: string): Promise<GraphResult<{ status: string | null; category: string | null; rejectionReason: string | null }>>`
- `getTwilioSenderStatus(config): Promise<string | null>` (never throws)
- Error body `{ code, message, more_info, status }` → `GraphError { code, httpStatus, network: null, title: message (cap 500) ?? "http_<n>", detail: more_info (cap 2000) }`. Never logs the token, body or phone.

- [ ] Write failing tests (same `mockFetch` helper as `server.test.ts`):
  - send posts to `https://api.twilio.com/2010-04-01/Accounts/AC…/Messages.json`, header `Authorization: Basic base64("AC…:<token>")` (or `SK…:<secret>` when the key pair is set), `Content-Type: application/x-www-form-urlencoded`, body equals the form; returns `{ ok: true, sid: "SM"+32 hex }`.
  - `json({ code: 21211, message: "Invalid 'To'", status: 400 }, 400)` → `{ ok:false, error: { code: 21211, httpStatus: 400, network: null } }`.
  - 2xx without a valid `sid` → error `{ network: "after_send", title: "no_message_id" }` (→ `unknown`).
  - `ENOTFOUND` → `before_send`; `AbortError` → `after_send`.
  - `createTwilioContent` posts JSON to `https://content.twilio.com/v1/Content`, returns `sid` only when it matches `^HX[0-9a-f]{32}$`.
  - `requestTwilioApproval` posts `{ name, category: "UTILITY" }` to `…/Content/HX…/ApprovalRequests/whatsapp`; `getTwilioApproval` reads `whatsapp.status`, `rejection_reason`.
  - `getTwilioSenderStatus` picks the sender whose `sender_id` is `whatsapp:+201000000001` → `"ONLINE"`; a 500 → `null`.
- [ ] Run `pnpm --filter @workspace/lib exec vitest run src/whatsapp/twilio.server.test.ts` → FAIL; implement; → PASS; lib typecheck + test.
- [ ] Commit: `feat(whatsapp): Twilio REST client (F-109f)` + Co-Authored-By line.

### Task 7: Enqueue stamps the provider; dispatch per row

**Files**
- Modify: `packages/lib/src/whatsapp/enqueue.server.ts` (387–398, 463–479), `dispatch.server.ts` (`ClaimedMessage`, claim `RETURNING`, `sendTimeSkip`, `sendOne`, `dispatchWhatsAppMessages`), `apps/backend/src/routes/whatsapp.ts` (`/dispatch` 52–58), `apps/backend/src/server.ts` (264), `packages/lib/src/whatsapp/outbox.integration.test.ts` (line 58: settings upsert gets `provider: 'meta'`)
- Create: `packages/lib/src/whatsapp/outbox-twilio.integration.test.ts`
- Test: `server.test.ts` (`buildTwilioSendForm`)

**Interfaces** — Consumes: Tasks 2–6. Produces:
- `ClaimedMessage` += `provider: string`
- `buildTwilioSendForm(row: ClaimedMessage, config: TwilioConfig, contentSid: string | null): URLSearchParams` — `To=whatsapp:+<to_phone>`, `MessagingServiceSid` if set else `From=whatsapp:<from>`, `StatusCallback=twilioStatusCallbackUrl(config, row.id)`; template → `ContentSid`, `ContentVariables=JSON.stringify(buildTwilioContentVariables(...))` (payloads signed with `config.payloadSecret`, token via `signWhatsAppTrackingToken`); text → `Body` (≤ 4096); `contextWamid` ignored. Throws like `buildWhatsAppSendBody`.
- `getApprovedTwilioContentSid(name: string, language: string): Promise<string | null>` (`whatsapp_templates` where `provider = 'twilio'`, `status = 'approved'`).
- Dispatch: idle only when Admin's switch is off or `!anyWhatsAppProviderConfigured()`. Per row, in order: row provider not configured → `skipped`/`provider_not_configured`; `sendTimeSkip` (now also selects `orders.status`; `isStaleConfirmation(row.template_name, order.status)` → `order_moved_on`); Twilio template without approved SID → `failed`/`template_not_approved`; send through the row's provider; errors via `sendErrorOutcome(err, attempts, row.provider === "twilio" ? classifyTwilioError : classifyGraphError)`; Twilio auth log line `"[whatsapp] Twilio auth error (20003 / 401): check TWILIO_* credentials"`.
- Enqueue: early `not_configured` when `!anyWhatsAppProviderConfigured()`; gate `configured = isWhatsAppProviderConfigured(settings.provider)`; insert `provider: settings.provider`.
- Backend: `/dispatch` and the worker start use `anyWhatsAppProviderConfigured()`.

- [ ] Write failing unit test in `server.test.ts`: `buildTwilioSendForm(row, twilioConfig, "HX"+"d".repeat(32))` → `To === "whatsapp:+201012345678"`, `From === "whatsapp:+201000000001"`, `StatusCallback` ends with `/status?m=${row.id}`, `ContentVariables` JSON keys `1`…`6` and keys `5`/`6` verify with `verifyQuickReplyPayload`; with `messagingServiceSid` set → `MessagingServiceSid` present and no `From`; a text row → `Body === "ok"` and no `ContentSid`; template row with `null` SID throws.
- [ ] Write the DB integration test `outbox-twilio.integration.test.ts` (copy the world setup of `outbox.integration.test.ts`, `describe.skipIf(!TEST_DATABASE_URL)`, Twilio env only, settings `{ enabled: true, provider: 'twilio' }`, an approved `whatsapp_templates` row `('twilio', 'tallaby_order_placed', 'en', content_sid 'HX…')`, `fetch` mocked to return `{ sid: "SM…" }` and recording calls):
  - `enqueueOrderWhatsApp` → row `provider: 'twilio'`; `dispatchWhatsAppMessages({ ids })` → one POST to `…/Messages.json` with `ContentSid`, row `sent`, `wamid` = the mocked SID.
  - a second order with no approved SID for its language → `failed`, `error_title: 'template_not_approved'`.
  - a queued `tallaby_order_placed` row whose order is set to `confirmed` before dispatch → `skipped`/`order_moved_on`, no fetch.
  - a queued row with `provider = 'meta'` while Meta env is absent → `skipped`/`provider_not_configured`, no fetch.
  - Review Focus 4: delete Twilio env, set Meta env, settings `provider: 'twilio'` → `enqueueOrderWhatsApp` returns `{ queued: false, reason: 'not_configured' }` and no row is written; a pre-inserted queued `meta` row is still sent to Graph.
  - Restore `whatsapp_settings` as found (like the Meta test).
- [ ] Run `pnpm --filter @workspace/lib exec vitest run src/whatsapp/server.test.ts` → FAIL; integration file runs only with `TEST_DATABASE_URL` (record "not run" in the commit message body if unset).
- [ ] Implement; run → PASS; lib typecheck + test; `pnpm --filter backend typecheck`.
- [ ] Commit the touched files: `feat(whatsapp): dispatch through each row's provider; Twilio sends (F-109f)` + Co-Authored-By line.

### Task 8: Shared inbound handling, Twilio webhook handler and routes

**Files**
- Create: `packages/lib/src/whatsapp/inbound.server.ts` (lifted from `webhook.server.ts` 133–357 unchanged except `provider`), `twilio-webhook.server.ts`, `apps/backend/src/routes/twilio-whatsapp.ts`
- Modify: `packages/lib/src/whatsapp/webhook.server.ts` (calls the lifted function; re-exports `WebhookHooks`), `server.ts` (exports), `apps/backend/src/api/hono-app.ts` (mount before `/webhooks`), `outbox-twilio.integration.test.ts` (extend)

**Interfaces** — Produces:
- `interface WebhookHooks` (moved to `inbound.server.ts`, re-exported from `webhook.server.ts`)
- `interface InboundContext { provider: WhatsAppProvider; payloadSecret: string; pairs: ReadonlyMap<string, string>; hooks: WebhookHooks }`
- `handleWhatsAppInbound(inbound: InboundMessage, ctx: InboundContext): Promise<{ duplicate: boolean; replyId: string | null }>` — inserts `whatsapp_inbound.provider = ctx.provider`; replies queued with `provider: ctx.provider` (Meta passes `"meta"`).
- `handleTwilioStatusCallback(update: TwilioStatusUpdate, messageIdHint: string | null): Promise<"applied" | "requeued" | "failed" | "none" | "unmatched">` — one transaction: `SELECT … FOR UPDATE` by `provider = 'twilio' AND (wamid = $sid OR (wamid IS NULL AND id = $hint))`; apply `planTwilioStatus`; `advance` uses the Meta column rules (sent/delivered/read timestamps, `wamid = coalesce(wamid, $sid)`) plus cost (`priceNow`: `meta_cost_micros` = utility rate or 0 for `text`, `provider_fee_micros = twilio_fee_micros`); `requeue` → `status = 'queued', claimed_at = NULL, next_attempt_at = now() + delay, error_code, error_title = 'twilio_' || code` guarded by `status IN ('sending', 'sent')`; `fail` → `failed`, `failed_at`, `error_code`.
- `handleTwilioInbound(fields: Record<string, string>, config: TwilioConfig, hooks: WebhookHooks): Promise<{ handled: boolean; replyId: string | null }>` — `parseTwilioInbound` → `handleWhatsAppInbound({ provider: "twilio", payloadSecret: config.payloadSecret, pairs: new Map(), hooks })`, then `dispatchWhatsAppMessages({ ids: [replyId] })`.
- Route `twilio-whatsapp.ts` exports `twilioWhatsAppWebhook` (Hono): `bodyLimit({ maxSize: TWILIO_FORM_MAX_BYTES })` → `413`; `getTwilioConfig()` null → `503`; `url = config.webhookBaseUrl + TWILIO_WEBHOOK_PATHS[kind] + new URL(c.req.url).search`; `checkTwilioWebhook` → `403` / ignore (`200` empty TwiML or `204`); then the handler; on a thrown error log `(error as Error)?.name` only and answer `500`. Same `sendCancelledEmail` hook as the Meta route. Mounted with `app.route("/webhooks/twilio/whatsapp", twilioWhatsAppWebhook)`.

- [ ] Write failing tests (integration, extend `outbox-twilio.integration.test.ts`):
  - Review Focus 1: a row claimed (`sending`, `wamid` NULL); `handleTwilioStatusCallback({ status: "failed", errorCode: 63016, messageSid: S }, rowId)` → `failed`, `wamid = S`; then run the dispatcher's success `UPDATE` (call `sendOne` path by mocking fetch success via `dispatchWhatsAppMessages` on a fresh claimed row, or execute the same SQL) → status stays `failed`.
  - `sent` callback → `sent`, `meta_cost_micros = 3600`, `provider_fee_micros = 5000`; a second `delivered` → `delivered`, costs unchanged.
  - Review Focus 3: `undelivered` 63018 at attempts 1 → `queued` with `next_attempt_at` ≈ now + 60 s, attempts kept; repeat the same callback → `none`, row unchanged; `failed` after `read` → unchanged.
  - A signed button tap through `handleTwilioInbound` with `OriginalRepliedMessageSid` = the row's SID confirms the order once; replay → duplicate; a tap whose `WaId` is another phone → `whatsapp_inbound.result = 'ignored'`; the reply row has `provider = 'twilio'`, `kind = 'text'`.
  - The Meta integration test (`outbox.integration.test.ts`) passes unchanged except the `provider: 'meta'` settings line (proves the lift kept Meta behaviour).
- [ ] Run `pnpm --filter @workspace/lib test` → FAIL (with `TEST_DATABASE_URL`), implement, → PASS; lib typecheck; `pnpm --filter backend typecheck`.
- [ ] Commit: `feat(whatsapp): Twilio webhooks; inbound handling shared with Meta (F-109f)` + Co-Authored-By line.

### Task 9: Templates submit and sync per active provider

**Files**
- Modify: `packages/lib/src/whatsapp/templates-sync.server.ts`, `webhook.server.ts` (`applyTemplateUpdate` conflict target → `[provider, name, language]`, `provider: 'meta'`), `apps/backend/src/routes/whatsapp.ts` (`/templates/*` responses add `provider`)
- Test: `server.test.ts` (normalisers), `outbox-twilio.integration.test.ts` (submit/sync)

**Interfaces** — Produces:
- `normalizeTwilioApprovalStatus(status: string | null | undefined): string` — `approved|rejected|paused|disabled` → same, `unsubmitted` → `not_submitted`, anything else (`received`, `pending`, …) → `pending`.
- `submitWhatsAppTemplates(): Promise<TemplateSubmitResult>` and `syncWhatsAppTemplates(): Promise<TemplateSyncResult>` read `getWhatsAppSettings()` and run the Meta path (unchanged logic, rows written with `provider: 'meta'`, conflict target `[provider, name, language]`) or the Twilio path; `not_configured` when the active provider's env is missing; success results gain `provider: WhatsAppProvider`.
- Twilio submit per template × language: no row/SID → `createTwilioContent(toTwilioContentDefinition(...))` and store `content_sid`, `status 'not_submitted'` at once; then if status is `not_submitted` → `requestTwilioApproval(sid, template.name)` and store the normalised status; a row already `pending|approved|…` → `skipped`. Twilio sync: for each row with a SID → `getTwilioApproval`, store status, `rejected_reason`, `category`; rows without SID → `skipped`.

- [ ] Write failing tests: normaliser cases above; integration with mocked fetch: first submit creates 14 contents (7 templates × 2) and 14 approval requests; a second submit makes 0 create calls (idempotent); sync maps `{ whatsapp: { status: "approved" } }` → `approved`; Meta rows (`provider = 'meta'`) are untouched by the Twilio path.
- [ ] Run → FAIL; implement; → PASS; lib typecheck + test; backend typecheck.
- [ ] Commit: `feat(whatsapp): submit and sync templates on the active provider (F-109f)` + Co-Authored-By line.

### Task 10: Admin lib and server — provider, fee, connection, usage, failed, retry

**Files**
- Modify: `packages/lib/src/whatsapp/admin.lib.ts`, `admin.server.ts`, `apps/backend/src/routes/whatsapp.ts` (`/connection` 73–89)
- Test: `admin.lib.test.ts` (fixture `valid` gains `provider: "twilio", twilioFeeMicros: 5000`), `admin.integration.test.ts` (fixtures)

**Interfaces** — Produces:
- `WhatsAppAdminSettings` += `provider: WhatsAppProvider; twilioFeeMicros: number`; schema `provider: z.enum(WHATSAPP_PROVIDERS)`, `twilioFeeMicros: z.number().int().min(0).max(META_RATE_MAX_MICROS)`; re-export `DEFAULT_TWILIO_FEE_MICROS`.
- `WHATSAPP_SETTINGS_ERROR_MESSAGES.provider_not_configured = "This provider can't be used yet: the backend doesn't report its env as complete. Check the Connection tab."`; `updateWhatsAppAdminSettings` error union += `"provider_not_configured"`: when `next.provider` differs from the stored one or `next.enabled`, fetch the connection (outside the lock) and require `connection.data.providers[next.provider].ready`, else `provider_not_configured` (provider change) / `backend_not_configured` (enable).
- Backend `/connection` JSON adds `providers: { meta: { ready: boolean }, twilio: { ready: boolean; env: { accountSid; authToken; apiKey; from; messagingServiceSid; webhookBaseUrl; payloadSecret }: boolean each; sender: { status: string | null } | null } }`; `ready` = `getWhatsAppConfig() !== null` / `getTwilioConfig() !== null`; Twilio `sender` from `getTwilioSenderStatus` only when ready.
- `WhatsAppConnection` += `providers` (same shape; missing in an older backend → both `ready: false`).
- `WhatsAppUsageCounts` += `providerFeeMicros: number; estimatedCostMessages: number`; `totalCostMicros(c: Pick<WhatsAppUsageCounts, "costMicros" | "providerFeeMicros">): number`; profit = `profitMicros(revenueCents, totalCostMicros(c))`. SQL aggregates add `coalesce(sum(provider_fee_micros), 0)::bigint AS provider_fee_micros` and `count(*) FILTER (WHERE provider = 'twilio' AND meta_cost_micros IS NOT NULL)::int AS estimated_cost_messages`. `getWhatsAppUsage(actorId, { days, provider?: unknown })` filters by `provider` when it is a valid one.
- Failed list: rows also include `status = 'skipped' AND error_title = 'provider_not_configured'`; `WhatsAppFailedMessage.status: "failed" | "unknown" | "skipped"`, += `provider: WhatsAppProvider`.
- `WHATSAPP_RETRYABLE_SKIP = "provider_not_configured"`; `checkRetryable(rows: readonly { status: string; errorTitle: string | null }[], confirmUnknown: boolean)` (signature change; the only caller is `retryWhatsAppMessages`) — `skipped` allowed only with that title.
- `retryWhatsAppMessages`: in the transaction read `whatsapp_settings.provider` (default `'twilio'`), set `provider` to it, `wamid = NULL`, `errorDetail = 'retried from <old provider>' + (old wamid ? ' <old wamid>' : '')` (cap 2000); audit `before` lists `{ id, status, errorCode, provider, wamid }` per row.
- `listWhatsAppTemplates` returns the active provider's rows (`provider` filter) with `contentSid`; result type `{ provider: WhatsAppProvider; rows: WhatsAppTemplateRow[] }` and `WhatsAppTemplateRow` += `contentSid: string | null`.

- [ ] Write failing tests (`admin.lib.test.ts`): settings parse accepts `provider: "meta"`, rejects `"sms"` and `twilioFeeMicros: -1` / `1.5` → `invalid_input`; `totalCostMicros({ costMicros: 3600, providerFeeMicros: 5000 }) === 8600`; `checkRetryable([{ status: "skipped", errorTitle: "provider_not_configured" }], false)` ok, `[{ status: "skipped", errorTitle: "opted_out" }]` → `not_retryable`, `[{ status: "unknown", errorTitle: null }]` without confirm → `unknown_needs_confirm`; `sumUsage` adds the two new keys. Integration (`admin.integration.test.ts`, DB-gated): retry of a `failed` `meta` row while settings say `twilio` → row `queued`, `provider 'twilio'`, `wamid NULL`, `error_detail` starts with `retried from meta`.
- [ ] Run `pnpm --filter @workspace/lib exec vitest run src/whatsapp/admin.lib.test.ts` → FAIL; implement; → PASS; lib typecheck + test; backend typecheck.
- [ ] Commit: `feat(whatsapp): admin provider choice, Twilio fee, cost split, retry to active provider (F-109f)` + Co-Authored-By line.

### Task 11: Admin page

**Files**
- Modify: `apps/admin/app/(dashboard)/whatsapp/page.tsx` (ConnectionTab 156, TemplatesTab 222, Usage 288–330, FailedTab 402), `whatsapp.client.tsx` (`WhatsAppSettingsForm` 52–90, `FailedMessagesTable` 229), `whatsapp.lib.ts`, `whatsapp.data.ts` (`loadWhatsAppUsage(days, provider)`)
- Create: `apps/admin/app/(dashboard)/whatsapp/whatsapp.lib.test.ts`

**Interfaces** — Consumes Task 10. Produces in `whatsapp.lib.ts`: `PROVIDER_LABELS: Record<WhatsAppProvider, string> = { meta: "Meta (Cloud API)", twilio: "Twilio" }`; `parseProviderFilter(value: unknown): WhatsAppProvider | null`; `templateSummaryText(kind, summary, provider?: WhatsAppProvider)` heads `"Sent to Meta"` / `"Sent to Twilio"`.

UI (English only): Settings — a Provider radio (`PROVIDER_LABELS`) and "Twilio fee per message (micro-USD)" input with the `$` hint (`formatMicrosUsd`), next to the Meta rates. Connection — two cards, Meta (existing rows) and Twilio (env flags + sender status or "Configured"), each with `ready` badge. Templates — "Provider: <label>" badge above the table; Meta template id column becomes "Provider id" (`metaTemplateId ?? contentSid`). Usage — columns "Meta cost" (with "estimated" hint when `estimatedCostMessages > 0`), "Twilio fee", "Total cost", "Profit" from `totalCostMicros`; a provider filter `?provider=`. Failed — a Provider column; skipped rows labelled "Skipped: provider not configured".

- [ ] Write failing test `whatsapp.lib.test.ts`: `parseProviderFilter("twilio") === "twilio"`, `parseProviderFilter("x") === null`; `templateSummaryText("submit", { submitted: 2 }, "twilio") === "Sent to Twilio: 2 submitted"`; `templateSummaryText("submit", {}, undefined) === "Sent to Meta"` (old behaviour).
- [ ] Run `pnpm --filter admin exec vitest run "app/(dashboard)/whatsapp/whatsapp.lib.test.ts"` → FAIL; implement; → PASS.
- [ ] Run `pnpm --filter admin lint`, `pnpm --filter admin typecheck`, `pnpm --filter admin test`. Open `/whatsapp` locally (each tab) and record the manual check in the commit body.
- [ ] Commit the touched files: `feat(admin): WhatsApp provider, Twilio fee and cost split (F-109f)` + Co-Authored-By line.

### Task 12: Docs, roadmap and CLAUDE.md note

**Files**
- Modify: `docs/whatsapp.md` (D1: Twilio allowed as a BSP, owner 2026-12-01; new "Providers" section; Twilio env and webhooks; `wamid` = provider message id; cost estimate note; D6 "the row's provider's env is set"), `ROADMAP.md` (F-109f entry ~1521: Status → built, off; tasks F-109f list; §6 checklist line `- [x] F-109f Twilio as a second WhatsApp provider — 2026-12-01; 0194 not applied`; §7 log entry naming `0194`), `CLAUDE.md` rule 6 (prepend: `0195` next free; `0194` (**not applied anywhere**; additive, guarded; apply right after `0180`, on staging then production with owner approval, BEFORE deploying the code, since Drizzle selects every `whatsapp_*` column; the code treats a missing column as WhatsApp off) adds the Twilio provider columns …)
- Create: `docs/whatsapp-twilio-setup.md` (Twilio account; buy or bring a number; Self Sign-up with display name "Tallaby"; start Meta business verification early; one number sits with one provider, moving back to Meta needs a different number or Meta's number migration; set the inbound webhook `https://api.tallaby.com/api/webhooks/twilio/whatsapp` on the sender; env on `tallaby-backend` with the shapes from Global Constraints; Admin › WhatsApp: provider Twilio, Submit, Sync until approved, events = order confirmation only, one test store, a COD test order, tap Confirm, then stores' default). No secret values anywhere (rule 10).

- [ ] Run `pnpm --filter @workspace/lib test`, `pnpm --filter @workspace/db test`, `pnpm --filter admin test`, `pnpm --filter backend typecheck` once more (no code change expected).
- [ ] Commit: `git add docs/whatsapp.md docs/whatsapp-twilio-setup.md ROADMAP.md CLAUDE.md` — `docs(whatsapp): Twilio provider docs, setup guide, roadmap and 0194 note (F-109f)` + Co-Authored-By line.
