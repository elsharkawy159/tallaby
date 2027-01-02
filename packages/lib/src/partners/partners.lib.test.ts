import { describe, expect, it } from "vitest";

import { REFERRAL_MIN_PAYOUT_PIASTRES } from "../referrals/referrals.lib";
import {
  earningDaysLeft,
  joinSchema,
  maskIdNumber,
  merchantStage,
  needsFollowUp,
  partnerPayoutSchema,
  partnerWithdrawBlock,
  type IdentityState,
  type MerchantStage,
  type PartnerStatus,
} from "./partners.lib";

const NOW = new Date("2027-01-31T12:00Z");

const stage = (m: { trialEndsAt?: string; lastPaidAt: string | null; plan?: string; planExpiresAt?: string | null }) =>
  merchantStage({
    now: NOW,
    trialEndsAt: new Date(m.trialEndsAt ?? "2026-01-01"),
    lastPaidAt: m.lastPaidAt ? new Date(m.lastPaidAt) : null,
    plan: m.plan ?? "free",
    planExpiresAt: m.planExpiresAt ? new Date(m.planExpiresAt) : null,
  });

describe("merchantStage", () => {
  it("is on trial or trial ended while there is no payment", () => {
    expect(stage({ trialEndsAt: "2027-02-01", lastPaidAt: null })).toBe("on_trial");
    expect(stage({ trialEndsAt: "2027-01-31T12:00Z", lastPaidAt: null })).toBe("trial_ended");
  });

  it("is active for 60 days after a payment, then quiet", () => {
    expect(stage({ lastPaidAt: "2026-12-02T12:00Z", plan: "free" })).toBe("active");
    expect(stage({ lastPaidAt: "2026-12-02T11:59Z", plan: "free" })).toBe("quiet");
  });

  it("is active while a paid plan runs", () => {
    expect(stage({ lastPaidAt: "2026-06-01", plan: "pro", planExpiresAt: "2027-06-01" })).toBe("active");
    expect(stage({ lastPaidAt: "2026-06-01", plan: "pro", planExpiresAt: "2027-01-01" })).toBe("quiet");
    expect(stage({ lastPaidAt: "2026-06-01", plan: "free", planExpiresAt: "2027-06-01" })).toBe("quiet");
  });

  it("does not count a gifted plan as a payment", () => {
    expect(stage({ lastPaidAt: null, plan: "pro", planExpiresAt: null, trialEndsAt: "2027-02-05" })).toBe("on_trial");
    expect(stage({ lastPaidAt: null, plan: "pro", planExpiresAt: "2027-06-01" })).toBe("trial_ended");
  });

  it("is active after a payment during the trial", () => {
    expect(stage({ trialEndsAt: "2027-02-05", lastPaidAt: "2027-01-30" })).toBe("active");
  });
});

describe("earningDaysLeft", () => {
  const left = (signedUp: string, now: string) => earningDaysLeft(new Date(signedUp), new Date(now));

  it("counts whole days, rounded up, to 12 months after sign-up", () => {
    expect(left("2026-02-01T10:00Z", "2027-01-31T12:00Z")).toBe(1);
    expect(left("2027-01-31T12:00Z", "2027-01-31T12:00Z")).toBe(365);
  });

  it("is 0 when the year ended", () => {
    expect(left("2026-01-31T12:00Z", "2027-01-31T12:00Z")).toBe(0);
    expect(left("2024-01-01T00:00Z", "2027-01-31T12:00Z")).toBe(0);
  });

  it("ends a 29 February year on 28 February, as Postgres does for commissions", () => {
    expect(left("2028-02-29T12:00Z", "2029-02-28T11:00Z")).toBe(1);
    expect(left("2028-02-29T12:00Z", "2029-02-28T12:00Z")).toBe(0);
  });

  it("counts the partner's own months", () => {
    const own = (signedUp: string, now: string, months: number) => earningDaysLeft(new Date(signedUp), new Date(now), months);
    expect(own("2026-01-31T12:00Z", "2027-01-31T12:00Z", 24)).toBe(365);
    expect(own("2027-01-31T12:00Z", "2027-02-28T11:00Z", 1)).toBe(1);
    expect(own("2027-01-31T12:00Z", "2027-02-28T12:00Z", 1)).toBe(0);
  });
});

describe("needsFollowUp", () => {
  const DAY = 86_400_000;
  const check = (stageName: MerchantStage, trialDays: number, daysLeft = 100) =>
    needsFollowUp({ stage: stageName, trialEndsAt: new Date(NOW.getTime() + trialDays * DAY), earningDaysLeft: daysLeft, now: NOW });

  it("flags a trial that ends within 5 days", () => {
    expect(check("on_trial", 5)).toBe(true);
    expect(check("on_trial", 6)).toBe(false);
  });

  it("flags a trial that ended within the last 30 days", () => {
    expect(check("trial_ended", -30)).toBe(true);
    expect(check("trial_ended", -31)).toBe(false);
  });

  it("flags a quiet merchant while they can still earn", () => {
    expect(check("quiet", -90, 1)).toBe(true);
    expect(check("quiet", -90, 0)).toBe(false);
  });

  it("leaves an active merchant alone", () => {
    expect(check("active", 1)).toBe(false);
  });
});

