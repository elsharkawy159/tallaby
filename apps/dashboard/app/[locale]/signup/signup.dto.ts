import { z } from "zod";
import { signupInputSchema } from "@workspace/lib/sellers";
import { parseSellerPhone } from "@workspace/lib/sellers/phone";

/**
 * Signup form payloads (PLAN.md §6.1). Error messages are i18n keys under
 * `signup.errors`. The server re-validates with the same schemas.
 */
/** Where a seller goes right after signup when they came for it (the builder, or a hero intake, F-82d). Never a free redirect. */
export { afterSignupPath, type AfterSignupPath } from "@/lib/auth/after-signup.lib";

/** The phone may be from any country; it becomes its stored form. */
export const storeChoiceSchema = signupInputSchema.extend({
  phone: z
    .string()
    .max(40)
    .transform((value, ctx) => {
      const phone = parseSellerPhone(value);
      if (phone) return phone.value;
      ctx.addIssue({ code: "custom", message: "phone_invalid" });
      return z.NEVER;
    }),
});
export type StoreChoiceInput = z.input<typeof storeChoiceSchema>;

/**
 * The setup step for a signed-in user: the store choice plus an industry id
 * (STORE_INDUSTRIES or the signup catalogue), or "other" with the seller's own
 * words in `industryOther`, and optionally a niche of that industry (null or
 * absent: none). All checked on the server (`signupIndustry`).
 */
export type StoreSetupInput = StoreChoiceInput & { industry: string; industryOther?: string; niche?: string | null };

/** Step 1 (account only). `subdomain` is the optional marketing-site pre-fill for step 2. */
export const emailSignupSchema = z.object({
  subdomain: z.string().optional(),
  email: z.email("invalidEmail").max(254),
  password: z.string().min(8, "passwordTooShort").max(72, "passwordTooLong"),
});
export type EmailSignupInput = z.input<typeof emailSignupSchema>;

export type SignupErrorKey =
  | "invalidInput"
  | "invalidSubdomain"
  | "phoneInvalid"
  | "industryRequired"
  | "industryNotAllowed"
  | "subdomainTaken"
  | "emailTaken"
  | "rateLimited"
  | "notSignedIn"
  | "alreadySeller"
  | "generic";

export type SignupResult =
  /** `signup`: a new account was created (Meta CompleteRegistration on the home). */
  | { status: "done"; storeUrl: string; signup?: "email" | "google" }
  | { status: "confirm_email" }
  /** Account created and signed in: show the store step. */
  | { status: "account_created" }
  | { status: "ok" }
  | { status: "error"; error: SignupErrorKey };

export type { SubdomainCheckResult } from "@/components/stores/subdomain-field.client";
