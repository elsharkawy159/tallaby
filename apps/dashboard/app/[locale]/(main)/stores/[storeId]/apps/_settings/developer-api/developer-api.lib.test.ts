import { describe, expect, it } from "vitest";
import { API_KEY_SCOPES, MAX_API_KEYS_PER_STORE } from "@workspace/lib/agents/api-keys";
import { WEBHOOK_DELIVERY_STATUSES, WEBHOOK_EVENTS, WEBHOOK_SEND_ERRORS, WEBHOOK_TEST_EVENT, WEBHOOK_URL_PROBLEMS } from "@workspace/lib/webhooks";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { hasOrderEvent, keyExpiresAt, keyLimitReached, messageKey, quickUrlProblem, sendErrorKey, WEBHOOK_STATE_TONES, webhookState } from "./developer-api.lib";

describe("developer api helpers", () => {
  it("counts only keys that still work against the limit", () => {
    const keys = (n: number, expired: boolean) => Array.from({ length: n }, () => ({ expired }));
    expect(keyLimitReached(keys(MAX_API_KEYS_PER_STORE, false))).toBe(true);
    expect(keyLimitReached([...keys(MAX_API_KEYS_PER_STORE - 1, false), ...keys(5, true)])).toBe(false);
  });

  it("works out when a key expires", () => {
    const now = new Date("2026-12-03T10:00:00Z");
    expect(keyExpiresAt(null, now)).toBeNull();
    expect(keyExpiresAt(365, now)).toBe("2027-12-03T10:00:00.000Z");
  });

  it("catches a bad address before sending it", () => {
    expect(quickUrlProblem("")).toBe("invalid");
    expect(quickUrlProblem("example.com/hook")).toBe("invalid");
    expect(quickUrlProblem("http://example.com")).toBe("https_only");
    expect(quickUrlProblem("  https://example.com/hook ")).toBeNull();
  });

  it("offers customer details only with order events", () => {
    expect(hasOrderEvent(["product.created", "order.updated"])).toBe(true);
    expect(hasOrderEvent(["product.created"])).toBe(false);
  });

  it("names a webhook's state", () => {
    const on = { enabled: true, disabledReason: null, failingSince: null, lastAttemptAt: null };
    expect(webhookState(on)).toBe("waiting");
    expect(webhookState({ ...on, lastAttemptAt: "2026-12-03" })).toBe("working");
    expect(webhookState({ ...on, lastAttemptAt: "2026-12-03", failingSince: "2026-12-02" })).toBe("failing");
    expect(webhookState({ ...on, enabled: false, disabledReason: "seller", failingSince: "2026-12-02" })).toBe("off");
    expect(webhookState({ ...on, enabled: false, disabledReason: "failures" })).toBe("turnedOff");
  });

  it("explains unknown errors in general words", () => {
    expect(sendErrorKey(null)).toBeNull();
    expect(sendErrorKey("timeout")).toBe("timeout");
    expect(sendErrorKey("store_deleted")).toBe("other");
  });

  it("has words for every permission, event, state, status, problem and error", () => {
    for (const { developerApi: m } of [ar, en]) {
      expect(Object.keys(m.permissions)).toEqual(expect.arrayContaining(API_KEY_SCOPES.map(messageKey)));
      expect(Object.keys(m.events).sort()).toEqual([...WEBHOOK_EVENTS, WEBHOOK_TEST_EVENT].map(messageKey).sort());
      expect(Object.keys(m.webhooks.states).sort()).toEqual(Object.keys(WEBHOOK_STATE_TONES).sort());
      expect(Object.keys(m.deliveries.statuses).sort()).toEqual([...WEBHOOK_DELIVERY_STATUSES].sort());
      expect(Object.keys(m.urlProblems).sort()).toEqual([...WEBHOOK_URL_PROBLEMS].sort());
      expect(Object.keys(m.sendErrors).sort()).toEqual([...WEBHOOK_SEND_ERRORS, "webhook_off", "plan_required", "other"].sort());
    }
  });
});
