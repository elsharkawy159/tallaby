import type { WithdrawBlockReason } from "@workspace/lib/referrals";

export type WithdrawActionError = WithdrawBlockReason | "invalid_input" | "not_found" | "rateLimited" | "generic";

export type WithdrawActionResult = { success: true; amount: string } | { success: false; error: WithdrawActionError };
