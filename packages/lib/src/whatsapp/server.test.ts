import { afterEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { getWhatsAppConfig, getWhatsAppPhoneInfo, listMetaTemplates, sendWhatsAppMessage, type WhatsAppConfig } from "./graph.server";
import { buildTwilioSendForm, buildWhatsAppSendBody, type ClaimedMessage } from "./dispatch.server";
import { getTwilioConfig } from "./config.server";
import { filterWebhookForNumber } from "./webhook.server";
import { normalizeTemplateStatus, normalizeTwilioApprovalStatus, twilioContentStep, twilioSubmitStep } from "./templates-sync.server";
import { readWhatsAppTrackingToken, signWhatsAppTrackingToken } from "./tracking.server";
import { verifyQuickReplyPayload } from "./payload.lib";
import { sendErrorOutcome } from "./errors.lib";

const ENV = {
  WHATSAPP_ACCESS_TOKEN: "token-secret",
  WHATSAPP_PHONE_NUMBER_ID: "123456789012",
  WHATSAPP_WABA_ID: "987654321098",
  WHATSAPP_APP_SECRET: "app-secret",
  WHATSAPP_VERIFY_TOKEN: "verify",
  WHATSAPP_PAYLOAD_SECRET: createHash("sha256").update("payload").digest("hex"),
} as NodeJS.ProcessEnv;
const config = getWhatsAppConfig(ENV)!;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getWhatsAppConfig", () => {
  it("needs every value", () => {
    expect(config).not.toBeNull();
    expect(config.graphVersion).toBe("v27.0");
    for (const key of Object.keys(ENV)) {
      expect(getWhatsAppConfig({ ...ENV, [key]: "" })).toBeNull();
    }
    expect(getWhatsAppConfig({ ...ENV, WHATSAPP_PAYLOAD_SECRET: "short" })).toBeNull();
    expect(getWhatsAppConfig({ ...ENV, WHATSAPP_PHONE_NUMBER_ID: "abc" })).toBeNull();
    expect(getWhatsAppConfig({ ...ENV, WHATSAPP_GRAPH_VERSION: "latest" })).toBeNull();
    expect(getWhatsAppConfig({})).toBeNull();
  });
});

describe("twilioContentStep", () => {
  const sid = `HX${"c".repeat(32)}`;

  it("sends an approved template without asking Twilio", () => {
    expect(twilioContentStep({ contentSid: sid, status: "approved" })).toBe("send");
  });

  it("asks Twilio about a pending template, then follows its answer", () => {
    const row = { contentSid: sid, status: "pending" };
    expect(twilioContentStep(row)).toBe("check");
    expect(twilioContentStep(row, "approved")).toBe("send");
    expect(twilioContentStep(row, "pending")).toBe("wait");
    expect(twilioContentStep(row, "received")).toBe("wait");
    // The approval could not be read: wait, never drop the message.
    expect(twilioContentStep(row, null)).toBe("wait");
    expect(twilioContentStep(row, "rejected")).toBe("fail");
    expect(twilioContentStep(row, "paused")).toBe("fail");
  });

  it("fails a template that is missing, not submitted or refused", () => {
    expect(twilioContentStep(null)).toBe("fail");
    expect(twilioContentStep({ contentSid: null, status: "approved" })).toBe("fail");
    for (const status of ["not_submitted", "rejected", "paused", "disabled"]) {
      expect(twilioContentStep({ contentSid: sid, status })).toBe("fail");
    }
  });
});

