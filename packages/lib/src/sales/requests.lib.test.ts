import { describe, expect, it } from "vitest";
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
    ["hoda.com 01012345678", "hoda.com"],
    ["12345", null],
    ["🌸🌸", null],
    ["https://", null],
  ])("reads %s", (typed, key) => expect(merchantKey(typed)).toBe(key));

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
