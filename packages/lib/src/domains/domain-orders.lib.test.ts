import { describe, expect, it } from "vitest";

import { domainContactErrors, domainContactSchema } from "./domain-orders.dto";
import { failureReason, FINISHED_ORDER_SHOWN_MS, IDEMPOTENCY_WINDOW_MS, isOrderShown, nextAttemptDelayMs, reconcileDecision } from "./domain-orders.lib";

const t0 = new Date("2026-12-27T10:00:00Z");
const later = (ms: number) => new Date(t0.getTime() + ms);

describe("reconcileDecision", () => {
  it("replays inside the idempotency window, whatever name.com says", () => {
    expect(reconcileDecision({ createdAt: t0, now: later(10 * 60_000), domainOnAccount: false, successfulOrder: false })).toBe("replay");
  });

  it("records the domain once name.com has it or an order for it", () => {
    const now = later(IDEMPOTENCY_WINDOW_MS + 1);
    expect(reconcileDecision({ createdAt: t0, now, domainOnAccount: true, successfulOrder: null })).toBe("registered");
    expect(reconcileDecision({ createdAt: t0, now, domainOnAccount: null, successfulOrder: true })).toBe("registered");
  });

  it("refunds only when name.com clearly has neither", () => {
    const now = later(IDEMPOTENCY_WINDOW_MS + 1);
    expect(reconcileDecision({ createdAt: t0, now, domainOnAccount: false, successfulOrder: false })).toBe("refund");
    expect(reconcileDecision({ createdAt: t0, now, domainOnAccount: false, successfulOrder: null })).toBe("wait");
    expect(reconcileDecision({ createdAt: t0, now, domainOnAccount: null, successfulOrder: false })).toBe("wait");
  });
});

describe("nextAttemptDelayMs", () => {
  it("backs off from 2 minutes to at most an hour", () => {
    expect(nextAttemptDelayMs(0)).toBe(2 * 60_000);
    expect(nextAttemptDelayMs(3)).toBe(8 * 60_000);
    expect(nextAttemptDelayMs(50)).toBe(60 * 60_000);
  });
});

describe("isOrderShown", () => {
  it("shows open orders always and finished ones for 15 days", () => {
    const old = later(FINISHED_ORDER_SHOWN_MS + 1);
    expect(isOrderShown("connecting", t0.toISOString(), old)).toBe(true);
    expect(isOrderShown("connected", t0.toISOString(), later(86_400_000))).toBe(true);
    expect(isOrderShown("connected", t0.toISOString(), old)).toBe(false);
    expect(isOrderShown("refunded", t0.toISOString(), old)).toBe(false);
  });
});

describe("failureReason", () => {
  it("turns error codes into plain reasons", () => {
    expect(failureReason("unavailable")).toBe("taken");
    expect(failureReason("not_registered")).toBe("taken");
    expect(failureReason("price_changed")).toBe("price_changed");
    expect(failureReason("no_credit")).toBe("other");
    expect(failureReason(null)).toBe("other");
  });
});

describe("domain contact", () => {
  const valid = {
    firstName: "Omar",
    lastName: "Ali",
    address1: "12 Tahrir St",
    city: "Cairo",
    state: "Cairo",
    zip: "11511",
    country: "eg",
    phone: "01001234567",
    email: "Omar@Example.com",
  };

  it("normalises country, phone and email", () => {
    const parsed = domainContactSchema.parse(valid);
    expect(parsed.country).toBe("EG");
    expect(parsed.phone).toBe("+201001234567");
    expect(parsed.email).toBe("omar@example.com");
    expect(parsed.companyName).toBeUndefined();
  });

  it("names the failing fields", () => {
    expect(domainContactErrors(valid)).toBeNull();
    expect(domainContactErrors({ ...valid, phone: "123" })).toEqual({ phone: "phone" });
    expect(domainContactErrors({ ...valid, country: "IR" })).toEqual({ country: "blocked_country" });
    expect(domainContactErrors({ ...valid, firstName: "عمر" })).toEqual({ firstName: "invalid" });
  });
});
