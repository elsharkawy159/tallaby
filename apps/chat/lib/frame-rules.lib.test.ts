import { expect, it } from "vitest";
import { frameAncestors, isFromSite } from "./frame-rules.lib";

it("lets only the website itself show its chat", () => {
  expect(frameAncestors(null)).toBe("frame-ancestors 'none'");
  expect(frameAncestors({ host: "a.com", website: "https://www.a.com/" })).toBe("frame-ancestors 'self' https://a.com https://www.a.com");
  expect(frameAncestors({ host: "a.com", website: "http://a.com/" })).toContain("http://www.a.com");
  expect(["https://a.com", "https://www.a.com", "https://a.com.evil.com", "https://evil.com/a.com", "null", null].map((origin) => isFromSite(origin, "a.com"))).toEqual([true, true, false, false, false, false]);
});
