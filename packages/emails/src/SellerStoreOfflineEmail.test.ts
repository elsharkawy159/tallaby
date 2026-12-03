import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { SellerStoreOfflineEmail, sellerStoreOfflineSubject, type SellerStoreOfflineEmailProps } from "./SellerStoreOfflineEmail.js";

const base: SellerStoreOfflineEmailProps = {
  stage: "offline",
  storeName: "متجر النور",
  storeCount: 1,
  walletUrl: "https://dashboard.tallaby.com/wallet",
  orderFee: "$0.03",
  minTopUp: "$5",
  minTopUpEgp: "≈ 270 جنيه",
  feeOnDelivery: false,
};

const html = (props: Partial<SellerStoreOfflineEmailProps> = {}) => render(createElement(SellerStoreOfflineEmail, { ...base, ...props }));

describe("seller trial emails", () => {
  it.each(["soon", "offline", "reminder"] as const)("%s: the store, the wallet link, the amount in both currencies and the fee", async (stage) => {
    const out = await html({ stage });
    expect(out).toMatch(/<html[^>]*dir="rtl"/);
    expect(out).toContain("متجر النور");
    expect(out).toContain(`href="${base.walletUrl}"`);
    expect(out).toContain("$5");
    expect(out).toContain("≈ 270 جنيه");
    expect(out).toContain("$0.03");
    expect(out).toContain("لا تنتهي صلاحيته");
    expect(out).toContain("عن كل طلب جديد");
    expect(out).not.toContain("Shopify");
  });

  it("each stage has its own subject", () => {
    expect(sellerStoreOfflineSubject("soon")).toBe("متجرك سيتوقف خلال 24 ساعة. اشحن محفظتك الآن");
    expect(sellerStoreOfflineSubject("offline")).toBe("متجرك متوقف الآن. اشحن محفظتك لتشغيله");
    expect(sellerStoreOfflineSubject("reminder")).toBe("متجرك ما زال متوقفًا. شغّله الآن");
  });

  it("shows only dollars when there is no exchange rate", async () => {
    const out = await html({ minTopUpEgp: null });
    expect(out).toContain("$5");
    expect(out).not.toContain("270");
  });

  it("follows the fee switch and says all stores when there are several", async () => {
    const out = await html({ feeOnDelivery: true, storeCount: 3, locale: "en" });
    expect(out).toContain("when each order is delivered");
    expect(out).not.toContain("for each new order");
    expect(out).toContain("all your stores are now offline");
  });
});
