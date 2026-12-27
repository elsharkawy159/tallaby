import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The database is a fake that records each statement of the status callback
// transaction and never connects; the SQL itself runs in outbox-twilio.integration.test.ts.
const fake = vi.hoisted(() => {
  const state = { queries: [] as unknown[] };
  const tx = { execute: async (query: unknown) => (state.queries.push(query), []) };
  return { state, db: { transaction: async <T,>(fn: (t: typeof tx) => Promise<T>) => fn(tx) } };
});
vi.mock("@workspace/db", async (importOriginal) => ({ ...(await importOriginal<typeof import("@workspace/db")>()), db: fake.db }));
vi.mock("./settings.server", () => ({ getWhatsAppSettings: async () => null }));

import { getTwilioConfig } from "./config.server";
import { checkTwilioWebhook, parseTwilioForm } from "./twilio-inbound.lib";
import { twilioSignature } from "./signature.lib";
import { twilioStatusCallbackUrl } from "./config.server";
import {
  handleTwilioStatusCallback,
  TWILIO_EMPTY_TWIML,
  twilioAttemptHint,
  twilioMessageIdHint,
  twilioStatusCost,
  twilioWebhookUrl,
} from "./twilio-webhook.server";

const config = getTwilioConfig({
  TWILIO_ACCOUNT_SID: `AC${"a".repeat(32)}`,
  TWILIO_AUTH_TOKEN: "t".repeat(32),
  TWILIO_WHATSAPP_FROM: "+201000000001",
  TWILIO_WEBHOOK_BASE_URL: "https://backend.example.com/",
  WHATSAPP_PAYLOAD_SECRET: "p".repeat(40),
} as NodeJS.ProcessEnv)!;
const ID = "0b8e2a36-6c1f-4f7e-9a51-2a8f1d3c4b5e";

describe("twilioWebhookUrl", () => {
  it("uses the configured base and our path, never the request host", () => {
    expect(twilioWebhookUrl(config, "inbound", "http://10.0.0.5:3001/api/webhooks/twilio/whatsapp")).toBe(
      "https://backend.example.com/api/webhooks/twilio/whatsapp"
    );
    expect(twilioWebhookUrl(config, "status", `http://evil.example/anything?m=${ID}&a=1`)).toBe(
      `https://backend.example.com/api/webhooks/twilio/whatsapp/status?m=${ID}&a=1`
    );
  });

  it("verifies a status callback signed on the callback URL Twilio was given", () => {
    // The exact URL the dispatcher gave Twilio for attempt 2.
    const signedUrl = twilioStatusCallbackUrl(config, ID, 2);
    expect(signedUrl).toBe(`https://backend.example.com/api/webhooks/twilio/whatsapp/status?m=${ID}&a=2`);
    const params: [string, string][] = [
      ["AccountSid", config.accountSid],
      ["MessageSid", `SM${"c".repeat(32)}`],
      ["MessageStatus", "delivered"],
    ];
    const raw = new URLSearchParams(params).toString();
    const signature = twilioSignature(signedUrl, params, config.authToken);
    const check = (requestUrl: string) =>
      checkTwilioWebhook({ kind: "status", url: twilioWebhookUrl(config, "status", requestUrl), params: parseTwilioForm(raw), signature, config });
    expect(check(`http://127.0.0.1:3001/api/webhooks/twilio/whatsapp/status?m=${ID}&a=2`).ok).toBe(true);
    // Another query is another URL: a changed attempt or an extra parameter fails.
    expect(check(`http://127.0.0.1:3001/api/webhooks/twilio/whatsapp/status?m=${ID}&a=3`)).toEqual({ ok: false, status: 403 });
    expect(check(`http://127.0.0.1:3001/api/webhooks/twilio/whatsapp/status?m=${ID}&a=2&x=1`)).toEqual({ ok: false, status: 403 });
    expect(check(`http://127.0.0.1:3001/api/webhooks/twilio/whatsapp/status`)).toEqual({ ok: false, status: 403 });
  });

  it("survives a malformed request URL", () => {
    expect(twilioWebhookUrl(config, "inbound", "not a url")).toBe("https://backend.example.com/api/webhooks/twilio/whatsapp");
  });
});

