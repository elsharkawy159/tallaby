import { describe, expect, it } from "vitest";
import { pageRedirect } from "./page-access.lib";

describe("pageRedirect", () => {
  it.each(["/", "/join"])("shows %s to everyone", (path) => {
    expect(pageRedirect(path, false)).toBeNull();
    expect(pageRedirect(path, true)).toBeNull();
  });

  it("keeps the sign-in pages for signed-out people", () => {
    for (const path of ["/login", "/signup", "/forgot-password"]) {
      expect(pageRedirect(path, false)).toBeNull();
      expect(pageRedirect(path, true)).toBe("/dashboard");
    }
  });

  it.each(["/dashboard", "/dashboard/services", "/welcome", "/reset-password", "/join/x", "/joiner"])("asks for a sign-in on %s", (path) => {
    expect(pageRedirect(path, false)).toBe("/login");
    expect(pageRedirect(path, true)).toBeNull();
  });
});
