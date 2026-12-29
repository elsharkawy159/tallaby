import { describe, expect, it } from "vitest";
import { nextPath, signInHref } from "./next-path.lib";

describe("nextPath", () => {
  it.each(["/dashboard", "/dashboard/saved", "/welcome", "/welcome?as=work", "/welcome?as=hire", "/reset-password", "/services/0123456789", "/jobs/0123456789", "/dashboard/jobs/new", "/dashboard/proposals", "/freelancers/mona-adel", "/chat/freelancer/f9de6575-0000-4000-8000-000000000001", "/dashboard/messages/f9de6575-0000-4000-8000-000000000001", "/dashboard/projects", "/dashboard/projects/f9de6575-0000-4000-8000-000000000001", "/request/f9de6575-0000-4000-8000-000000000001"])("keeps %s", (value) => {
    expect(nextPath(value)).toBe(value);
  });

  it.each([
    null,
    undefined,
    ["/welcome"],
    "",
    "/",
    "//evil.com",
    "/\\evil.com",
    "https://evil.com",
    "@evil.com",
    "/dashboard/services",
    "/dashboard/jobs/0123456789",
    "/jobs/new",
    "/chat/admin/f9de6575-0000-4000-8000-000000000001",
    "/chat/freelancer/x",
    "/request/x",
    "/dashboard/messages/f9de6575-0000-4000-8000-000000000001/..",
    "/welcome?as=admin",
    "/reset-password?x=1",
    "/%2Fevil.com",
    "/services/0123456789/../../login",
    "/services/0123456789\n",
    "/services/012345678",
    "/freelancers/mona@evil.com",
    "/freelancers//evil.com",
    "/freelancers/mona?x=1",
    `/freelancers/${"a".repeat(80)}`,
  ])("sends %s to the fallback", (value) => {
    expect(nextPath(value)).toBe("/dashboard");
    expect(nextPath(value, "/welcome")).toBe("/welcome");
  });
});

it("a sign-in page keeps where to go next", () => {
  expect(signInHref("/login", "/welcome?as=hire")).toBe("/login?next=%2Fwelcome%3Fas%3Dhire");
  expect(new URL(signInHref("/signup", "/services/0123456789"), "https://x.test").searchParams.get("next")).toBe("/services/0123456789");
  expect(signInHref("/login", null)).toBe("/login");
});
