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

/** The languages a store can open in. */
export const storeLanguageSchema = z.enum(["ar", "en"]);
export type StoreLanguage = z.infer<typeof storeLanguageSchema>;

/**
 * The store form for a signed-in user: the store choice, the store name
 * (checked with `storeNameSchema`), its default language, and an industry id
 * (STORE_INDUSTRIES or the signup catalogue), or "other" with the seller's own
 * words in `industryOther`. All checked on the server.
 */
export type StoreSetupInput = StoreChoiceInput & {
  brandName: string;
  defaultLocale: StoreLanguage;
  industry: string;
  industryOther?: string;
};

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
  | { status: "confirm_email" }
  /** Account created and signed in: show the store step. */
  | { status: "account_created" }
  | { status: "ok" }
  | { status: "error"; error: SignupErrorKey };

export type { SubdomainCheckResult } from "@/components/stores/subdomain-field.client";
