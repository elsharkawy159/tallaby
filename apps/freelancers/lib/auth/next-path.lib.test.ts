import { describe, expect, it } from "vitest";
import { nextPath } from "./next-path.lib";

describe("nextPath", () => {
  it("keeps the three places a sign-in may lead to", () => {
    expect(nextPath("/")).toBe("/");
    expect(nextPath("/welcome")).toBe("/welcome");
    expect(nextPath("/reset-password")).toBe("/reset-password");
  });

  it.each([null, undefined, "", "//evil.com", "/\\evil.com", "https://evil.com", "@evil.com", "/services", "/reset-password?x=1", "/%2Fevil.com"])("sends %s home", (value) => {
    expect(nextPath(value)).toBe("/");
  });
});
