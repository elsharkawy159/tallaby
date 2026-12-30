import { describe, expect, it } from "vitest";
import { authError, readEmail } from "./auth.lib";

it("reads an email the way it is stored", () => {
  expect(readEmail("  Mona@Example.COM ")).toBe("mona@example.com");
  for (const wrong of ["", "mona", "mona@", "a b@example.com", null, undefined, `${"a".repeat(250)}@example.com`]) expect(readEmail(wrong)).toBeNull();
});

describe("authError", () => {
  it.each([
    [{ code: "invalid_credentials", message: "Invalid login credentials", status: 400 }, "wrong_login"],
    [{ message: "Invalid login credentials" }, "wrong_login"],
    [{ code: "email_not_confirmed", message: "Email not confirmed" }, "not_confirmed"],
    [{ code: "over_request_rate_limit", message: "slow down", status: 429 }, "rate_limited"],
    [{ code: "unexpected_failure", message: "Database error", status: 500 }, "generic"],
  ] as const)("%o", (error, expected) => expect(authError(error)).toBe(expected));
});
