import { describe, expect, it } from "vitest";
import { addressFromBrandName } from "./signup-address.lib";

describe("addressFromBrandName", () => {
  it("fills an empty address, from English or Arabic", () => {
    expect(addressFromBrandName("Faster Store!", "", "")).toBe("faster-store");
    expect(addressFromBrandName("متجر فاستر", "", "")).toBe("mtgr-fastr");
  });

  it("keeps following while the address is the one it filled", () => {
    expect(addressFromBrandName("Nour Home", "nour", "nour")).toBe("nour-home");
    expect(addressFromBrandName("", "nour", "nour")).toBe("");
  });

  it("leaves an address the seller chose", () => {
    expect(addressFromBrandName("Nour Home", "my-link", "nour")).toBeNull();
    // Claimed on tallaby.com: there before any name was typed.
    expect(addressFromBrandName("Nour", "claimed", "")).toBeNull();
  });

  it("follows again once the address is cleared", () => {
    expect(addressFromBrandName("Nour Home", "", "nour")).toBe("nour-home");
  });
});
