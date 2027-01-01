import { describe, expect, it } from "vitest";
import { ORDER_STATUSES, orderStatusChoices } from "./order-status.lib";

describe("orderStatusChoices (F-108f)", () => {
  it("offers every status for an order with something to ship", () => {
    expect(orderStatusChoices({ status: "pending", isDigitalOnly: false })).toEqual([...ORDER_STATUSES]);
    expect(orderStatusChoices({ status: "pending" })).toEqual([...ORDER_STATUSES]);
  });

  it("leaves the shipping steps out for a digital-only order, unless it is already on one", () => {
    const choices = orderStatusChoices({ status: "confirmed", isDigitalOnly: true });
    for (const status of ["shipping_soon", "shipped", "out_for_delivery"]) expect(choices).not.toContain(status);
    expect(choices).toContain("delivered");
    expect(orderStatusChoices({ status: "shipped", isDigitalOnly: true })).toContain("shipped");
  });
});
