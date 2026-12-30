import type { PartnerWithdrawBlock } from "@workspace/lib/partners";

/** `moved`: withdrawals are on partners.tallaby.com since `partners_open` is on (F-202a). */
export type WithdrawActionError = PartnerWithdrawBlock | "moved" | "invalid_input" | "not_found" | "rateLimited" | "generic";

export type WithdrawActionResult = { success: true; amount: string } | { success: false; error: WithdrawActionError };
