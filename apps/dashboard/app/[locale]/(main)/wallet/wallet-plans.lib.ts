import type { PlanPaymentError } from "./plan-checkout.server";

/** The message for a plan payment that couldn't open, reusing the plan and top-up errors. */
export function planPaymentErrorKey(error: PlanPaymentError) {
  switch (error) {
    case "not_live":
    case "not_found":
    case "already_on_plan":
    case "not_upgrade":
    case "renewed_ahead":
      return `planLive.errors.${error}` as const;
    case "not_configured":
    case "provider_error":
    case "rateLimited":
      return `storeWallet.topUp.errors.${error}` as const;
    case "wallet_inactive":
    case "notAllowed":
      return "planLive.errors.unauthorized" as const;
    default:
      return "planLive.errors.generic" as const;
  }
}