function mockFetch(impl: (url: string, init: RequestInit) => Promise<Response> | Response) {
  const fn = vi.fn(async (url: string | URL, init?: RequestInit) => impl(String(url), init ?? {}));
  vi.stubGlobal("fetch", fn);
  return fn;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("sendWhatsAppMessage", () => {
  const body = {
    messaging_product: "whatsapp" as const,
    recipient_type: "individual" as const,
    to: "201012345678",
    type: "text" as const,
    text: { body: "hi", preview_url: false as const },
  };

  it("posts to the phone number and returns the wamid", async () => {
    const fn = mockFetch(() => json({ messages: [{ id: "wamid.1" }] }));
    expect(await sendWhatsAppMessage(config, body)).toEqual({ ok: true, wamid: "wamid.1" });
    const [url, init] = fn.mock.calls[0]!;
    expect(String(url)).toBe("https://graph.facebook.com/v27.0/123456789012/messages");
    expect((init!.headers as Record<string, string>).Authorization).toBe("Bearer token-secret");
  });

  it("returns Graph's error code and status", async () => {
    mockFetch(() => json({ error: { code: 131026, message: "Undeliverable", error_data: { details: "x" } } }, 400));
    const result = await sendWhatsAppMessage(config, body);
    expect(result).toMatchObject({ ok: false, error: { code: 131026, httpStatus: 400, network: null, title: "Undeliverable" } });
  });

  it("tells a connection error before sending from a timeout", async () => {
    mockFetch(() => {
      throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } });
    });
    const before = await sendWhatsAppMessage(config, body);
    expect(before.ok).toBe(false);
    if (!before.ok) {
      expect(before.error.network).toBe("before_send");
      expect(sendErrorOutcome(before.error, 1)).toEqual({ status: "queued", delayMs: 60_000 });
    }

    mockFetch(() => {
      throw Object.assign(new Error("aborted"), { name: "AbortError" });
    });
    const after = await sendWhatsAppMessage(config, body);
    if (!after.ok) {
      expect(after.error.network).toBe("after_send");
      expect(sendErrorOutcome(after.error, 1)).toEqual({ status: "unknown" });
    }
  });

  it("treats a 2xx without a message id as unknown", async () => {
    mockFetch(() => json({}));
    const result = await sendWhatsAppMessage(config, body);
    expect(!result.ok && sendErrorOutcome(result.error, 1)).toEqual({ status: "unknown" });
  });
});

describe("listMetaTemplates", () => {
  it("follows cursors", async () => {
    const fn = mockFetch((url) =>
      new URL(url).searchParams.get("after")
        ? json({ data: [{ id: "2", name: "b", language: "en", status: "PENDING" }] })
        : json({ data: [{ id: "1", name: "a", language: "ar", status: "APPROVED", quality_score: { score: "GREEN" } }], paging: { cursors: { after: "c1" }, next: "https://x" } })
    );
    const result = await listMetaTemplates(config);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(result.ok && result.data.map((t) => [t.name, t.status, t.quality])).toEqual([
      ["a", "approved", "GREEN"],
      ["b", "pending", null],
    ]);
  });
});

describe("getWhatsAppPhoneInfo", () => {
  it("reads the number's name, quality and limit", async () => {
    mockFetch(() => json({ verified_name: "Tallaby", quality_rating: "GREEN", messaging_limit_tier: "TIER_1K", name_status: "APPROVED" }));
    const result = await getWhatsAppPhoneInfo(config);
    expect(result.ok && result.data).toMatchObject({ displayName: "Tallaby", qualityRating: "GREEN", messagingLimit: "TIER_1K" });
  });
});

describe("buildWhatsAppSendBody", () => {
  const row: ClaimedMessage = {
    id: "0b6b7f7e-2a8c-4a3f-9f3e-1c2d3e4f5a6b",
    seller_id: "s",
    store_id: "st",
    order_id: "6f1f3b1e-1111-4222-8333-944455556666",
    event: "order_placed",
    to_phone: "201012345678",
    locale: "ar",
    kind: "template",
    template_name: "tallaby_order_placed",
    template_language: "ar",
    payload: { params: { customer_name: "Mona", order_number: "TB-1", store_name: "Rose", total: "EGP 450" } },
    attempts: 1,
    provider: "meta",
  };

  it("signs the quick replies with the message id", () => {
    const body = buildWhatsAppSendBody(row, config);
    expect(body.type).toBe("template");
    expect(body.biz_opaque_callback_data).toBe(row.id);
    const buttons = body.type === "template" ? (body.template.components as { sub_type?: string; parameters: { payload?: string }[] }[]).filter((c) => c.sub_type === "quick_reply") : [];
    expect(buttons.map((b) => verifyQuickReplyPayload(b.parameters[0]!.payload, config.payloadSecret))).toEqual([
      { action: "confirm", messageId: row.id },
      { action: "cancel", messageId: row.id },
    ]);
  });

  it("adds a tracking token that reads back to the order", () => {
    const body = buildWhatsAppSendBody({ ...row, event: "order_shipped", template_name: "tallaby_order_shipped" }, config);
    const url = body.type === "template" ? (body.template.components as { sub_type?: string; parameters: { text?: string }[] }[]).find((c) => c.sub_type === "url") : null;
    expect(readWhatsAppTrackingToken(url!.parameters[0]!.text)).toBe(row.order_id);
  });

  it("builds a text reply in the inbound's context", () => {
    const body = buildWhatsAppSendBody({ ...row, kind: "text", event: "reply", template_name: null, payload: { text: "ok", contextWamid: "wamid.in" } }, config);
    expect(body).toMatchObject({ type: "text", text: { body: "ok" }, context: { message_id: "wamid.in" } });
  });

  it("refuses to build a broken message", () => {
    expect(() => buildWhatsAppSendBody({ ...row, template_name: "nope" }, config)).toThrow();
    expect(() => buildWhatsAppSendBody({ ...row, kind: "text", payload: {} }, config)).toThrow();
  });
});

