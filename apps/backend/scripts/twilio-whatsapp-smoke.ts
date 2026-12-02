/**
 * Local smoke test of the Twilio WhatsApp order confirmation (ROADMAP.md F-109f).
 * Touches NO database: it imports only the pure/HTTP whatsapp modules (never
 * `@workspace/db`) and builds its config from TWILIO_* + WHATSAPP_PAYLOAD_SECRET.
 *
 *   pnpm --filter backend exec tsx scripts/twilio-whatsapp-smoke.ts --to +2010XXXXXXXX [--lang ar|en] [--listen] [--port 8787]
 *
 * Steps and troubleshooting: docs/whatsapp-twilio-local-test.md. Never prints a secret or a full phone.
 */
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import {
  getTwilioConfig,
  TWILIO_WEBHOOK_PATHS,
  twilioStatusCallbackUrl,
  type TwilioConfig,
} from "../../../packages/lib/src/whatsapp/config.server";
import { signQuickReplyPayload, verifyQuickReplyPayload } from "../../../packages/lib/src/whatsapp/payload.lib";
import {
  buildTwilioContentVariables,
  renderTemplatePreview,
  toTwilioContentDefinition,
  WHATSAPP_TEMPLATES,
  type TemplateParams,
} from "../../../packages/lib/src/whatsapp/templates.lib";
import { formatWhatsAppTotal, whatsAppOrderDetailsParams } from "../../../packages/lib/src/whatsapp/order-message.lib";
import { createTwilioContent, sendTwilioMessage } from "../../../packages/lib/src/whatsapp/twilio.server";
import {
  checkTwilioWebhook,
  parseTwilioForm,
  parseTwilioInbound,
  parseTwilioStatus,
} from "../../../packages/lib/src/whatsapp/twilio-inbound.lib";

const SANDBOX_FROM = "+14155238886";
const PLACEHOLDER_BASE = "https://webhook-base-not-set.invalid";
const here = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(here, "..");
const cachePath = path.join(backendDir, ".twilio-smoke.json");

const HELP = `Twilio WhatsApp smoke test (no database)

Usage:
  pnpm --filter backend exec tsx scripts/twilio-whatsapp-smoke.ts --to +2010XXXXXXXX [--lang ar|en] [--listen] [--port 8787]

  --to      the phone that joined the Sandbox, E.164 (required unless --listen only)
  --lang    ar (default) or en
  --listen  start a local webhook listener (status callbacks and button taps)
  --port    listener port (default 8787)

Env (apps/backend/.env.local, then .env): TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN,
TWILIO_WHATSAPP_FROM, WHATSAPP_PAYLOAD_SECRET, TWILIO_WEBHOOK_BASE_URL (for callbacks).
See docs/whatsapp-twilio-local-test.md.`;

/** `+2010****5678`: the first 5 characters and the last 4. Never the full number. */
function maskPhone(raw: string | null | undefined): string {
  if (!raw) return "****";
  const digits = raw.replace(/^whatsapp:/, "").replace(/[^\d+]/g, "");
  if (digits.length <= 8) return "****";
  return `${digits.slice(0, 5)}****${digits.slice(-4)}`;
}

function fail(message: string): never {
  console.error(`\nError: ${message}`);
  process.exit(1);
}

function parseArgs(argv: string[]) {
  const out = { to: null as string | null, lang: "ar" as "ar" | "en", listen: false, port: 8787, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") out.help = true;
    else if (a === "--listen") out.listen = true;
    else if (a === "--to") out.to = argv[++i] ?? null;
    else if (a === "--lang") {
      const v = argv[++i];
      if (v !== "ar" && v !== "en") fail("--lang must be ar or en.");
      out.lang = v;
    } else if (a === "--port") {
      const n = Number(argv[++i]);
      if (!Number.isInteger(n) || n < 1 || n > 65535) fail("--port must be a number from 1 to 65535.");
      out.port = n;
    } else fail(`Unknown argument ${a}. Use --help.`);
  }
  return out;
}

