import { describe, expect, it } from "vitest";
import { makeVisitorToken, readVisitorToken } from "./visitor-token.server";

describe("a shopper's token on another website", () => {
  it("is read back only for its own site, whole and with our secret", () => {
    const { id, token } = makeVisitorToken("s1", "site-a");
    expect(readVisitorToken("s1", "site-a", token)).toBe(id);
    for (const [secret, site, value] of [["s1", "site-b", token], ["s2", "site-a", token], ["s1", "site-a", id], ["s1", "site-a", `${token}x`], ["s1", "site-a", `${token}.x`], ["s1", "site-a", makeVisitorToken("s1", "site-a").id + token.slice(id.length)], ["s1", "site-a", ""], ["s1", "site-a", null]] as const)
      expect(readVisitorToken(secret, site, value)).toBeNull();
  });
});
