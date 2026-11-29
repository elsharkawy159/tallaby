import { describe, expect, it } from "vitest";
import { parseHomeChannel, parseHomeRange, resolveHomeChannel } from "./home.shared";

const STORE = "33333333-3333-4333-8333-333333333333";

describe("parseHomeRange", () => {
  it("defaults to 30 days", () => {
    expect(parseHomeRange(undefined)).toBe(30);
    expect(parseHomeRange("")).toBe(30);
    expect(parseHomeRange("14")).toBe(30);
    expect(parseHomeRange("abc")).toBe(30);
  });

  it("keeps an explicit choice", () => {
    expect(parseHomeRange("7")).toBe(7);
    expect(parseHomeRange("30")).toBe(30);
    expect(parseHomeRange(["90", "7"])).toBe(90);
  });
});

describe("parseHomeChannel", () => {
  it("accepts all and a store id", () => {
    expect(parseHomeChannel("all")).toBe("all");
    expect(parseHomeChannel(STORE)).toBe(STORE);
    expect(parseHomeChannel([STORE, "x"])).toBe(STORE);
  });

  it("is the default (null) for none, the hidden marketplace and anything else", () => {
    expect(parseHomeChannel(undefined)).toBeNull();
    expect(parseHomeChannel("marketplace")).toBeNull();
    expect(parseHomeChannel("'; drop table orders;--")).toBeNull();
    expect(parseHomeChannel("123")).toBeNull();
  });
});

describe("resolveHomeChannel", () => {
  const OTHER = "44444444-4444-4444-8444-444444444444";

  it("keeps a store id only when it is one of the seller's stores", () => {
    expect(resolveHomeChannel(STORE, [STORE, OTHER], OTHER)).toBe(STORE);
    expect(resolveHomeChannel(STORE, [OTHER], OTHER)).toBe(OTHER);
    expect(resolveHomeChannel(STORE, [OTHER], null)).toBe("all");
  });

  it("follows the active store by default, and keeps an explicit all", () => {
    expect(resolveHomeChannel(null, [STORE, OTHER], OTHER)).toBe(OTHER);
    expect(resolveHomeChannel(null, [], null)).toBe("all");
    expect(resolveHomeChannel(null, [STORE], OTHER)).toBe("all");
    expect(resolveHomeChannel("all", [STORE], STORE)).toBe("all");
  });
});
