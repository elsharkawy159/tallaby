import { describe, expect, it } from "vitest";
import { merchantKey, requestSchema } from "./requests.lib";

describe("what an employee typed of a merchant (F-202d)", () => {
  it.each([
    ["Hoda@Shop.test", "hoda@shop.test"],
    ["their email is hoda@shop.test, I think", "hoda@shop.test"],
    ["mailto:hoda@shop.test", "hoda@shop.test"],
    ["hoda", "hoda"],
    ["Hoda.tallaby.com", "hoda"],
    ["https://www.hoda.tallaby.com/ar/products?x=1", "hoda"],
    ["متجر هدى hoda.tallaby.com", "hoda"],
    ["www.hoda-shop.com", "hoda-shop.com"],
    ["https://hoda-shop.com:443/", "hoda-shop.com"],
    ["tallaby.com", null],
    ["Hoda's shop in Tanta", null],
    ["متجر هدى", null],
    ["01012345678", null],
    ["https://", null],
  ])("reads %s", (typed, key) => expect(merchantKey(typed)).toBe(key));

  it("needs both texts, and keeps them as typed", () => {
    expect(requestSchema.parse({ merchant: " Hoda@Shop.test ", reason: "I called them\nin May" })).toEqual({ merchant: "Hoda@Shop.test", reason: "I called them\nin May" });
    for (const wrong of [{ merchant: "", reason: "Long enough" }, { merchant: "hoda", reason: "  " }, { merchant: "x".repeat(301), reason: "Long enough" }, { merchant: "hoda", reason: "x".repeat(1001) }, { merchant: "hoda", reason: "Long enough", memberId: "x" }]) {
      expect(requestSchema.safeParse(wrong).success).toBe(false);
    }
  });
});
