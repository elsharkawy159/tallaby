import { describe, expect, it } from "vitest";
import {
  REFERRAL_CODE_RE,
  REFERRAL_EARN_MONTHS,
  REFERRAL_PROGRAM,
  REFERRAL_RATE_PERCENT,
  REFERRAL_SIGNUP_BONUS_PIASTRES,
  availablePiastres,
  commissionPiastres,
  fromPiastres,
  generateReferralCode,
  maskDestination,
  normalizeEgyptianPhone,
  normalizeReferralCode,
  payoutRequestSchema,
  referralCookieToSet,
  referralShareUrl,
  signupBonusCrossed,
  toPiastres,
  topUpsPiastres,
  withdrawBlockReason,
} from "./referrals.lib";

describe("money", () => {
  it("converts between EGP and piastres", () => {
    expect(toPiastres("123.45")).toBe(12345);
    expect(toPiastres(0.1)).toBe(10);
    expect(fromPiastres(12345)).toBe("123.45");
    expect(fromPiastres(-40000)).toBe("-400.00");
    expect(fromPiastres(5)).toBe("0.05");
  });

  it("takes 20 % of a top-up, rounded down to the piastre", () => {
    expect(commissionPiastres("100.00")).toBe(2000);
    expect(commissionPiastres("0.04")).toBe(0);
    expect(commissionPiastres("99.99")).toBe(1999);
    expect(commissionPiastres("1234.56")).toBe(24691);
    // Pro for a month, paid on the payment page: EGP 239.80.
    expect(commissionPiastres("1199.00")).toBe(23980);
  });

  it("subtracts requested and paid payouts from earned", () => {
    expect(availablePiastres({ earned: 60000, requestedOrPaid: 0 })).toBe(60000);
    expect(availablePiastres({ earned: 10000, requestedOrPaid: 50000 })).toBe(-40000);
  });
});

describe("live program (owner, 2026-12-29)", () => {
  it("pays 20 % for one year; the EGP 100 bonus stays in code, switched off", () => {
    expect(REFERRAL_PROGRAM).toBe("percent");
    expect(REFERRAL_RATE_PERCENT).toBe(20);
    expect(REFERRAL_EARN_MONTHS).toBe(12);
  });
});

describe("sign-up bonus program (switched off since 2026-12-29)", () => {
  it("was EGP 100", () => {
    expect(REFERRAL_SIGNUP_BONUS_PIASTRES).toBe(10_000);
  });

  it("totals piastres: EGP credits as they are, old USD credits at the conversion rate rounded up", () => {
    expect(topUpsPiastres({ usdCredited: "0", egpCredited: "150.00", rate: 53.9007 })).toBe(15_000);
    // $3.00 = 300 cents x 53.9007 = 16170.21 piastres, rounded up to 16171.
    expect(topUpsPiastres({ usdCredited: "3.00", egpCredited: "0", rate: 53.9007 })).toBe(16_171);
    expect(topUpsPiastres({ usdCredited: "3.00", egpCredited: "100.00", rate: "53.9007" })).toBe(26_171);
    expect(topUpsPiastres({ usdCredited: "0", egpCredited: "0", rate: null })).toBe(0);
    // EGP credits need no rate; USD history cannot be measured without one.
    expect(topUpsPiastres({ usdCredited: "0", egpCredited: "100.00", rate: null })).toBe(10_000);
    expect(topUpsPiastres({ usdCredited: "5.00", egpCredited: "100.00", rate: null })).toBeNull();
  });

  it("is earned only by the top-up that crosses from below EGP 200 to EGP 200 or more", () => {
    expect(signupBonusCrossed({ beforePiastres: 0, thisPiastres: 19_999 })).toBe(false);
    expect(signupBonusCrossed({ beforePiastres: 0, thisPiastres: 20_000 })).toBe(true);
    // Cumulative: EGP 80 then EGP 120.
    expect(signupBonusCrossed({ beforePiastres: 8_000, thisPiastres: 12_000 })).toBe(true);
    // Already at EGP 200 before (paid by percentage, or a later top-up): never again.
    expect(signupBonusCrossed({ beforePiastres: 20_000, thisPiastres: 50_000 })).toBe(false);
    expect(signupBonusCrossed({ beforePiastres: 90_000, thisPiastres: 20_000 })).toBe(false);
  });
});