function loadConfig(): { config: TwilioConfig; webhookBaseSet: boolean } {
  if (process.env.NODE_ENV === "production") fail("Refusing to run with NODE_ENV=production.");
  // dotenv never overrides a value that is already set, so .env.local wins over .env.
  loadEnv({ path: path.join(backendDir, ".env.local"), quiet: true });
  loadEnv({ path: path.join(backendDir, ".env"), quiet: true });
  const env = process.env;
  const webhookBaseSet = Boolean(env.TWILIO_WEBHOOK_BASE_URL?.trim());
  const picked: NodeJS.ProcessEnv = {
    TWILIO_ACCOUNT_SID: env.TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN: env.TWILIO_AUTH_TOKEN,
    TWILIO_API_KEY_SID: env.TWILIO_API_KEY_SID,
    TWILIO_API_KEY_SECRET: env.TWILIO_API_KEY_SECRET,
    TWILIO_WHATSAPP_FROM: env.TWILIO_WHATSAPP_FROM,
    TWILIO_MESSAGING_SERVICE_SID: env.TWILIO_MESSAGING_SERVICE_SID,
    TWILIO_WEBHOOK_BASE_URL: webhookBaseSet ? env.TWILIO_WEBHOOK_BASE_URL : PLACEHOLDER_BASE,
    WHATSAPP_PAYLOAD_SECRET: env.WHATSAPP_PAYLOAD_SECRET,
  };
  const config = getTwilioConfig(picked);
  const flag = (k: string) => (env[k]?.trim() ? "set" : "MISSING");
  console.log("Config (booleans only):");
  for (const k of [
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_WHATSAPP_FROM",
    "WHATSAPP_PAYLOAD_SECRET",
    "TWILIO_WEBHOOK_BASE_URL",
  ]) {
    console.log(`  ${k}: ${flag(k)}`);
  }
  console.log(`  API key pair: ${env.TWILIO_API_KEY_SID?.trim() ? "set" : "not set (auth token used)"}`);
  if (!config) {
    fail(
      "Twilio config is missing or malformed. Check apps/backend/.env.local: TWILIO_ACCOUNT_SID (AC + 32 hex), " +
        "TWILIO_AUTH_TOKEN (32+ chars), TWILIO_WHATSAPP_FROM (+E.164), WHATSAPP_PAYLOAD_SECRET (32+ chars), " +
        "TWILIO_WEBHOOK_BASE_URL (https, no query), and the API key pair only if both are set. " +
        "See docs/whatsapp-twilio-local-test.md."
    );
  }
  if (config.from !== SANDBOX_FROM) {
    console.warn(`  WARNING: TWILIO_WHATSAPP_FROM is not the Sandbox number (${SANDBOX_FROM}).`);
  }
  if (config.messagingServiceSid) {
    console.warn("  WARNING: TWILIO_MESSAGING_SERVICE_SID is set; this script sends From the number, as the Sandbox needs.");
  }
  if (!webhookBaseSet) {
    console.warn("  NOTE: TWILIO_WEBHOOK_BASE_URL is not set: no status callbacks, and --listen cannot verify signatures.");
  }
  return { config, webhookBaseSet };
}

/** A sample order, filled through the same formatting the backend uses when it queues the message. */
const SAMPLE_ORDER = {
  ar: {
    store: "متجر الورد",
    customer: "منى",
    lines: [
      { productName: "مج حراري استانلس", variantName: "وردي", quantity: 1 },
      { productName: "شنطة قماش", variantName: null, quantity: 2 },
    ],
    address: ["شارع إحسان عبد القدوس", "مصر الجديدة", "القاهرة"],
  },
  en: {
    store: "Rose Shop",
    customer: "Mona",
    lines: [
      { productName: "Stainless travel mug", variantName: "Pink", quantity: 1 },
      { productName: "Canvas tote bag", variantName: null, quantity: 2 },
    ],
    address: ["Ihsan Abdel Quddous St", "Heliopolis", "Cairo"],
  },
} as const;

