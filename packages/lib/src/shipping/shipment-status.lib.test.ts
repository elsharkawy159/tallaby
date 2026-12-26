import { describe, expect, it } from "vitest";
import {
  SHIPPING_STATUSES,
  canTransition,
  isSettled,
  isShippingStatus,
  isTerminal,
  nextStatuses,
  type ShippingStatus,
} from "./shipment-status.lib";

const expectedTransitions: Record<ShippingStatus, ShippingStatus[]> = {
  pending: ["assigned", "out_for_delivery", "cancelled"],
  assigned: ["pending", "out_for_delivery", "failed", "cancelled"],
  out_for_delivery: ["delivered", "failed", "returned", "assigned"],
  delivered: [],
  failed: ["assigned", "out_for_delivery", "returned", "cancelled"],
  returned: [],
  cancelled: [],
};

describe("shipment status rules", () => {
  it.each(SHIPPING_STATUSES)("allows exactly the expected transitions from %s", (from) => {
    for (const to of SHIPPING_STATUSES) {
      expect(canTransition(from, to), to).toBe(expectedTransitions[from].includes(to));
    }
  });

  it.each(SHIPPING_STATUSES)("has consistent terminal and next statuses for %s", (status) => {
    expect(isTerminal(status)).toBe(expectedTransitions[status].length === 0);
    expect(nextStatuses(status)).toHaveLength(expectedTransitions[status].length);
  });

  it.each(SHIPPING_STATUSES)("rejects a transition from %s to itself", (status) => {
    expect(canTransition(status, status)).toBe(false);
  });

  it("returns a copy of the next statuses", () => {
    const next = nextStatuses("pending");
    next.push("delivered");
    expect(nextStatuses("pending")).toEqual(expectedTransitions.pending);
    expect(canTransition("pending", "delivered")).toBe(false);
  });
});

describe("isShippingStatus", () => {
  it.each(SHIPPING_STATUSES)("accepts %s", (status) => {
    expect(isShippingStatus(status)).toBe(true);
  });

  it.each(["", "Delivered", "shipped"])("rejects %j", (value) => {
    expect(isShippingStatus(value)).toBe(false);
  });
});

describe("isSettled", () => {
  it.each(["paid", "collected"])("accepts %s as settled", (status) => {
    expect(isSettled(status)).toBe(true);
  });

  it.each(["pending", null, undefined])("treats %j as unsettled", (status) => {
    expect(isSettled(status)).toBe(false);
  });
});
