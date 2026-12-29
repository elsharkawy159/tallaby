import { describe, expect, it } from "vitest";
import { authError, isPassword, readEmail } from "./auth.lib";

describe("sign-in input", () => {
  it("reads an email the way Supabase stores it", () => {
    expect(readEmail("  Mona@Example.COM ")).toBe("mona@example.com");
    for (const wrong of ["", "mona", "mona@", "a b@example.com", null, undefined, `${"a".repeat(250)}@example.com`]) expect(readEmail(wrong)).toBeNull();
  });

  it("takes passwords of 8 characters up to what Supabase can read", () => {
    expect(isPassword("12345678")).toBe(true);
    expect(isPassword("1234567")).toBe(false);
    expect(isPassword("a".repeat(72))).toBe(true);
    expect(isPassword("a".repeat(73))).toBe(false);
    // An Arabic letter is two bytes.
    expect(isPassword("م".repeat(36))).toBe(true);
    expect(isPassword("م".repeat(37))).toBe(false);
    expect(isPassword(undefined)).toBe(false);
  });
});

describe("authError", () => {
  it.each([
    [{ code: "invalid_credentials", message: "Invalid login credentials", status: 400 }, "wrong_login"],
    [{ message: "Invalid login credentials" }, "wrong_login"],
    [{ code: "email_not_confirmed", message: "Email not confirmed" }, "not_confirmed"],
    [{ code: "user_already_exists", message: "User already registered" }, "email_taken"],
    [{ code: "same_password", message: "New password should be different from the old password." }, "same_password"],
    [{ code: "reauthentication_needed", message: "Password update requires reauthentication" }, "sign_in_again"],
    [{ code: "over_email_send_rate_limit", message: "For security purposes, you can only request this after 42 seconds.", status: 429 }, "rate_limited"],
    [{ code: "unexpected_failure", message: "Database error", status: 500 }, "generic"],
  ] as const)("%o", (error, expected) => {
    expect(authError(error)).toBe(expected);
  });
});