describe("buildTwilioSendForm", () => {
  const twilioConfig = getTwilioConfig({
    TWILIO_ACCOUNT_SID: `AC${"a".repeat(32)}`,
    TWILIO_AUTH_TOKEN: "t".repeat(32),
    TWILIO_WHATSAPP_FROM: "+201000000001",
    TWILIO_WEBHOOK_BASE_URL: "https://backend.example.com",
    WHATSAPP_PAYLOAD_SECRET: ENV.WHATSAPP_PAYLOAD_SECRET,
  } as NodeJS.ProcessEnv)!;
  const HX = `HX${"d".repeat(32)}`;
  const row: ClaimedMessage = {
    id: "0b6b7f7e-2a8c-4a3f-9f3e-1c2d3e4f5a6b",
    seller_id: "s",
    store_id: "st",
    order_id: "6f1f3b1e-1111-4222-8333-944455556666",
    event: "order_placed",
    to_phone: "201012345678",
    locale: "en",
    kind: "template",
    template_name: "tallaby_order_placed",
    template_language: "en",
    payload: { params: { customer_name: "Mona", order_number: "TB-1", store_name: "Rose", total: "EGP 450" } },
    attempts: 1,
    provider: "twilio",
  };

  it("sends the approved content with numbered variables and signed quick replies", () => {
    const form = buildTwilioSendForm(row, twilioConfig, HX);
    expect(form.get("To")).toBe("whatsapp:+201012345678");
    expect(form.get("From")).toBe("whatsapp:+201000000001");
    expect(form.get("MessagingServiceSid")).toBeNull();
    expect(form.get("StatusCallback")!.endsWith(`/status?m=${row.id}&a=${row.attempts}`)).toBe(true);
    expect(form.get("ContentSid")).toBe(HX);
    expect(form.get("Body")).toBeNull();
    const vars = JSON.parse(form.get("ContentVariables")!) as Record<string, string>;
    // 9 body values (tallaby_order_placed, owner 2026-12-02), then confirm and cancel.
    expect(Object.keys(vars).sort((a, b) => Number(a) - Number(b))).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"]);
    // Values the row doesn't carry (a row queued before the new copy) go as "-", never empty.
    expect(vars["4"]).toBe("-");
    expect(verifyQuickReplyPayload(vars["10"], twilioConfig.payloadSecret)).toEqual({ action: "confirm", messageId: row.id });
    expect(verifyQuickReplyPayload(vars["11"], twilioConfig.payloadSecret)).toEqual({ action: "cancel", messageId: row.id });
  });

  it("uses the messaging service instead of From when one is set", () => {
    const form = buildTwilioSendForm(row, { ...twilioConfig, messagingServiceSid: `MG${"e".repeat(32)}` }, HX);
    expect(form.get("MessagingServiceSid")).toBe(`MG${"e".repeat(32)}`);
    expect(form.has("From")).toBe(false);
  });

  it("sends a cart reminder from the reminder number only, never the messaging service", () => {
    const reminder = { ...row, event: "cart_reminder", order_id: null, template_name: "tallaby_cart_reminder", payload: { params: {}, sendId: row.id } } as ClaimedMessage;
    const both = { ...twilioConfig, messagingServiceSid: `MG${"e".repeat(32)}`, reminderFrom: "+201000000002" };
    const form = buildTwilioSendForm(reminder, both, HX);
    expect(form.get("From")).toBe("whatsapp:+201000000002");
    expect(form.has("MessagingServiceSid")).toBe(false);
    expect(() => buildTwilioSendForm(reminder, twilioConfig, HX)).toThrow();
    expect(() => buildTwilioSendForm({ ...reminder, payload: { params: {} } }, both, HX)).toThrow();
    const reply = { ...row, kind: "text", event: "reply", template_name: null, payload: { text: "ok", from: "reminder" } } as ClaimedMessage;
    expect(buildTwilioSendForm(reply, both, null).get("From")).toBe("whatsapp:+201000000002");
  });

  it("sends a text reply as Body, without context", () => {
    const form = buildTwilioSendForm(
      { ...row, kind: "text", event: "reply", template_name: null, payload: { text: "ok", contextWamid: "SMx" } },
      twilioConfig,
      null
    );
    expect(form.get("Body")).toBe("ok");
    expect(form.has("ContentSid")).toBe(false);
    expect(form.has("ContentVariables")).toBe(false);
  });

  it("refuses a template without an approved content SID, or a broken row", () => {
    expect(() => buildTwilioSendForm(row, twilioConfig, null)).toThrow();
    expect(() => buildTwilioSendForm({ ...row, template_name: "nope" }, twilioConfig, HX)).toThrow();
    expect(() => buildTwilioSendForm({ ...row, kind: "text", payload: {} }, twilioConfig, null)).toThrow();
  });
});

