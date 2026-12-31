import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";
import { NewPasswordHint, PasswordField } from "./signup-fields.client";

vi.mock("./subdomain.server", () => ({ checkSubdomainAvailability: vi.fn() }));

const render = (node: ReactNode) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={{ signup: messages.signup }}>
      {node}
    </NextIntlClientProvider>,
  );
const hint = (value: string, touched = false, error?: string) => render(<NewPasswordHint value={value} touched={touched} error={error} />);

describe("the hint under a new password", () => {
  it("says fine only for one that the server takes", () => {
    expect(hint("short")).toContain("At least 8 characters.");
    expect(hint("short")).not.toContain("text-destructive");
    expect(hint("short", true)).toContain("text-destructive");
    expect(hint("long-enough")).toContain("Looks good");
    // 40 Arabic letters are 80 bytes, and Supabase takes 72.
    for (const long of ["م".repeat(40), "a".repeat(73)]) {
      expect(hint(long)).toContain("This password is too long.");
      expect(hint(long)).toContain("text-destructive");
    }
    expect(hint("م".repeat(36))).toContain("Looks good");
  });

  it("gives way to what the server said", () => {
    expect(hint("password1", true, "Easy to guess.")).toContain("Easy to guess.");
    expect(hint("password1", true, "Easy to guess.")).not.toContain("Looks good");
  });

  it("the field names its line only when there is one", () => {
    const field = (describedBy?: string) => render(<PasswordField ref={null} value="" onChange={() => {}} autoComplete="new-password" bad={false} describedBy={describedBy} />);
    expect(field("signup-password-hint")).toContain('aria-describedby="signup-password-hint"');
    expect(field()).not.toContain("aria-describedby");
  });
});