describe("withdraw rules", () => {
  it("needs no referral or store count, only the minimum, no open request and an active account", () => {
    const ok = { available: 50000, hasOpenRequest: false, sellerStatus: "approved" };
    expect(withdrawBlockReason(ok)).toBeNull();
    expect(withdrawBlockReason({ ...ok, available: 49999 })).toBe("below_minimum");
    expect(withdrawBlockReason({ ...ok, hasOpenRequest: true, available: 0 })).toBe("open_request");
    expect(withdrawBlockReason({ ...ok, sellerStatus: "suspended", hasOpenRequest: true })).toBe("suspended");
  });
});

describe("codes and links", () => {
  it("normalizes a code or rejects it", () => {
    expect(normalizeReferralCode(" ab3cdef ")).toBe("AB3CDEF");
    expect(normalizeReferralCode("ABC0DEF")).toBeNull();
    expect(normalizeReferralCode("ABCDEF")).toBeNull();
    expect(normalizeReferralCode("ABCDEFGH")).toBeNull();
    expect(normalizeReferralCode(42)).toBeNull();
    expect(normalizeReferralCode(undefined)).toBeNull();
  });

  it("generates valid codes", () => {
    for (let i = 0; i < 100; i++) expect(generateReferralCode()).toMatch(REFERRAL_CODE_RE);
    expect(generateReferralCode(() => 0)).toBe("AAAAAAA");
  });

  it("keeps the first link's code", () => {
    expect(referralCookieToSet("ab3cdef", undefined)).toBe("AB3CDEF");
    expect(referralCookieToSet("ab3cdef", "ZZZZZZZ")).toBeNull();
    expect(referralCookieToSet("bad", undefined)).toBeNull();
    expect(referralCookieToSet(null, undefined)).toBeNull();
    // A broken cookie does not block a valid link.
    expect(referralCookieToSet("AB3CDEF", "bad!")).toBe("AB3CDEF");
  });

  it("builds the share link", () => {
    expect(referralShareUrl("AB3CDEF")).toBe("https://tallaby.com/?ref=AB3CDEF");
    expect(referralShareUrl("AB3CDEF", "http://localhost:3000/")).toBe("http://localhost:3000/?ref=AB3CDEF");
  });
});

describe("phones", () => {
  it("normalizes Egyptian mobiles so a referrer's own phone is recognized", () => {
    expect(normalizeEgyptianPhone("+20 109 999 0000")).toBe("01099990000");
    expect(normalizeEgyptianPhone("0020-109-999-0000")).toBe("01099990000");
    expect(normalizeEgyptianPhone("0109 999 0000")).toBe("01099990000");
  });
});

describe("payout request", () => {
  it("accepts a bank or Vodafone Cash destination", () => {
    expect(
      payoutRequestSchema.safeParse({ method: "bank", holderName: "Omar Ali", bankName: "CIB", accountNumber: "EG380019000500000000263180002" }).success,
    ).toBe(true);
    expect(payoutRequestSchema.safeParse({ method: "vodafone_cash", holderName: "Omar Ali", phone: "01012345678" }).success).toBe(true);
  });

  it("rejects bad input", () => {
    expect(payoutRequestSchema.safeParse({ method: "vodafone_cash", holderName: "Omar", phone: "0123" }).success).toBe(false);
    expect(payoutRequestSchema.safeParse({ method: "bank", holderName: "Omar", bankName: "CIB", accountNumber: "12" }).success).toBe(false);
    expect(payoutRequestSchema.safeParse({ method: "paypal", holderName: "Omar" }).success).toBe(false);
  });

  it("masks the destination", () => {
    expect(maskDestination({ method: "vodafone_cash", holderName: "Omar", phone: "01012345678" })).toBe("•••••••5678");
    expect(maskDestination({ method: "bank", holderName: "Omar", bankName: "CIB", accountNumber: "EG3800190005" })).toBe("CIB •••• 0005");
  });
});
