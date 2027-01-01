import { describe, expect, it } from "vitest";
import {
  adRequestStatus,
  affiliateCommissionStatus,
  fulfillmentAgreementStatus,
  fulfillmentReviewStatus,
  fulfillmentServiceStatus,
  orderStatus,
  paymentStatus,
  productStatus,
  sellerStatus,
  shipmentStatus,
  walletPayoutStatus,
  walletStatus,
  walletTopUpStatus,
} from "@workspace/db/schema";
import { LEAD_STATUSES } from "@workspace/lib/sales/leads";
import { WHATSAPP_MESSAGE_STATUSES } from "@workspace/lib/whatsapp/admin";
import { STATUS_MAP, statusMeta, type StatusKind } from "./status";

const ENUMS: [StatusKind, readonly string[]][] = [
  ["order", orderStatus.enumValues],
  ["payment", paymentStatus.enumValues],
  ["wallet", walletStatus.enumValues],
  ["topUp", walletTopUpStatus.enumValues],
  ["payout", walletPayoutStatus.enumValues],
  ["product", productStatus.enumValues],
  ["seller", sellerStatus.enumValues],
  ["request", [...adRequestStatus.enumValues, ...fulfillmentServiceStatus.enumValues, ...fulfillmentReviewStatus.enumValues, ...fulfillmentAgreementStatus.enumValues]],
  ["ad", adRequestStatus.enumValues],
  ["commission", affiliateCommissionStatus.enumValues],
  ["shipment", shipmentStatus.enumValues],
  // CHECK constraints in the schema, which carry no enum object.
  ["salesMember", ["invited", "active", "paused", "ended"]],
  ["lead", LEAD_STATUSES],
  ["site", ["draft", "published", "unpublished"]],
  ["store", ["active", "archived", "suspended"]],
  ["domain", ["pending", "active", "failed"]],
  ["review", ["pending", "approved", "rejected", "flagged"]],
  ["message", WHATSAPP_MESSAGE_STATUSES],
  ["messageTemplate", ["not_submitted", "pending", "approved", "rejected", "paused", "disabled"]],
  ["aiCall", ["ok", "error", "blocked"]],
  ["integration", ["connected", "error", "disconnected"]],
  ["payout", ["requested", "paid", "rejected", "cancelled", "reversed"]],
  ["request", ["requested", "enabled", "declined", "new", "in_progress", "ready", "submitted", "verified", "rejected"]],
];

describe("statusMeta", () => {
  it.each(ENUMS)("covers every %s status in the database", (kind, values) => {
    for (const value of values) expect(Object.keys(STATUS_MAP[kind]), value).toContain(value);
  });

  it("gives the label and tone", () => {
    expect(statusMeta("order", "payment_processing")).toEqual({ label: "Awaiting payment", tone: "warning" });
    expect(statusMeta("site", "published")).toEqual({ label: "Published", tone: "success" });
  });

  it("shows an unknown status as its own text, neutral", () => {
    expect(statusMeta("order", "lost_in_transit")).toEqual({ label: "Lost in transit", tone: "neutral" });
    expect(statusMeta("order", "constructor")).toEqual({ label: "Constructor", tone: "neutral" });
    expect(statusMeta("order", null)).toEqual({ label: "—", tone: "neutral" });
  });
});