describe("partnerWithdrawBlock", () => {
  const block = (
    i: {
      partnerStatus?: PartnerStatus;
      sellerStatus?: string | null;
      available?: number;
      hasOpenRequest?: boolean;
      identityRequired?: boolean;
      paidBefore?: boolean;
      state?: IdentityState;
      verifiedAs?: string;
      holderName?: string | null;
    } = {},
  ) =>
    partnerWithdrawBlock({
      partnerStatus: i.partnerStatus ?? "active",
      sellerStatus: i.sellerStatus ?? null,
      available: i.available ?? REFERRAL_MIN_PAYOUT_PIASTRES,
      hasOpenRequest: i.hasOpenRequest ?? false,
      identityRequired: i.identityRequired ?? true,
      paidBefore: i.paidBefore ?? false,
      identity: { state: i.state ?? (i.verifiedAs ? "verified" : "missing"), verifiedNames: i.verifiedAs ? [i.verifiedAs] : [] },
      holderName: i.holderName ?? null,
    });

  it("needs the minimum", () => {
    expect(block({ available: 49_999 })).toBe("below_minimum");
  });

  it("needs the ID only from someone never paid, when the check is on", () => {
    expect(block({ available: 50_000, identityRequired: true })).toBe("id_required");
    expect(block({ available: 50_000, identityRequired: true, paidBefore: true })).toBeNull();
    expect(block({ available: 50_000, identityRequired: false })).toBeNull();
  });

  it("says where the ID check stands", () => {
    expect(block({ state: "submitted" })).toBe("id_pending");
    expect(block({ state: "rejected" })).toBe("id_rejected");
  });

  it("accepts the same name written differently", () => {
    expect(block({ verifiedAs: "أحمد علي", holderName: "احمد  علي" })).toBeNull();
    expect(block({ verifiedAs: "أحمد علي", holderName: null })).toBeNull();
  });

  it("refuses another name, also once paid", () => {
    expect(block({ verifiedAs: "أحمد علي", holderName: "Mona Said" })).toBe("name_mismatch");
    expect(block({ verifiedAs: "أحمد علي", holderName: "Mona Said", paidBefore: true })).toBe("name_mismatch");
  });

  it("leaves the name alone until the ID check is on", () => {
    expect(block({ identityRequired: false, verifiedAs: "أحمد علي", holderName: "Mona Said" })).toBeNull();
  });

  it("answers in order: suspended, open request, minimum", () => {
    expect(block({ partnerStatus: "closed", available: 0 })).toBe("suspended");
    expect(block({ partnerStatus: "suspended" })).toBe("suspended");
    expect(block({ sellerStatus: "suspended", hasOpenRequest: true })).toBe("suspended");
    expect(block({ sellerStatus: "approved" })).toBe("id_required");
    expect(block({ hasOpenRequest: true, available: 0 })).toBe("open_request");
  });
});

describe("partnerPayoutSchema", () => {
  const bank = (accountNumber: unknown) => partnerPayoutSchema.safeParse({ method: "bank", holderName: "أحمد علي", bankName: "بنك مصر", accountNumber });

  it("saves Arabic digits as Latin ones, without the marks and dashes pasted along", () => {
    expect(bank("\u200F١٢٣-٤٥٦ ٧٨٩\u200F").data).toMatchObject({ accountNumber: "123456789" });
    expect(partnerPayoutSchema.safeParse({ method: "vodafone_cash", holderName: "أحمد علي", phone: "٠١٠١٢٣٤٥٦٧٨" }).data).toMatchObject({ phone: "01012345678" });
  });

  it("refuses what the withdrawal refuses", () => {
    for (const wrong of ["123", "", undefined, 123456789]) expect(bank(wrong).success).toBe(false);
    for (const wrong of [null, "bank", {}, { method: "cash" }]) expect(partnerPayoutSchema.safeParse(wrong).success).toBe(false);
  });
});

describe("maskIdNumber", () => {
  it("keeps the last 4 only", () => {
    expect(maskIdNumber("29801010121234")).toBe("••••1234");
  });
});

describe("joinSchema", () => {
  const parse = (phone: string, name = "Mona Said", acceptTerms: boolean = true) =>
    joinSchema.safeParse({ name, phone, acceptTerms });

  it("saves an Egyptian mobile normalized", () => {
    expect(parse("+20 101 234 5678").data?.phone).toBe("01012345678");
    expect(parse("٠١٠١٢٣٤٥٦٧٨").data?.phone).toBe("01012345678");
  });

  it("accepts an international number with +", () => {
    expect(parse("+966 50 123-4567").data?.phone).toBe("+966501234567");
    expect(parse("+12345678").success).toBe(true);
    expect(parse("+123456789012345").success).toBe(true);
  });

  it("refuses other numbers", () => {
    for (const phone of ["", "12345678", "966501234567", "+1234567", "+1234567890123456", "+20 123", "0101234567"]) {
      expect(parse(phone).success, phone).toBe(false);
    }
  });

  it("refuses a name of invisible marks only", () => {
    for (const name of ["\u200E", "\u200C\u200C", "\u200F \u200C"]) {
      expect(parse("01012345678", name).success, JSON.stringify(name)).toBe(false);
    }
  });

  it("needs a name of up to 100 characters and the accepted terms", () => {
    expect(parse("01012345678", "  Mona   Said ").data?.name).toBe("Mona Said");
    expect(parse("01012345678", " ").success).toBe(false);
    expect(parse("01012345678", "M".repeat(101)).success).toBe(false);
    expect(parse("01012345678", "Mona", false).success).toBe(false);
  });
});
