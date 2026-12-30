import { z } from "zod";

/** What the sign-in page can answer. The keys of `auth.errors` in the message files. */
export type AuthError = "invalid_email" | "wrong_login" | "not_confirmed" | "rate_limited" | "generic";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

/** The address as it is stored, or null. */
export const readEmail = (value: unknown): string | null => email.safeParse(value).data ?? null;

/** Supabase's error as one of ours. `code` is stable; the English text is only a fallback for old servers. */
export function authError(error: { code?: string; message: string; status?: number }): AuthError {
  const { code, message } = error;
  if (code === "invalid_credentials" || /invalid login credentials/i.test(message)) return "wrong_login";
  if (code === "email_not_confirmed" || /email not confirmed/i.test(message)) return "not_confirmed";
  if (code === "email_address_invalid" || code === "validation_failed") return "invalid_email";
  if (error.status === 429 || code?.startsWith("over_") || /rate limit/i.test(message)) return "rate_limited";
  return "generic";
}
