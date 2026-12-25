import { JOB_OUTBOX_SWITCH, outboxDedupeKey } from "@workspace/db/outbox";
import { describe, expect, it } from "vitest";
import { PLATFORM_SWITCHES } from "../stores/platform-switches.lib";
import { orderPaidJobs, orderPlacedJobs, orderStatusJobs } from "./follow-ups.lib";

const order = { orderId: "11111111-1111-4111-8111-111111111111", storeId: "22222222-2222-4222-8222-222222222222" };
const kinds = (jobs: { kind: string }[]) => jobs.map((job) => job.kind);

describe("order follow-up jobs", () => {
  it("lists the switch packages/db reads", () => {
    expect(PLATFORM_SWITCHES).toContain(JOB_OUTBOX_SWITCH);
  });

  it("sends a new order's confirmation, seller mail and WhatsApp receipt", () => {
    expect(kinds(orderPlacedJobs(order, { isTest: false, awaitingPayment: false }))).toEqual([
      "order-confirmation-email",
      "seller-order-email",
      "order-whatsapp",
    ]);
  });

  it("sends the buyer of a test order nothing", () => {
    expect(kinds(orderPlacedJobs(order, { isTest: true, awaitingPayment: false }))).toEqual(["seller-order-email"]);
  });

  it("holds the seller's mail and the receipt until an online payment", () => {
    expect(kinds(orderPlacedJobs(order, { isTest: false, awaitingPayment: true }))).toEqual(["order-confirmation-email"]);
    expect(kinds(orderPaidJobs(order))).toEqual(["digital-delivery", "seller-order-email", "order-whatsapp"]);
  });

  it("has only the messages an event asks for, each under its own name", () => {
    expect(orderStatusJobs(order, { email: null, cancelledBy: "system", whatsApp: null })).toEqual([]);
    const jobs = orderStatusJobs(order, { email: "cancelled", cancelledBy: "seller", whatsApp: "order_cancelled" });
    expect(kinds(jobs)).toEqual(["order-status-email", "order-whatsapp"]);
    expect(new Set(jobs.map(outboxDedupeKey)).size).toBe(2);
  });
});
