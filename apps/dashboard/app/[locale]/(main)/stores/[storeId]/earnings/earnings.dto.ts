import type { SignedIdUploads } from "@workspace/lib/identity/server";
import type { CancelTallabyPayPayoutError, RequestTallabyPayPayoutError } from "@workspace/lib/tallaby-pay/server";

/** Errors every Earnings action may return besides its own. */
type CommonError = "rateLimited" | "readOnly" | "notFound" | "suspended" | "generic";

export type RequestWithdrawalError = RequestTallabyPayPayoutError | CommonError;
export type RequestWithdrawalResult =
  | { success: true; payoutId: string; amount: string }
  | { success: false; error: RequestWithdrawalError };

export type CancelWithdrawalError = CancelTallabyPayPayoutError | CommonError;
export type CancelWithdrawalResult = { success: true } | { success: false; error: CancelWithdrawalError };

/** The keys of `tallabyPayEarnings.errors` the ID form can show. */
export type KycError = "invalid_input" | "kyc_pending" | "already_verified" | "upload_failed" | "photo_type" | "photo_size" | CommonError;
export type SignKycPhotosResult = ({ error: null } & SignedIdUploads) | { error: KycError };
export type SubmitKycResult = { error: KycError | null };
