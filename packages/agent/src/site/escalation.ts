import { smartTierAvailable } from "@workspace/ai";
import { aiCreditCost } from "@workspace/lib/billing/credit-costs";
import type { AiMeter } from "./meter.server";

/**
 * "Try with the stronger AI" (ROADMAP F-142i): after a code turn whose ops were
 * all refused for bad code (after the engine's one retry), the view offers one
 * smart-tier call (no engine retry on that tier) for a price shown on the button. The seller's click resends
 * the same request with `escalate: true`.
 *
 * The server keeps no state between turns, so it cannot prove the previous turn
 * failed. Ruling: an explicit `escalate: true` runs the smart turn at the smart
 * price only when the smart tier is set up and the surface may write code;
 * otherwise the flag is ignored and the turn runs normally at the normal price.
 * This is safe because the price is shown before the click and charged honestly
 * (refunded on failure or no change); the client shows the button only after a
 * failed turn.
 */

export const SITE_EDIT_SMART_FEATURE = "site_edit_smart";
/** The smart turn's output cap: with its single model call (no retry) it bounds the worst-case cost behind the 12-point price. */
export const SITE_EDIT_SMART_MAX_OUTPUT_TOKENS = 6_000;

export type EscalationOffer = { points: number };

/** Whether this turn runs on the smart tier: the seller asked, the smart tier is set up and code is allowed. */
export function shouldEscalate(requested: boolean | undefined, allowCode: boolean, env: NodeJS.ProcessEnv = process.env): boolean {
  return requested === true && allowCode && smartTierAvailable(env);
}

/** Claims the turn's price: `site_edit_smart` on an escalated turn, else the surface's own feature. */
export function chargeSiteTurn(meter: Pick<AiMeter, "charge">, escalated: boolean): ReturnType<AiMeter["charge"]> {
  return escalated ? meter.charge(aiCreditCost(SITE_EDIT_SMART_FEATURE), SITE_EDIT_SMART_FEATURE) : meter.charge();
}

/** The `runSiteEdit` options of an escalated turn: the smart tier and its output cap. On the smart tier `runSiteEdit` makes one call (no engine retry). */
export function escalatedRunOptions(escalated: boolean): { tier?: "smart"; maxOutputTokens?: number } {
  return escalated ? { tier: "smart", maxOutputTokens: SITE_EDIT_SMART_MAX_OUTPUT_TOKENS } : {};
}

/**
 * The offer for the view, or undefined. Only after a normal (not already
 * escalated) code turn that applied nothing and had at least one `invalid_code`
 * refusal, with the smart tier set up.
 */
export function escalationOffer(
  result: { applied: readonly unknown[]; rejected: readonly { code: string }[] },
  ctx: { allowCode: boolean; escalated: boolean },
  env: NodeJS.ProcessEnv = process.env,
): EscalationOffer | undefined {
  if (ctx.escalated || !ctx.allowCode || result.applied.length > 0) return undefined;
  if (!result.rejected.some((r) => r.code === "invalid_code")) return undefined;
  if (!smartTierAvailable(env)) return undefined;
  return { points: aiCreditCost(SITE_EDIT_SMART_FEATURE) };
}