function sampleParams(lang: "ar" | "en"): TemplateParams {
  const sample = SAMPLE_ORDER[lang];
  return {
    store_name: sample.store,
    customer_name: sample.customer,
    order_number: "TB-10234",
    total: formatWhatsAppTotal("410", "EGP", lang),
    ...whatsAppOrderDetailsParams(
      {
        subtotal: "350",
        shippingCost: "60",
        discountAmount: "0",
        currency: "EGP",
        lines: sample.lines,
        addressParts: sample.address,
      },
      lang
    ),
  };
}

/**
 * The cache key of a Content template: language plus a hash of its definition
 * (body, variables, buttons), so a changed template creates a new Content
 * instead of reusing the old SID.
 */
function contentCacheKey(lang: "ar" | "en", definition: unknown): string {
  const hash = createHash("sha256").update(JSON.stringify(definition)).digest("hex").slice(0, 16);
  return `${lang}:${hash}`;
}

type Cache = Record<string, string>;

function readCache(): Cache {
  try {
    if (!existsSync(cachePath)) return {};
    const parsed = JSON.parse(readFileSync(cachePath, "utf8")) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Cache) : {};
  } catch {
    return {};
  }
}

function describeError(error: {
  code?: number | null;
  httpStatus?: number | null;
  title?: string | null;
  network?: string | null;
}): string {
  const hints: Record<number, string> = {
    63016: "window closed: send `join <code>` to the Sandbox number again.",
    63015: "this phone has not joined the Sandbox yet.",
    20003: "wrong credentials (check the account SID and auth token).",
  };
  const parts = [
    error.code ? `code ${error.code}` : null,
    error.httpStatus ? `HTTP ${error.httpStatus}` : null,
    error.network,
    error.title,
  ].filter(Boolean);
  return `${parts.join(", ")}${error.code && hints[error.code] ? ` (${hints[error.code]})` : ""}`;
}

async function send(config: TwilioConfig, webhookBaseSet: boolean, to: string, lang: "ar" | "en") {
  const e164 = to.trim();
  if (!/^\+[1-9]\d{7,14}$/.test(e164)) fail("--to must be E.164, for example +2010XXXXXXXX.");
  const template = WHATSAPP_TEMPLATES.tallaby_order_placed;
  const cache = readCache();
  const definition = toTwilioContentDefinition(template, lang);
  const cacheKey = contentCacheKey(lang, definition);
  let contentSid = cache[cacheKey];
  if (!contentSid) {
    const created = await createTwilioContent(config, definition);
    if (!created.ok) fail(`Creating the Content template failed: ${describeError(created.error)}`);
    contentSid = created.data.sid;
    cache[cacheKey] = contentSid;
    writeFileSync(cachePath, JSON.stringify(cache, null, 2));
    console.log(`Created Content template ${contentSid} (cached in apps/backend/.twilio-smoke.json).`);
  } else {
    console.log(`Reusing cached Content template ${contentSid}.`);
  }

  const messageId = randomUUID();
  const params = sampleParams(lang);
  const variables = buildTwilioContentVariables({
    template,
    params,
    quickReplyPayloads: {
      confirm: signQuickReplyPayload("confirm", messageId, config.payloadSecret),
      cancel: signQuickReplyPayload("cancel", messageId, config.payloadSecret),
    },
  });
  const form = new URLSearchParams();
  form.set("To", `whatsapp:${e164}`);
  form.set("From", `whatsapp:${config.from}`);
  form.set("ContentSid", contentSid);
  form.set("ContentVariables", JSON.stringify(variables));
  if (webhookBaseSet) form.set("StatusCallback", twilioStatusCallbackUrl(config, messageId, 1));

  console.log(`\nPreview of the message:\n${renderTemplatePreview(template, lang, params).replace(/^/gm, "  ")}`);
  const sent = await sendTwilioMessage(config, form);
  if (!sent.ok) fail(`Send failed: ${describeError(sent.error)}`);
  console.log(`\nSent. Message SID ${sent.sid} to ${maskPhone(e164)} (fake message id ${messageId}).`);
}

