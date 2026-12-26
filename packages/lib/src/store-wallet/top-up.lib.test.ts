import { describe, expect, it } from "vitest";
import { parseKashierOrderReference } from "../kashier";
import {
  STORE_TOP_UP_MIN_EGP,
  STORE_TOP_UP_MAX_PIASTRES,
  STORE_TOP_UP_MIN_PIASTRES,
  buildStoreTopUpReference,
  buildTopUpProofPath,
  isOwnTopUpProofPath,
  manualTopUpInputSchema,
  parseStoreTopUpAmount,
  parseStoreTopUpReference,
  parsePaymobIntegrationIds,
  isTopUpTestAccount,
  TOP_UP_TEST_MIN_PIASTRES,
  paymobTopUpStatus,
  resolveTopUpProvider,
  topUpCommissionBase,
  topUpCredit,
  topUpPlan,
} from "./top-up.lib";

const ID = "3f1c2a9e-1b2c-4d3e-8f90-123456789abc";

describe("store top-up reference", () => {
  it("round-trips and never looks like an order payment", () => {
    const reference = buildStoreTopUpReference(ID);
    expect(reference).toBe(`stopup_${ID}`);
    expect(parseStoreTopUpReference(reference)).toBe(ID);
    expect(parseStoreTopUpReference(reference.toUpperCase())).toBe(ID);
    expect(parseKashierOrderReference(reference)).toBeNull();
  });

  it("ignores order references and junk", () => {
    expect(parseStoreTopUpReference(`${ID}_abc123`)).toBeNull();
    expect(parseStoreTopUpReference(`stopup_${ID}_x`)).toBeNull();
    expect(parseStoreTopUpReference("stopup_nope")).toBeNull();
    expect(parseStoreTopUpReference(null)).toBeNull();
  });
});

describe("parseStoreTopUpAmount (EGP 200 to 20,000, owner 2026-12-22)", () => {
  it("accepts EGP 200 to 20,000 with up to 2 decimals", () => {
    expect(parseStoreTopUpAmount("200")).toEqual({ success: true, piastres: 20_000, amount: "200.00" });
    expect(parseStoreTopUpAmount(" 1250,5 ")).toEqual({ success: true, piastres: 125_050, amount: "1250.50" });
    expect(parseStoreTopUpAmount(20_000)).toEqual({ success: true, piastres: 2_000_000, amount: "20000.00" });
    expect(STORE_TOP_UP_MIN_PIASTRES).toBe(20_000);
    expect(STORE_TOP_UP_MIN_EGP).toBe(200);
    expect(STORE_TOP_UP_MAX_PIASTRES).toBe(2_000_000);
  });

  it("refuses amounts outside the limits or badly formed", () => {
    expect(parseStoreTopUpAmount("199.99")).toEqual({ success: false, error: "too_small" });
    expect(parseStoreTopUpAmount("100")).toEqual({ success: false, error: "too_small" });
    expect(parseStoreTopUpAmount("20000.01")).toEqual({ success: false, error: "too_large" });
    for (const bad of ["", "-100", "1e3", "12.345", "abc", null, undefined, {}]) {
      expect(parseStoreTopUpAmount(bad)).toEqual({ success: false, error: "invalid" });
    }
  });
});

describe("topUpCredit (the wallet is EGP)", () => {
  it("credits the EGP paid, even on a row that still carries an old USD credit", () => {
    expect(topUpCredit({ amount: "500.00", creditAmount: null, creditCurrency: null })).toEqual({ amount: "500.00", currency: "EGP" });
    expect(topUpCredit({ amount: "500.00", creditAmount: "9.28", creditCurrency: "USD" })).toEqual({ amount: "500.00", currency: "EGP" });
    expect(topUpCredit({ amount: "200.00" })).toEqual({ amount: "200.00", currency: "EGP" });
  });

  it("works the referral commission out on what was paid, less any leftover tax", () => {
    expect(topUpCommissionBase({ amount: "500.00", taxAmount: null })).toBe("500.00");
    expect(topUpCommissionBase({ amount: "570.00", taxAmount: "70.00" })).toBe("500.00");
  });
});

