import { describe, expect, it } from "vitest";
import {
  checkTwilioWebhook,
  isTwilioReminderInbound,
  parseTwilioForm,
  parseTwilioInbound,
  parseTwilioStatus,
  planTwilioStatus,
} from "./twilio-inbound.lib";
import { twilioSignature } from "./signature.lib";

const config = { accountSid: "AC" + "1".repeat(32), authToken: "t".repeat(32), from: "+15551234567", reminderFrom: "+15557654321" };
const URL = "https://backend.example.com/api/webhooks/twilio/whatsapp";
const sid = "SM" + "c".repeat(32);

function signed(kind: "inbound" | "status", fields: Record<string, string>, sigOverride?: string | null) {
  const params = Object.entries(fields) as [string, string][];
  return checkTwilioWebhook({
    kind,
    url: URL,
    params,
    signature: sigOverride === undefined ? twilioSignature(URL, params, config.authToken) : sigOverride,
    config,
  });
}

describe("checkTwilioWebhook", () => {
  const base = { AccountSid: config.accountSid, To: "whatsapp:+15551234567", Body: "مرحبا +1" };
  it("accepts a valid signature", () => {
    expect(signed("inbound", base)).toEqual({ ok: true, fields: base });
  });
  it("rejects a bad or missing signature", () => {
    expect(signed("inbound", base, "AAAAAAAAAAAAAAAAAAAAAAAAAAA=")).toEqual({ ok: false, status: 403 });
    expect(signed("inbound", base, null)).toEqual({ ok: false, status: 403 });
  });
  it("ignores another account", () => {
    expect(signed("inbound", { ...base, AccountSid: "AC" + "2".repeat(32) })).toEqual({ ok: false, status: "ignore" });
  });
  it("accepts one written to the reminder number, and tells them apart", () => {
    const reminder = { ...base, To: `whatsapp:${config.reminderFrom}` };
    expect(signed("inbound", reminder).ok).toBe(true);
    expect(isTwilioReminderInbound(reminder, config)).toBe(true);
    expect(isTwilioReminderInbound(base, config)).toBe(false);
    expect(isTwilioReminderInbound(reminder, { ...config, reminderFrom: null })).toBe(false);
  });
  it("ignores an inbound message to another number, but not a status callback", () => {
    const other = { ...base, To: "whatsapp:+15559999999" };
    expect(signed("inbound", other)).toEqual({ ok: false, status: "ignore" });
    expect(signed("status", other).ok).toBe(true);
  });
});

describe("parseTwilioForm", () => {
  it("decodes entries and tolerates garbage", () => {
    expect(parseTwilioForm("a=1&b=%D9%85+x")).toEqual([
      ["a", "1"],
      ["b", "م x"],
    ]);
    expect(parseTwilioForm("")).toEqual([]);
  });
});

describe("parseTwilioInbound", () => {
  it("parses a button tap", () => {
    const payload = "TB1.c.abc";
    expect(
      parseTwilioInbound({
        MessageSid: "SM" + "a".repeat(32),
        From: "whatsapp:+201012345678",
        WaId: "201012345678",
        MessageType: "button",
        ButtonPayload: payload,
        ButtonText: "Confirm order",
        OriginalRepliedMessageSid: "SM" + "b".repeat(32),
      })
    ).toMatchObject({
      type: "button",
      fromPhone: "201012345678",
      waUserId: null,
      contextWamid: "SM" + "b".repeat(32),
      button: { payload, text: "Confirm order" },
      text: null,
    });
  });
  it("parses typed text and falls back to From", () => {
    expect(
      parseTwilioInbound({ MessageSid: "SM" + "a".repeat(32), From: "whatsapp:+201012345678", Body: "STOP" })
    ).toMatchObject({ type: "text", text: "STOP", fromPhone: "201012345678" });
  });
  it("rejects a bad SID or a missing phone", () => {
    expect(parseTwilioInbound({ MessageSid: "bad", WaId: "201012345678" })).toBeNull();
    expect(parseTwilioInbound({ MessageSid: "SM" + "a".repeat(32), Body: "x" })).toBeNull();
  });
});

describe("parseTwilioStatus", () => {
  it("parses status and error code", () => {
    expect(parseTwilioStatus({ MessageSid: sid, MessageStatus: "undelivered", ErrorCode: "63018" })).toEqual({
      messageSid: sid,
      status: "undelivered",
      errorCode: 63018,
    });
    expect(parseTwilioStatus({ MessageSid: sid, MessageStatus: "bogus" })).toBeNull();
    expect(parseTwilioStatus({ MessageSid: "x", MessageStatus: "sent" })).toBeNull();
  });
});

describe("planTwilioStatus", () => {
  const plan = planTwilioStatus;
  it("follows the status rules", () => {
    expect(plan({ status: "sending", attempts: 1, metaCostMicros: null }, { messageSid: sid, status: "accepted", errorCode: null })).toEqual({ kind: "none" });
    expect(plan({ status: "sending", attempts: 1, metaCostMicros: null }, { messageSid: sid, status: "sent", errorCode: null })).toEqual({ kind: "advance", to: "sent", priceNow: true });
    expect(plan({ status: "sent", attempts: 1, metaCostMicros: 3600 }, { messageSid: sid, status: "delivered", errorCode: null })).toEqual({ kind: "advance", to: "delivered", priceNow: false });
    expect(plan({ status: "sent", attempts: 1, metaCostMicros: 3600 }, { messageSid: sid, status: "undelivered", errorCode: 63018 })).toEqual({ kind: "requeue", delayMs: 60_000 });
    expect(plan({ status: "sent", attempts: 5, metaCostMicros: 3600 }, { messageSid: sid, status: "failed", errorCode: 63018 })).toEqual({ kind: "fail", code: 63018 });
    expect(plan({ status: "sent", attempts: 1, metaCostMicros: 3600 }, { messageSid: sid, status: "failed", errorCode: 63016 })).toEqual({ kind: "fail", code: 63016 });
    expect(plan({ status: "queued", attempts: 1, metaCostMicros: 3600 }, { messageSid: sid, status: "undelivered", errorCode: 63018 })).toEqual({ kind: "none" });
    expect(plan({ status: "delivered", attempts: 1, metaCostMicros: 3600 }, { messageSid: sid, status: "failed", errorCode: 63016 })).toEqual({ kind: "none" });
    expect(plan({ status: "unknown", attempts: 1, metaCostMicros: null }, { messageSid: sid, status: "failed", errorCode: 63018 })).toEqual({ kind: "fail", code: 63018 });
  });
  it("ignores a repeated or older progress status", () => {
    expect(plan({ status: "read", attempts: 1, metaCostMicros: 1 }, { messageSid: sid, status: "delivered", errorCode: null })).toEqual({ kind: "none" });
  });
});
