import { describe, expect, it } from "vitest";
import {
  affiliateCodeFrom,
  affiliateInputSchema,
  affiliateLink,
  affiliateMoney,
  AFFILIATE_CODE,
  decodeAffiliateCookie,
  encodeAffiliateCookie,
  isSameVisit,
  isVisitInTime,
  parseAffiliateCode,
  phoneKey,
} from "./store-affiliates.lib";

const NOW = Date.UTC(2026, 11, 30, 12);
const DAY = 86_400_000;

describe("codes and links", () => {
  it("makes a valid code from any name", () => {
    expect(affiliateCodeFrom("Sara Ahmed", "a1b2c3")).toBe("sara-ahmed-a1b2c3");
    for (const name of ["سارة أحمد", "🎉", "x".repeat(100), "--"]) expect(affiliateCodeFrom(name, "a1b2c3")).toMatch(AFFILIATE_CODE);
  });

  it("reads a code typed in capitals and refuses anything else", () => {
    expect(parseAffiliateCode(" Sara-A1 ")).toBe("sara-a1");
    for (const bad of ["", "ab", "a b c", "<script>", "x".repeat(41), null, 5, ["sara"]]) expect(parseAffiliateCode(bad)).toBeNull();
  });

  it("links to the store's home", () => {
    expect(affiliateLink("https://ward.mytallaby.com", "sara-a1")).toBe("https://ward.mytallaby.com/?aff=sara-a1");
  });
});

describe("the visit cookie", () => {
  it("comes back as it was written", () => {
    expect(decodeAffiliateCookie(encodeAffiliateCookie({ code: "sara-a1", at: NOW }))).toEqual({ code: "sara-a1", at: NOW });
  });

  it("ignores a broken or edited value", () => {
    for (const bad of [undefined, "", "sara-a1", "sara-a1.12", "SARA.1767096000", "a b.1767096000"]) expect(decodeAffiliateCookie(bad)).toBeNull();
  });

  it("counts only for the affiliate's days, whatever the browser kept", () => {
    const visit = { code: "sara-a1", at: NOW - 7 * DAY };
    expect(isVisitInTime(visit, 7, NOW)).toBe(true);
    expect(isVisitInTime(visit, 6, NOW)).toBe(false);
    expect(isVisitInTime({ code: "sara-a1", at: NOW + DAY }, 7, NOW)).toBe(false);
  });

  it("is one visit when the same link opens again that day", () => {
    const previous = { code: "sara-a1", at: NOW - DAY / 2 };
    expect(isSameVisit(previous, "sara-a1", NOW)).toBe(true);
    expect(isSameVisit(previous, "omar-b2", NOW)).toBe(false);
    expect(isSameVisit(previous, "sara-a1", NOW + DAY)).toBe(false);
    expect(isSameVisit(null, "sara-a1", NOW)).toBe(false);
  });
});

it("knows one phone in every way it is written", () => {
  expect(new Set(["+20 100 123 4567", "01001234567", "1001234567"].map(phoneKey))).toEqual(new Set(["001234567"]));
  expect(phoneKey("+966 51 234 5678")).toBe(phoneKey("0512345678"));
  expect(phoneKey("123")).toBeNull();
  expect(phoneKey(null)).toBeNull();
});

describe("affiliateMoney", () => {
  it("adds up each currency on its own and leaves cancelled orders out", () => {
    const money = affiliateMoney(
      [
        { currency: "EGP", state: "earned", piastres: 1000 },
        { currency: "EGP", state: "pending", piastres: 500 },
        { currency: "EGP", state: "cancelled", piastres: 9999 },
        { currency: "SAR", state: "earned", piastres: 3000 },
      ],
      [{ currency: "EGP", piastres: 400 }],
    );
    expect(money).toEqual([
      { currency: "SAR", pending: 0, earned: 3000, paid: 0, owed: 3000 },
      { currency: "EGP", pending: 500, earned: 1000, paid: 400, owed: 600 },
    ]);
  });

  it("goes below zero when an order that was paid for comes back", () => {
    expect(affiliateMoney([{ currency: "EGP", state: "cancelled", piastres: 1000 }], [{ currency: "EGP", piastres: 1000 }])[0]!.owed).toBe(-1000);
  });
});

describe("affiliateInputSchema", () => {
  const input = { name: " Sara ", email: " Sara@Example.com ", phone: "", commissionType: "percent", commissionValue: 10, cookieDays: 30, active: true };
  const error = (change: object) => affiliateInputSchema.safeParse({ ...input, ...change }).error?.issues[0]?.message;

  it("cleans what was typed", () => {
    expect(affiliateInputSchema.parse(input)).toMatchObject({ name: "Sara", email: "sara@example.com", phone: null, commissionValue: 10 });
  });

  it("answers with the field that is wrong", () => {
    expect(error({ name: " " })).toBe("name");
    expect(error({ email: "sara" })).toBe("email");
    expect(error({ phone: "call me" })).toBe("phone");
    expect(error({ commissionValue: 0 })).toBe("commission");
    expect(error({ commissionValue: 101 })).toBe("commission");
    expect(error({ commissionType: "fixed", commissionValue: 150 })).toBeUndefined();
    expect(error({ cookieDays: 0 })).toBe("cookieDays");
    expect(error({ cookieDays: 1.5 })).toBe("cookieDays");
  });
});
