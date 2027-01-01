import { describe, expect, it } from "vitest";
import { COMPETITORS } from "./compare.lib";
import { COMPETITOR_PRICES } from "./pricing.lib";
import { competitorReceipt, RECEIPT_DEFAULT_ORDERS, RECEIPT_ORDERS, tallabyReceipt } from "./receipt.lib";

describe("receipts", () => {
  it("uses Starter until Plus costs less", () => {
    expect(tallabyReceipt(100, "en")).toEqual({ plan: "free", subscription: "0 EGP", orderFees: "200 EGP", total: "200 EGP" });
    expect(tallabyReceipt(1000, "en")).toEqual({ plan: "basic", subscription: "499 EGP", orderFees: "0 EGP", total: "499 EGP" });
    expect(RECEIPT_ORDERS).toContain(RECEIPT_DEFAULT_ORDERS);
  });

  it("adds a competitor's subscription and order fees, converting only foreign prices", () => {
    expect(competitorReceipt({ perOrder: "eoOrderFee" }, 100, 50, "en").total).toBe("≈ 200 EGP");
    expect(competitorReceipt({ base: "shopifyBasic", saleFee: "shopifyGatewayFee" }, 300, 50, "en")).toEqual({ subscription: "≈ 1,350 EGP", orderFees: "0 EGP", total: "≈ 1,350 EGP" });
    expect(competitorReceipt({ base: "ecStandard" }, 300, 50, "en").total).toBe("599 EGP");
  });

  it("never mixes currencies in one receipt, and lists its prices as the page's sources", () => {
    for (const { id, receipt, prices, alternative } of COMPETITORS) {
      // Wuilt's store is free in Egypt and its payment fees aren't published, so there is no month to add up.
      if (alternative && id !== "wuilt") expect(receipt?.base ?? receipt?.perOrder, id).toBeTruthy();
      if (!receipt) continue;
      const keys = [receipt.base, receipt.perOrder].filter((key) => key !== undefined);
      expect(new Set(keys.map((key) => COMPETITOR_PRICES[key].currency)).size, id).toBe(1);
      for (const key of keys) expect(COMPETITOR_PRICES[key].per, key).not.toBe("year");
      for (const key of [...keys, ...(receipt.saleFee ? [receipt.saleFee] : [])]) expect(prices, id).toContain(key);
      if (receipt.saleFee) expect(COMPETITOR_PRICES[receipt.saleFee].currency, id).toBe("percent");
    }
  });
});
