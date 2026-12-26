import { describe, expect, it } from "vitest";
import { bpsPercent, destinationLines, payTab, payTabs, payoutView, refundReasonLabel, saleStatusLabel, writtenReason } from "./tallaby-pay.lib";

describe("Admin › Tallaby Pay display helpers", () => {
  it("shows basis points as a percent", () => {
    expect(bpsPercent(300)).toBe("3%");
    expect(bpsPercent(275)).toBe("2.75%");
    expect(bpsPercent(250)).toBe("2.5%");
    expect(bpsPercent(0)).toBe("0%");
  });

  it("lists every field of each destination, IBAN labelled as such", () => {
    expect(destinationLines({ method: "bank", holderName: "Mona Ali", bankName: "CIB", accountNumber: "EG380019000500000000263180002" })).toContainEqual({
      label: "IBAN",
      value: "EG380019000500000000263180002",
      mono: true,
    });
    expect(destinationLines({ method: "mobile_wallet", holderName: "Mona Ali", provider: "vodafone_cash", phone: "01012345678" })[0]).toEqual({
      label: "Method",
      value: "Vodafone Cash",
    });
    expect(destinationLines({ method: "instapay", holderName: "Mona Ali", address: "mona@instapay" }).map((l) => l.label)).toEqual([
      "Method",
      "Holder",
      "Address",
    ]);
  });

  it("labels a sale by where its money is", () => {
    expect(saleStatusLabel({ status: "refunded", refundState: null, orderStatus: "cancelled" }).label).toBe("Refunded");
    expect(saleStatusLabel({ status: "pending", refundState: "requested", orderStatus: "cancelled" })).toEqual({
      label: "Refund requested",
      tone: "warning",
    });
    expect(saleStatusLabel({ status: "pending", refundState: null, orderStatus: "shipped" }).label).toBe("Pending delivery");
    expect(saleStatusLabel({ status: "available", refundState: null, orderStatus: "delivered" }).tone).toBe("success");
  });

  it("explains the refund reasons the system writes", () => {
    expect(refundReasonLabel("paid_after_cancel")).toBe("Paid after the order was cancelled");
    expect(refundReasonLabel("seller_cancelled")).toBe("Seller cancelled the order");
    expect(refundReasonLabel(null)).toBe("Seller asked for a refund");
  });

  it("marks one tab for each address, with badges only on the queues", () => {
    expect(payTab("/tallaby-pay")).toBe("/tallaby-pay");
    expect(payTab("/tallaby-pay/payouts")).toBe("/tallaby-pay/payouts");
    expect(payTab("/tallaby-pay/payouts/1")).toBe("/tallaby-pay/payouts");
    const badges = payTabs({ openPayouts: 3, refunds: 2, kyc: 1 }).filter((tab) => tab.count);
    expect(badges.map((tab) => [tab.label, tab.count])).toEqual([["Withdrawals", 3], ["Refunds", 2], ["Identity checks", 1]]);
    expect(payTabs(null).some((tab) => tab.count)).toBe(false);
  });

  it("opens the waiting withdrawals, and the history for a view or an old page link", () => {
    expect(payoutView({})).toBe("waiting");
    expect(payoutView({ view: "nope", page: "1" })).toBe("waiting");
    expect(payoutView({ view: "waiting", page: "2" })).toBe("waiting");
    expect(payoutView({ view: "history" })).toBe("history");
    expect(payoutView({ page: "2" })).toBe("history");
    expect(payoutView({ page: "abc" })).toBe("waiting");
  });

  it("shows only a reason someone wrote", () => {
    expect(writtenReason(" The bank returned it ")).toBe("The bank returned it");
    expect(writtenReason("Admin edit")).toBeNull();
    expect(writtenReason(null)).toBeNull();
  });
});
