import { z } from "zod";

/** Settings › Delete account (0207). Shared by the page, the actions and their tests. */

/** Days between the request and the permanent deletion. */
export const ACCOUNT_DELETION_DAYS = 30;
/** How long a code works (the backend email says the same number). */
export const DELETION_CODE_MINUTES = 10;
/** Codes sent per seller per hour. */
export const DELETION_CODE_SENDS_PER_HOUR = 3;
/** Wrong tries before the code stops working. */
export const DELETION_CODE_MAX_ATTEMPTS = 5;

/** Where a seller asks to cancel (or deletes without the app). */
export const ACCOUNT_DELETION_CONTACT_EMAIL = "omar@tallaby.com";

export const confirmAccountDeletionSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
  understood: z.literal(true),
});

export type ConfirmAccountDeletionInput = z.infer<typeof confirmAccountDeletionSchema>;

export type SendCodeError = "notAvailable" | "rateLimited" | "noEmail" | "alreadyRequested" | "sendFailed" | "generic";
export type ConfirmError =
  | "notAvailable"
  | "invalidInput"
  | "noCode"
  | "wrongCode"
  | "tooManyTries"
  | "generic";

export type SendCodeResult = { success: true; email: string } | { success: false; error: SendCodeError };
/** On success the action redirects to the login page, so only errors come back. */
export type ConfirmResult = { success: false; error: ConfirmError };
