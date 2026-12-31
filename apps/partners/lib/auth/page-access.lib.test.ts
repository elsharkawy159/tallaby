import { describe, expect, it } from "vitest";
import { pageRedirect } from "./page-access.lib";

describe("pageRedirect", () => {
  it.each(["/", "/login", "/signup", "/forgot-password"])("%s is for signed-out people", (path) => {
    expect(pageRedirect(path, false)).toBeNull();
    expect(pageRedirect(path, true)).toBe("/overview");
  });

  it.each(["/overview", "/merchants", "/commissions", "/payouts", "/settings", "/join", "/reset-password", "/loginx", "/login/x"])("asks for a sign-in on %s", (path) => {
    expect(pageRedirect(path, false)).toBe("/login");
    expect(pageRedirect(path, true)).toBeNull();
  });

  it("somebody who comes from an invitation can choose a new password, whoever is signed in here", () => {
    expect(pageRedirect("/forgot-password", true, new URLSearchParams({ next: "/invitation" }))).toBeNull();
    expect(pageRedirect("/forgot-password", true, new URLSearchParams({ next: "/payouts" }))).toBe("/overview");
    for (const path of ["/login", "/signup"]) expect(pageRedirect(path, true, new URLSearchParams({ next: "/invitation" }))).toBe("/overview");
  });
});
