import { describe, expect, it } from "vitest";
import { STORE_TOP_UP_PROVIDERS } from "@workspace/lib/admin";
import { TOP_UP_PROVIDER_LABELS, TOP_UP_PROVIDER_OPTIONS, egp, signClass, topUpCreditLabel, walletMoney } from "./store-wallets.lib";

describe("walletMoney", () => {
  it("writes USD like every other amount and keeps the sign and cents", () => {
    expect(walletMoney("-0.03", "USD")).toBe("-0.03 USD");
    expect(walletMoney("29", "USD")).toBe("29 USD");
    expect(walletMoney(null, "USD")).toBe("0 USD");
  });

  it("treats anything else as EGP, including old rows with no currency", () => {
    expect(walletMoney("250", "EGP")).toBe("250 EGP");
    expect(walletMoney("-1250.5", null)).toBe("-1,250.50 EGP");
    expect(egp(null)).toBe("0 EGP");
  });
});

describe("topUpCreditLabel", () => {
  it("shows the saved USD credit, and nothing for an old EGP top-up", () => {
    expect(topUpCreditLabel({ creditAmount: "5.00", creditCurrency: "USD" })).toBe("5 USD");
    expect(topUpCreditLabel({ creditAmount: null, creditCurrency: null })).toBeNull();
  });
});

describe("signClass", () => {
  it("is red below zero, green above and quiet at zero", () => {
    expect(signClass("-0.03")).toBe("text-destructive-foreground");
    expect(signClass("5")).toBe("text-success");
    expect(signClass(null)).toBe("text-muted-foreground");
  });
});

describe("top-up providers", () => {
  it("names every provider the reads know, and offers no other", () => {
    expect(Object.keys(TOP_UP_PROVIDER_LABELS).sort()).toEqual([...STORE_TOP_UP_PROVIDERS].sort());
    expect(TOP_UP_PROVIDER_OPTIONS).toContainEqual({ value: "paymob", label: "Paymob (card)" });
  });
});
