import { CREDIT_PACK_USD_CENTS } from "@workspace/lib/billing";

/**
 * Opens the one "out of AI points" pop-up (`AiPointsDialog`, in both dashboard
 * layouts) from any AI button. It asks for the first top-up, sells more points
 * from the wallet, or asks for a top-up when the wallet can't pay for them
 * (owner, 2026-12-02 and 2026-12-03; docs/seller-top-up-rules.md §3).
 */
export const AI_POINTS_EVENT = "tallaby:ai-points";
/** Fired after points were bought in the pop-up; `detail` is the new total, for screens that show it. */
export const AI_POINTS_ADDED_EVENT = "tallaby:ai-points-added";

/** GET /api/ai/credits. `live: false` before the USD switch: no points, only daily caps. */
export type AiPointsAnswer =
  | { live: false }
  | { live: true; total: number; notActivated: boolean; walletUsdCents: number; /** Next weekly reset (ISO, Saturday 00:00 Cairo). */ resetsAt?: string };

/**
 * - `activate`: never topped up, so one top-up comes first (it gives points every week).
 * - `buy`: topped up, and the wallet pays for at least one pack.
 * - `topUp`: topped up before, but the wallet can't pay for a pack now.
 * `resetsAt`: when the weekly credits come back, if known.
 */
export type AiPointsOffer = { mode: "activate" | "buy" | "topUp"; walletUsdCents: number; resetsAt?: string };

export function aiPointsOffer({ notActivated, walletUsdCents, resetsAt }: { notActivated: boolean; walletUsdCents: number; resetsAt?: string }): AiPointsOffer {
  const reset = resetsAt ? { resetsAt } : {};
  if (notActivated) return { mode: "activate", walletUsdCents, ...reset };
  return { mode: walletUsdCents >= CREDIT_PACK_USD_CENTS ? "buy" : "topUp", walletUsdCents, ...reset };
}

async function readAiPoints(): Promise<Extract<AiPointsAnswer, { live: true }> | null> {
  try {
    const response = await fetch("/api/ai/credits", { cache: "no-store" });
    if (!response.ok) return null;
    const points = (await response.json()) as AiPointsAnswer;
    return points.live ? points : null;
  } catch {
    return null;
  }
}

/**
 * Call it when an AI action answers "no credits", or used the last one. True
 * when the pop-up opened, so the caller shows no message of its own; false when
 * points don't apply, or the check fails.
 */
export async function askForAiPoints(): Promise<boolean> {
  const points = await readAiPoints();
  if (!points) return false;
  // The pop-up cancels the event when it opens; nobody listening means nothing was shown.
  return !window.dispatchEvent(new CustomEvent<AiPointsOffer>(AI_POINTS_EVENT, { cancelable: true, detail: aiPointsOffer(points) }));
}

/** After a purchase: tells the open screen the new total, read again from the server. */
export async function announceAiPoints(): Promise<void> {
  const points = await readAiPoints();
  if (points) window.dispatchEvent(new CustomEvent<number>(AI_POINTS_ADDED_EVENT, { detail: points.total }));
}
