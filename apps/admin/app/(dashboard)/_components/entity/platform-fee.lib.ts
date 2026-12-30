import {
  STANDARD_FEE_MIN_PIASTRES,
  isTrialActive,
  type SellerFeeProfile,
} from "@workspace/lib/orders/platform-fee";
import { effectivePlanId } from "@workspace/lib/billing";
import { PLAN_NAMES } from "@workspace/lib/plans";

/**
 * How the Tallaby fee applies to a seller, for display only (PLAN.md §13):
 * a flat EGP 2 per order from the store wallet on Free, nothing on Basic or
 * Pro, nothing during a trial, nothing when exempt. `sellers.commission_rate` is legacy and
 * never shown. The fee itself is computed by `computeSellerPlatformFee`.
 */
export type PlatformFeeState =
  | { kind: "exempt"; label: string }
  | { kind: "trial"; label: string; endsAt: string }
  /** An active paid plan (Basic or Pro): no order fee. */
  | { kind: "paid"; label: string }
  | { kind: "standard"; label: string };

/** The Free plan's fee (EGP since 0217). */
export const FLAT_FEE_LABEL = `${STANDARD_FEE_MIN_PIASTRES / 100} EGP per order`;

export type PlatformFeeSeller = SellerFeeProfile;

export function platformFeeState(seller: PlatformFeeSeller, at: Date = new Date()): PlatformFeeState {
  if (seller.isCommissionExempt) return { kind: "exempt", label: "Fee exempt" };
  if (isTrialActive(seller, at) && seller.feeTrialEndsAt) {
    return { kind: "trial", label: "Free trial", endsAt: new Date(seller.feeTrialEndsAt).toISOString() };
  }
  const plan = effectivePlanId(seller, at);
  if (plan === "free") return { kind: "standard", label: FLAT_FEE_LABEL };
  return { kind: "paid", label: `${PLAN_NAMES[plan]}: no order fee` };
}