describe("twilioMessageIdHint", () => {
  it("keeps only a uuid", () => {
    expect(twilioMessageIdHint(ID)).toBe(ID);
    expect(twilioMessageIdHint(ID.toUpperCase())).toBe(ID);
    expect(twilioMessageIdHint(null)).toBeNull();
    expect(twilioMessageIdHint(undefined)).toBeNull();
    expect(twilioMessageIdHint("")).toBeNull();
    expect(twilioMessageIdHint(`${ID}'; DROP TABLE x;--`)).toBeNull();
    expect(twilioMessageIdHint("1")).toBeNull();
  });
});

describe("twilioAttemptHint", () => {
  it("keeps only an integer 1–99", () => {
    expect(twilioAttemptHint("1")).toBe(1);
    expect(twilioAttemptHint("5")).toBe(5);
    expect(twilioAttemptHint("99")).toBe(99);
    for (const bad of [null, undefined, "", "0", "100", "-1", "01", "1.5", "1e1", " 1", "a", "2;"]) {
      expect(twilioAttemptHint(bad)).toBeNull();
    }
  });
});

describe("twilioStatusCost", () => {
  const settings = { metaRateMicros: { utility: 3600, marketing: 64400 }, twilioFeeMicros: 5000 };
  it("prices a template at Meta's utility rate plus Twilio's fee", () => {
    expect(twilioStatusCost("template", settings)).toEqual({ metaCostMicros: 3600, providerFeeMicros: 5000 });
  });
  it("prices the cart reminder at the marketing rate", () => {
    expect(twilioStatusCost("template", settings, "tallaby_cart_reminder")).toEqual({ metaCostMicros: 64400, providerFeeMicros: 5000 });
    expect(twilioStatusCost("template", settings, "tallaby_order_placed")).toEqual({ metaCostMicros: 3600, providerFeeMicros: 5000 });
  });
  it("charges Meta nothing for a free-form reply", () => {
    expect(twilioStatusCost("text", settings)).toEqual({ metaCostMicros: 0, providerFeeMicros: 5000 });
  });
  it("uses 0 when the utility rate is missing", () => {
    expect(twilioStatusCost("template", { metaRateMicros: {}, twilioFeeMicros: 0 })).toEqual({ metaCostMicros: 0, providerFeeMicros: 0 });
  });
  it("prices nothing while the settings can't be read", () => {
    expect(twilioStatusCost("template", null)).toBeNull();
  });
});

describe("TWILIO_EMPTY_TWIML", () => {
  it("is the empty TwiML response", () => {
    expect(TWILIO_EMPTY_TWIML).toBe('<?xml version="1.0" encoding="UTF-8"?><Response/>');
  });
});

describe("handleTwilioStatusCallback row match (final review)", () => {
  const dialect = new PgDialect();
  const selectText = () => dialect.sqlToQuery(fake.state.queries[0] as SQL).sql.replace(/\s+/g, " ");
  const SID = `SM${"b".repeat(32)}`;
  beforeEach(() => {
    fake.state.queries = [];
  });

  it("never matches a queued row through the ?m=&a= hint", async () => {
    expect(await handleTwilioStatusCallback({ messageSid: SID, status: "sent", errorCode: null }, ID, "1")).toBe("unmatched");
    expect(selectText()).toMatch(/OR \(wamid IS NULL AND id = \$\d+::uuid AND attempts = \$\d+::int AND status <> 'queued'\)/);
  });

  it("leaves the SID match unchanged (a queued row is never filtered there)", async () => {
    expect(await handleTwilioStatusCallback({ messageSid: SID, status: "failed", errorCode: 63016 }, null, null)).toBe("unmatched");
    const text = selectText();
    expect(text).toMatch(/AND \(wamid = \$\d+ \)/);
    expect(text).not.toContain("<> 'queued'");
  });
});