function short(value: string): string {
  const v = value.replace(/\s+/g, " ");
  return v.length > 80 ? `${v.slice(0, 80)}...` : v;
}

function listen(config: TwilioConfig, webhookBaseSet: boolean, port: number) {
  if (!webhookBaseSet) fail("--listen needs TWILIO_WEBHOOK_BASE_URL (the https tunnel URL) to verify signatures.");
  const kinds = new Map<string, "inbound" | "status">([
    [TWILIO_WEBHOOK_PATHS.inbound, "inbound"],
    [TWILIO_WEBHOOK_PATHS.status, "status"],
  ]);
  const MAX = 64 * 1024;
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size <= MAX) chunks.push(c);
    });
    req.on("end", () => {
      const reqUrl = new URL(req.url ?? "/", "http://localhost");
      const kind = kinds.get(reqUrl.pathname);
      if (req.method !== "POST" || !kind || size > MAX) {
        res.writeHead(404).end();
        return;
      }
      const params = parseTwilioForm(Buffer.concat(chunks).toString("utf8"));
      const signedUrl = `${config.webhookBaseUrl}${reqUrl.pathname}${reqUrl.search}`;
      const sig = req.headers["x-twilio-signature"];
      const check = checkTwilioWebhook({
        kind,
        url: signedUrl,
        params,
        signature: Array.isArray(sig) ? sig[0] : sig,
        config,
      });
      const ok = () =>
        kind === "status"
          ? res.writeHead(204).end()
          : res.writeHead(200, { "Content-Type": "text/xml" }).end('<?xml version="1.0" encoding="UTF-8"?><Response/>');
      if (!check.ok) {
        if (check.status === 403) {
          console.log(`[${kind}] 403 bad signature (is TWILIO_WEBHOOK_BASE_URL the same as the tunnel URL?)`);
          res.writeHead(403).end();
        } else {
          console.log(`[${kind}] ignored (other account or other number)`);
          ok();
        }
        return;
      }
      if (kind === "status") {
        const s = parseTwilioStatus(check.fields);
        const who = maskPhone(check.fields.To ?? "");
        console.log(`[status] ${s ? `${s.status}${s.errorCode ? ` (error ${s.errorCode})` : ""}` : "unparsed"} to ${who}`);
        ok();
        return;
      }
      const msg = parseTwilioInbound(check.fields);
      if (!msg) console.log("[inbound] unparsed message");
      else if (msg.button) {
        const v = verifyQuickReplyPayload(msg.button.payload, config.payloadSecret);
        const who = maskPhone(msg.fromPhone);
        if (!v) console.log(`[inbound] button "${short(msg.button.text ?? "")}" from ${who}: payload NOT verified`);
        else if (v.action === "confirm") console.log(`[inbound] Confirm tapped ✔ (signature ok) from ${who}`);
        else console.log(`[inbound] Cancel tapped (signature ok) from ${who}`);
      } else {
        console.log(`[inbound] text from ${maskPhone(msg.fromPhone)}: "${short(msg.text ?? "")}"`);
      }
      ok();
    });
  });
  server.listen(port, () => {
    console.log(`\nListening on http://localhost:${port}`);
    console.log(`  inbound: ${config.webhookBaseUrl}${TWILIO_WEBHOOK_PATHS.inbound}`);
    console.log(`  status : ${config.webhookBaseUrl}${TWILIO_WEBHOOK_PATHS.status}`);
    console.log("Press Ctrl+C to stop.");
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP);
    return;
  }
  if (!args.to && !args.listen) fail("Pass --to +2010XXXXXXXX (and/or --listen). Use --help.");
  const { config, webhookBaseSet } = loadConfig();
  if (args.listen) listen(config, webhookBaseSet, args.port);
  if (args.to) await send(config, webhookBaseSet, args.to, args.lang);
}

void main();
