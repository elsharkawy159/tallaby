import { z } from "zod";
import { signupInputSchema } from "@workspace/lib/sellers";

/**
 * Signup form payloads (PLAN.md §6.1). Error messages are i18n keys under
 * `signup.errors`. The server re-validates with the same schemas.
 */
/** Where a seller goes right after signup when they came for it (the builder, or a hero intake, F-82d). Never a free redirect. */
export { afterSignupPath, type AfterSignupPath } from "@/lib/auth/after-signup.lib";

export const storeChoiceSchema = signupInputSchema;
export type StoreChoiceInput = z.input<typeof storeChoiceSchema>;

/**
 * The setup steps for a signed-in user: the store choice, the brand name (the
 * store's first name, checked with `storeNameSchema`), an industry id
 * (STORE_INDUSTRIES or the signup catalogue), or "other" with the seller's own
 * words in `industryOther`, and optionally a niche of that industry (null or
 * absent: none). All checked on the server (`signupIndustry`).
 */
export type StoreSetupInput = StoreChoiceInput & { brandName: string; industry: string; industryOther?: string; niche?: string | null };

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
  | "brandNameInvalid"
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
