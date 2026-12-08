import type { MateErrorCode } from "./mate.dto";

/** HTTP status per Mate error code, shared by the Mate routes (as the AI shipping-zones route). */
export const MATE_STATUS: Record<MateErrorCode, number> = {
  unauthorized: 401,
  notFound: 404,
  disabled: 503,
  invalid: 400,
  tooLong: 413,
  rateLimited: 429,
  dailyLimit: 429,
  noCredits: 402,
  busy: 503,
  timeout: 504,
  failed: 502,
};
