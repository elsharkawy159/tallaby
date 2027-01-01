import { describe, expect, it, vi } from "vitest";

/** How often a phone is looked for: the work itself, which no slow computer makes more. */
const tries = vi.hoisted(() => vi.fn());
vi.mock("./leads/leads.lib", async (original) => {
  const real = await original<typeof import("./leads/leads.lib")>();
  return { ...real, phoneKey: (...typed: Parameters<typeof real.phoneKey>) => (tries(), real.phoneKey(...typed)) };
});

import { merchantKey, requestSchema } from "./requests.lib";

describe("what an employee typed of a merchant (F-202d)", () => {
  it.each([
    ["Hoda@Shop.test", "hoda@shop.test"],
    ["their email is hoda@shop.test, I think", "hoda@shop.test"],
    ["mailto:hoda@shop.test", "hoda@shop.test"],
    ["Hoda.tallaby.com", "hoda"],
    ["https://www.hoda.tallaby.com/ar/products?x=1", "hoda"],
    ["متجر هدى hoda.tallaby.com", "hoda"],
    ["www.hoda-shop.com", "hoda-shop.com"],
    ["https://hoda-shop.com:443/", "hoda-shop.com"],
    ["tallaby.com", null],
    ["Hoda's shop in Tanta", null],
    ["متجر هدى", null],
    ["hoda", null],
    ["01012345678", "201012345678"],
    ["call 010 1234 5678 after 5", "201012345678"],
    ["+20 (10) 1234-5678", "201012345678"],
    ["٠١٠١٢٣٤٥٦٧٨", "201012345678"],
    ["+966 51 234 5678", "966512345678"],
    // An email or a phone says more than a word with a dot in it.
    ["hoda.com 01012345678", "201012345678"],
    ["hoda.com hoda@shop.test 01012345678", "hoda@shop.test"],
    ["Hoda Shop, tallaby.com, 01012345678", "201012345678"],
    ["Mr.Ahmed 01012345678", "201012345678"],
    ["Mr.Ahmed-01012345678", "201012345678"],
    ["Mr.Ahmed:01012345678", "201012345678"],
    ["Mr.Ahmed-Ali2", null],
    // WhatsApp's own links are a phone.
    ["wa.me/201012345678", "201012345678"],
    ["https://wa.me/201012345678?text=hi", "201012345678"],
    ["their WhatsApp: https://wa.me/+201012345678", "201012345678"],
    ["wa.me/966512345678", "966512345678"],
    ["https://api.whatsapp.com/send?phone=201012345678&text=hi", "201012345678"],
    ["wa.me/201012345678 01112345678", "201012345678"],
    ["hoda@shop.test wa.me/201012345678", "hoda@shop.test"],
    ["xn--mgbh0fb.xn--wgbh1c", "xn--mgbh0fb.xn--wgbh1c"],
    ["Mr.Ahmed hoda@shop.test", "hoda@shop.test"],
    ["tallaby.com/login hoda.com", "hoda.com"],
    ["Hoda Shop, tallaby.com", null],
    // The digits of an address are no phone.
    ["https://hoda.com/products/01012345678", "hoda.com"],
    ["hoda.tallaby.com/p/01012345678", "hoda"],
    ["01012345678 01112345678", "201012345678"],
    ["010 1234 5678 011 1234 5678", "201012345678"],
    ["01012345678 - 01112345678 01212345678", "201012345678"],
    ["0227654321 01112345678", "20227654321"],
    ["+966 51 234 5678 01112345678", "966512345678"],
    // One digit too many is no phone, and no two.
    ["01012345678 9", null],
    ["01012345678 01112345678 9", "201012345678"],
    ["12345", null],
    ["🌸🌸", null],
    ["https://", null],
  ])("reads %s", (typed, key) => expect(merchantKey(typed)).toBe(key));

  it("the longest row of digits doesn't make it try without end", () => {
    for (const typed of ["0 1 0 1 2 3 4 5 6 7 8 ", "+1 2 1 2 5 5 5 0 1 2 3 ", "9 "]) {
      tries.mockClear();
      merchantKey(typed.repeat(50).slice(0, 499));
      expect(tries.mock.calls.length, typed).toBeLessThan(1_000);
    }
  });

  it("needs both texts, and keeps them as typed", () => {
    expect(requestSchema.parse({ merchant: " Hoda@Shop.test ", reason: "I called them\nin May" })).toEqual({ merchant: "Hoda@Shop.test", reason: "I called them\nin May" });
    for (const wrong of [{ merchant: "", reason: "Long enough" }, { merchant: "hoda.com", reason: "  " }, { merchant: "hoda.com", reason: "🌸🌸" }, { merchant: `hoda.com ${"x".repeat(300)}`, reason: "Long enough" }, { merchant: "hoda.com", reason: "x".repeat(1001) }, { merchant: "hoda.com", reason: "Long enough", memberId: "x" }]) {
      expect(requestSchema.safeParse(wrong).success).toBe(false);
    }
  });

  it("takes an email, a phone or a store's address, not a name", () => {
    for (const merchant of ["hoda@shop.test", "0101 234 5678", "hoda.tallaby.com", "https://hoda-shop.com"]) expect(requestSchema.safeParse({ merchant, reason: "Long enough" }).success, merchant).toBe(true);
    for (const merchant of ["Hoda", "Hoda's shop in Tanta", "متجر هدى", "🌸🌸", "12345"]) expect(requestSchema.safeParse({ merchant, reason: "Long enough" }).error?.issues.map((issue) => issue.path), merchant).toEqual([["merchant"]]);
  });
});
