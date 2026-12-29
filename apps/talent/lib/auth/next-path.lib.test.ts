import { describe, expect, it } from "vitest";
import { nextPath } from "./next-path.lib";

describe("nextPath", () => {
  it("keeps the three places a sign-in may lead to", () => {
    expect(nextPath("/dashboard")).toBe("/dashboard");
    expect(nextPath("/welcome")).toBe("/welcome");
    expect(nextPath("/reset-password")).toBe("/reset-password");
  });

  it.each([null, undefined, "", "/", "//evil.com", "/\\evil.com", "https://evil.com", "@evil.com", "/dashboard/services", "/reset-password?x=1", "/%2Fevil.com"])("sends %s to the overview", (value) => {
    expect(nextPath(value)).toBe("/dashboard");
  });
});
