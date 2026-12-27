import { describe, expect, it } from "vitest";
import {
  anyWhatsAppProviderConfigured,
  getTwilioConfig,
  getWhatsAppProviderConfigs,
  isWhatsAppProviderConfigured,
  twilioStatusCallbackUrl,
} from "./config.server";
import { whatsAppEnvPresence } from "./graph.server";
import { isWhatsAppProvider } from "./events.lib";
import { isStaleConfirmation } from "./order-message.lib";

const T = {
  TWILIO_ACCOUNT_SID: "AC" + "a".repeat(32),
  TWILIO_AUTH_TOKEN: "t".repeat(32),
  TWILIO_WHATSAPP_FROM: "+201000000001",
  TWILIO_WEBHOOK_BASE_URL: "https://api.tallaby.com/",
  WHATSAPP_PAYLOAD_SECRET: "p".repeat(40),
} as NodeJS.ProcessEnv;

describe("twilio config", () => {
  it("reads a complete Twilio env", () => {
    expect(getTwilioConfig(T)).toMatchObject({ webhookBaseUrl: "https://api.tallaby.com", apiKeySid: null, messagingServiceSid: null });
    expect(twilioStatusCallbackUrl(getTwilioConfig(T)!, "0b6b7f7e-2a8c-4a3f-9f3e-1c2d3e4f5a6b", 2)).toBe(
      "https://api.tallaby.com/api/webhooks/twilio/whatsapp/status?m=0b6b7f7e-2a8c-4a3f-9f3e-1c2d3e4f5a6b&a=2"
    );
  });

  it("accepts an API key pair, a messaging service and a base path", () => {
    const cfg = getTwilioConfig({
      ...T,
      TWILIO_API_KEY_SID: "SK" + "b".repeat(32),
      TWILIO_API_KEY_SECRET: "s".repeat(32),
      TWILIO_MESSAGING_SERVICE_SID: "MG" + "c".repeat(32),
      TWILIO_WEBHOOK_BASE_URL: "https://x.com/base/",
    });
    expect(cfg).toMatchObject({ apiKeySid: "SK" + "b".repeat(32), messagingServiceSid: "MG" + "c".repeat(32), webhookBaseUrl: "https://x.com/base" });
  });

  it("treats a malformed value as not configured", () => {
    for (const bad of [
      { TWILIO_ACCOUNT_SID: "AC123" },
      { TWILIO_WHATSAPP_FROM: "201000000001" },
      { TWILIO_WEBHOOK_BASE_URL: "http://x.com" },
      { TWILIO_WEBHOOK_BASE_URL: "https://x.com/?a=1" },
      { TWILIO_MESSAGING_SERVICE_SID: "MG1" },
      { TWILIO_API_KEY_SID: "SK" + "b".repeat(32) },
      { WHATSAPP_PAYLOAD_SECRET: "short" },
      { TWILIO_AUTH_TOKEN: "" },
    ])
      expect(getTwilioConfig({ ...T, ...bad })).toBeNull();
  });

  it("reads the reminder number, and drops one that is malformed or the main number", () => {
    const from = (value?: string) => getTwilioConfig({ ...T, TWILIO_WHATSAPP_REMINDER_FROM: value })?.reminderFrom;
    expect(from("+201000000002")).toBe("+201000000002");
    expect(from()).toBeNull();
    expect(from("201000000002")).toBeNull();
    expect(from(T.TWILIO_WHATSAPP_FROM)).toBeNull();
  });

  it("reports each provider", () => {
    expect(getWhatsAppProviderConfigs(T)).toMatchObject({ meta: null, twilio: expect.any(Object) });
    expect(isWhatsAppProviderConfigured("meta", T)).toBe(false);
    expect(isWhatsAppProviderConfigured("twilio", T)).toBe(true);
    expect(anyWhatsAppProviderConfigured(T)).toBe(true);
    expect(anyWhatsAppProviderConfigured({})).toBe(false);
    expect(whatsAppEnvPresence(T)).toMatchObject({ TWILIO_ACCOUNT_SID: true, TWILIO_API_KEY_SID: false, WHATSAPP_ACCESS_TOKEN: false });
    expect(JSON.stringify(whatsAppEnvPresence(T))).not.toContain(T.TWILIO_AUTH_TOKEN!);
  });

  it("knows the providers and stale confirmations", () => {
    expect(isWhatsAppProvider("twilio")).toBe(true);
    expect(isWhatsAppProvider("sms")).toBe(false);
    expect(isStaleConfirmation("tallaby_order_placed", "confirmed")).toBe(true);
    expect(isStaleConfirmation("tallaby_order_placed", "pending")).toBe(false);
    expect(isStaleConfirmation("tallaby_order_received", "cancelled")).toBe(false);
  });
});
