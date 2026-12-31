import { z } from "zod";

/** What a sign-in page can answer. The keys of `auth.errors` in the message files. */
export type AuthError =
  | "invalid_email"
  | "password_short"
  | "weak_password"
  | "wrong_login"
  | "not_confirmed"
  | "email_taken"
  | "same_password"
  | "sign_in_again"
  | "signed_out"
  | "unavailable"
  | "rate_limited"
  | "link_used"
  | "invitation_used"
  | "invitation_password"
  | "invitation_new_password"
  | "invitation_contact"
  | "generic";

export const PASSWORD_MIN = 8;

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

/** The address as Supabase stores it, or null. */
export const readEmail = (value: unknown): string | null => email.safeParse(value).data ?? null;

/** bcrypt, which Supabase uses, reads 72 bytes; longer passwords are refused, never cut. */
export const isPassword = (value: unknown): value is string => typeof value === "string" && value.length >= PASSWORD_MIN && new TextEncoder().encode(value).length <= 72;

/** Supabase's error as one of ours. `code` is stable; the English text is only a fallback for old servers. */
export function authError(error: { code?: string; message: string; status?: number }): AuthError {
  const { code, message } = error;
  if (code === "invalid_credentials" || /invalid login credentials/i.test(message)) return "wrong_login";
  if (code === "email_not_confirmed" || /email not confirmed/i.test(message)) return "not_confirmed";
  if (code === "user_already_exists" || code === "email_exists" || /already registered/i.test(message)) return "email_taken";
  if (code === "same_password" || /different from the old/i.test(message)) return "same_password";
  if (code === "reauthentication_needed") return "sign_in_again";
  if (code === "weak_password") return "weak_password";
  if (code === "email_address_invalid" || code === "validation_failed") return "invalid_email";
  if (error.status === 429 || code?.startsWith("over_") || /rate limit/i.test(message)) return "rate_limited";
  return "generic";
}
