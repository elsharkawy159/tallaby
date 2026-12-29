import { describe, expect, it } from "vitest";
import { pageRedirect } from "./page-access.lib";

describe("pageRedirect", () => {
  it.each(["/", "/join", "/freelancers", "/freelancers/mona", "/services", "/services/logo-0123456789", "/categories/design", "/jobs", "/jobs/logo-0123456789"])("shows %s to everyone", (path) => {
    expect(pageRedirect(path, false)).toBeNull();
    expect(pageRedirect(path, true)).toBeNull();
  });

  it("keeps the sign-in pages for signed-out people", () => {
    for (const path of ["/login", "/signup", "/forgot-password"]) {
      expect(pageRedirect(path, false)).toBeNull();
      expect(pageRedirect(path, true)).toBe("/dashboard");
    }
  });

  it.each(["/dashboard", "/dashboard/services", "/dashboard/jobs", "/dashboard/proposals", "/jobsx", "/welcome", "/reset-password", "/join/x", "/joiner", "/freelancersx", "/dashboard/freelancers"])("asks for a sign-in on %s", (path) => {
    expect(pageRedirect(path, false)).toBe("/login");
    expect(pageRedirect(path, true)).toBeNull();
  });
});
