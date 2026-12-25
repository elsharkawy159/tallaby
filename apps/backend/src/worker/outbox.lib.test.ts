import { describe, expect, it } from "vitest";
import { isOldNews, isOutboxKind, JOB_POLICIES, jobErrorText, retryDelaySeconds, RUN_LEASE_SECONDS } from "./outbox.lib";

describe("outbox policies", () => {
  it("never lets a handler outlive its lease, so a living run is never taken back", () => {
    for (const policy of Object.values(JOB_POLICIES)) expect(policy.timeoutSeconds).toBeLessThan(RUN_LEASE_SECONDS);
  });

  it("doubles the wait up to an hour and spreads it out", () => {
    const policy = JOB_POLICIES["order-confirmation-email"];
    expect([1, 2, 3].map((attempt) => retryDelaySeconds(policy, attempt, 0))).toEqual([30, 60, 120]);
    expect(retryDelaySeconds(policy, 1, 1)).toBe(15);
    expect(retryDelaySeconds(policy, 50, 0)).toBe(3600);
  });

  it("knows its own kinds only", () => {
    expect(isOutboxKind("digital-delivery")).toBe(true);
    for (const kind of ["toString", "constructor", ""]) expect(isOutboxKind(kind)).toBe(false);
  });
});

describe("isOldNews", () => {
  it("lets every message through while it is still true", () => {
    for (const [event, status] of [["placed", "pending"], ["placed", "delivered"], ["order_placed", null], ["order_confirmed", "shipping_soon"], ["shipped", "out_for_delivery"], ["order_shipped", "shipped"], ["delivered", "delivered"], ["delivered", "refund_requested"], ["cancelled", "cancelled"]] as const)
      expect(isOldNews(event, status), `${event} at ${status}`).toBe(false);
  });

  it("stops what is no longer true", () => {
    for (const [event, status] of [["placed", "cancelled"], ["order_confirmed", "shipped"], ["shipped", "delivered"], ["order_out_for_delivery", "returned"], ["delivered", "refunded"], ["order_cancelled", "confirmed"]] as const)
      expect(isOldNews(event, status), `${event} at ${status}`).toBe(true);
  });
});

describe("jobErrorText", () => {
  it("keeps no address, phone or statement", () => {
    expect(jobErrorText(new Error("Invalid `to`: Omar <buyer@example.com>"))).toBe("Invalid `to`: Omar <[email]>");
    expect(jobErrorText(new Error("no WhatsApp for +20 101 234 5678"))).toBe("no WhatsApp for [number]");
    expect(jobErrorText(new Error('Failed query: select "x"\nparams: secret'))).toBe("database error");
  });

  it("is always a short text", () => {
    expect(jobErrorText(new Error("x".repeat(900)))).toHaveLength(300);
    expect(jobErrorText(undefined)).toBe("undefined");
    expect(jobErrorText(new TypeError(""))).toBe("TypeError");
  });
});