describe("tracking token", () => {
  it("round-trips and rejects tampering", () => {
    const id = "6f1f3b1e-1111-4222-8333-944455556666";
    const token = signWhatsAppTrackingToken(id);
    expect(readWhatsAppTrackingToken(token)).toBe(id);
    expect(readWhatsAppTrackingToken(`${token}x`)).toBeNull();
    expect(readWhatsAppTrackingToken("abc")).toBeNull();
    expect(readWhatsAppTrackingToken(null)).toBeNull();
  });
});

describe("filterWebhookForNumber", () => {
  const change = (phoneNumberId: string) => ({
    field: "messages",
    value: { metadata: { phone_number_id: phoneNumberId }, contacts: [{ wa_id: "201012345678", user_id: "EG.123" }], messages: [] },
  });

  it("drops other objects and other numbers", () => {
    expect(filterWebhookForNumber({ object: "page", entry: [] }, "1")).toBeNull();
    const out = filterWebhookForNumber(
      { object: "whatsapp_business_account", entry: [{ changes: [change("111111"), change("222222"), { field: "message_template_status_update", value: {} }] }] },
      "111111"
    )!;
    expect(out.otherNumber).toBe(1);
    expect((out.body as { entry: { changes: unknown[] }[] }).entry[0]!.changes).toHaveLength(2);
    expect(out.contacts).toEqual([{ phone: "201012345678", userId: "EG.123" }]);
  });
});

describe("normalizeTemplateStatus", () => {
  it("maps Meta's statuses", () => {
    expect(normalizeTemplateStatus("APPROVED")).toBe("approved");
    expect(normalizeTemplateStatus("IN_APPEAL")).toBe("pending");
    expect(normalizeTemplateStatus(null)).toBe("pending");
  });
});

describe("normalizeTwilioApprovalStatus", () => {
  it("maps Twilio's WhatsApp approval statuses, case-insensitively", () => {
    expect(normalizeTwilioApprovalStatus("approved")).toBe("approved");
    expect(normalizeTwilioApprovalStatus("APPROVED")).toBe("approved");
    expect(normalizeTwilioApprovalStatus("Rejected")).toBe("rejected");
    expect(normalizeTwilioApprovalStatus("paused")).toBe("paused");
    expect(normalizeTwilioApprovalStatus("disabled")).toBe("disabled");
    expect(normalizeTwilioApprovalStatus("unsubmitted")).toBe("not_submitted");
  });
  it("reads received, pending and anything unknown as pending", () => {
    expect(normalizeTwilioApprovalStatus("received")).toBe("pending");
    expect(normalizeTwilioApprovalStatus("pending")).toBe("pending");
    expect(normalizeTwilioApprovalStatus("in_review")).toBe("pending");
    expect(normalizeTwilioApprovalStatus("")).toBe("pending");
    expect(normalizeTwilioApprovalStatus(null)).toBe("pending");
    expect(normalizeTwilioApprovalStatus(undefined)).toBe("pending");
  });
});

describe("twilioSubmitStep", () => {
  const sid = `HX${"a".repeat(32)}`;
  it("creates the content when there is no row or no SID", () => {
    expect(twilioSubmitStep(null)).toBe("create");
    expect(twilioSubmitStep(undefined)).toBe("create");
    expect(twilioSubmitStep({ contentSid: null, status: "not_submitted" })).toBe("create");
  });
  it("only asks for approval when a SID exists and nothing was submitted", () => {
    expect(twilioSubmitStep({ contentSid: sid, status: "not_submitted" })).toBe("approve");
  });
  it("leaves a submitted content alone, whatever its state", () => {
    for (const status of ["pending", "approved", "rejected", "paused", "disabled"]) {
      expect(twilioSubmitStep({ contentSid: sid, status })).toBe("skip");
    }
  });
});