describe("manual top-up receipts", () => {
  const seller = "11111111-1111-4111-8111-111111111111";
  const file = "22222222-2222-4222-8222-222222222222";

  it("builds receipt paths in the seller's folder for images only", () => {
    expect(buildTopUpProofPath(seller, file, "image/png")).toBe(`${seller}/${file}.png`);
    expect(buildTopUpProofPath(seller, file, "application/pdf")).toBeNull();
  });

  it("accepts only the seller's own receipt paths", () => {
    expect(isOwnTopUpProofPath(seller, `${seller}/${file}.jpg`)).toBe(true);
    expect(isOwnTopUpProofPath(seller, `33333333-3333-4333-8333-333333333333/${file}.jpg`)).toBe(false);
    expect(isOwnTopUpProofPath(seller, `${seller}/../${file}.jpg`)).toBe(false);
    expect(isOwnTopUpProofPath(seller, `${seller}/${file}.svg`)).toBe(false);
    expect(isOwnTopUpProofPath("not-a-uuid", `not-a-uuid/${file}.jpg`)).toBe(false);
  });

  it("validates the submitted method and sender number", () => {
    const base = { method: "instapay", amount: "100", proofPath: "x" };
    expect(manualTopUpInputSchema.safeParse(base).success).toBe(true);
    expect(manualTopUpInputSchema.safeParse({ ...base, method: "card" }).success).toBe(false);
    expect(manualTopUpInputSchema.safeParse({ ...base, senderPhone: "010 1234 5678" }).success).toBe(true);
    expect(manualTopUpInputSchema.safeParse({ ...base, senderPhone: "123" }).success).toBe(false);
  });
});

describe("top-up provider switch (Paymob beside Kashier)", () => {
  it("stays on Kashier unless TOP_UP_PROVIDER says paymob", () => {
    expect(resolveTopUpProvider(undefined)).toBe("kashier");
    expect(resolveTopUpProvider("")).toBe("kashier");
    expect(resolveTopUpProvider("stripe")).toBe("kashier");
    expect(resolveTopUpProvider("kashier")).toBe("kashier");
    expect(resolveTopUpProvider(" Paymob ")).toBe("paymob");
  });

  it("reads Integration IDs from the list, else the card id", () => {
    expect(parsePaymobIntegrationIds("123, 456,123", "9")).toEqual([123, 456]);
    expect(parsePaymobIntegrationIds("", "4604192")).toEqual([4604192]);
    expect(parsePaymobIntegrationIds(undefined, undefined)).toEqual([]);
    expect(parsePaymobIntegrationIds("abc,0,-5", null)).toEqual([]);
  });

  it("maps a verified Paymob transaction to a top-up status", () => {
    const tx = { success: true, pending: false, amount_cents: 20000 };
    expect(paymobTopUpStatus(tx)).toBe("SUCCESS");
    expect(paymobTopUpStatus({ ...tx, success: false })).toBe("FAILURE");
    expect(paymobTopUpStatus({ ...tx, success: false, pending: true })).toBe("PENDING");
    // Refunds and voids arrive as child transactions: never a payment of the top-up.
    expect(paymobTopUpStatus({ ...tx, has_parent_transaction: true })).toBeNull();
    expect(paymobTopUpStatus({ ...tx, is_refunded: true })).toBeNull();
    expect(paymobTopUpStatus({ ...tx, is_voided: true })).toBeNull();
  });
});

describe("top-up test accounts (EGP 1 live tests)", () => {
  it("matches only listed emails, ignoring case and spaces", () => {
    expect(isTopUpTestAccount("Seller@Tallaby.com", " seller@tallaby.com , other@x.com")).toBe(true);
    expect(isTopUpTestAccount("someone@tallaby.com", "seller@tallaby.com")).toBe(false);
    expect(isTopUpTestAccount("seller@tallaby.com", "")).toBe(false);
    expect(isTopUpTestAccount(null, "seller@tallaby.com")).toBe(false);
  });

  it("allows EGP 1 only with the test minimum", () => {
    expect(parseStoreTopUpAmount("1")).toEqual({ success: false, error: "too_small" });
    expect(parseStoreTopUpAmount("1", TOP_UP_TEST_MIN_PIASTRES)).toEqual({ success: true, piastres: 100, amount: "1.00" });
    expect(parseStoreTopUpAmount("0.5", TOP_UP_TEST_MIN_PIASTRES)).toEqual({ success: false, error: "too_small" });
  });
});

describe("the plan a top-up pays for (F-161)", () => {
  it("reads a known plan and ignores anything else", () => {
    expect(topUpPlan({ sessionId: "s", plan: { plan: "basic", interval: "yearly" } })).toEqual({ plan: "basic", interval: "yearly" });
    for (const metadata of [null, undefined, {}, { sessionId: "s" }, { plan: "pro" }, { plan: { plan: "free", interval: "monthly" } }]) {
      expect(topUpPlan(metadata)).toBeNull();
    }
  });
});
