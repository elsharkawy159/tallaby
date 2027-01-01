import { describe, expect, it } from "vitest";
import { nextPath, signInHref } from "./next-path.lib";

describe("nextPath", () => {
  it.each(["/overview", "/merchants", "/commissions", "/payouts", "/settings", "/join", "/reset-password", "/team/performance", "/team/performance/export", "/team/people", "/team/people/export"])("keeps %s", (value) => {
    expect(nextPath(value)).toBe(value);
  });

  it.each([null, undefined, ["/join"], "", "/", "https://evil.example", "//evil.example", "/\\evil.example", "@evil.example", "/%2Fevil.example", "/overview/..", "/overview?x=1", "/overview\n", "/en/overview", "/login", "/merchants/1"])(
    "sends %s to the fallback",
    (value) => {
      expect(nextPath(value)).toBe("/overview");
      expect(nextPath(value, "/join")).toBe("/join");
    },
  );
});

it("a sign-in page keeps where to go next", () => {
  expect(signInHref("/login", "/payouts")).toBe("/login?next=%2Fpayouts");
  expect(signInHref("/signup", null)).toBe("/signup");
});
