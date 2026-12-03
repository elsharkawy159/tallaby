import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { generateWebhookSecret, signWebhookBody, verifyWebhookSignature } from "./signature.lib";
import { createWebhookSchema, shouldTurnOff, WEBHOOK_MAX_ATTEMPTS, webhookRetryDelay } from "./webhooks.lib";

describe("retry schedule", () => {
  it("waits 1 m, 5 m, 30 m, 2 h, 12 h and 24 h, then stops", () => {
    expect(WEBHOOK_MAX_ATTEMPTS).toBe(7);
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(webhookRetryDelay)).toEqual([60, 300, 1800, 7200, 43_200, 86_400, null, null]);
  });

  it("turns a webhook off after 3 days of only failures", () => {
    const now = new Date("2026-12-03T12:00:00Z");
    expect(shouldTurnOff(null, now)).toBe(false);
    expect(shouldTurnOff("2026-11-30T12:00:01Z", now)).toBe(false);
    expect(shouldTurnOff("2026-11-30T12:00:00Z", now)).toBe(true);
  });
});

describe("signature", () => {
  const now = new Date("2026-12-03T12:00:00.900Z");
  const body = '{"id":"1","data":{"name":"منى"}}';

  it("is the documented HMAC: hex SHA-256 of \"t.body\"", () => {
    const t = Math.floor(now.getTime() / 1000);
    const expected = createHmac("sha256", "tby_whsec_test").update(`${t}.${body}`).digest("hex");
    expect(signWebhookBody(body, "tby_whsec_test", now)).toBe(`t=${t},v1=${expected}`);
  });

  it("verifies only the same body, secret and a recent time", () => {
    const secret = generateWebhookSecret();
    const header = signWebhookBody(body, secret, now);
    expect(verifyWebhookSignature(body, header, secret, { now })).toBe(true);
    expect(verifyWebhookSignature(`${body} `, header, secret, { now })).toBe(false);
    expect(verifyWebhookSignature(body, header, generateWebhookSecret(), { now })).toBe(false);
    expect(verifyWebhookSignature(body, header, secret, { now: new Date(now.getTime() + 301_000) })).toBe(false);
    expect(verifyWebhookSignature(body, header.replace("t=1", "t=2"), secret, { now })).toBe(false);
    for (const bad of [null, "", "v1=abc", `${header},v1=00`, header.slice(0, -1)]) expect(verifyWebhookSignature(body, bad, secret, { now })).toBe(false);
  });
});

describe("createWebhookSchema", () => {
  it("keeps each event once, hides the customer by default and refuses anything else", () => {
    const parsed = createWebhookSchema.parse({ url: " https://a.example.com ", events: ["product.updated", "order.created", "order.created"] });
    expect(parsed).toEqual({ url: "https://a.example.com", events: ["order.created", "product.updated"], includeCustomer: false });
    for (const bad of [{ events: [] }, { events: ["order.paid"] }, { events: ["order.created"], storeId: "x" }, { url: "" }]) {
      expect(createWebhookSchema.safeParse({ url: "https://a.example.com", events: ["order.created"], ...bad }).success).toBe(false);
    }
  });
});
