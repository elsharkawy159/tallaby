import { NextResponse } from "next/server";
import { getAiCreditStatus } from "@workspace/lib/billing/credits";
import { getBillingState } from "@workspace/lib/billing/server";
import { getStoreWalletBalance } from "@/app/[locale]/(main)/wallet/store-wallet.server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import type { AiPointsAnswer } from "@/lib/billing/ai-points.lib";

/** Credits left on the session's account, whether they still need a first top-up, and what the wallet can pay (`askForAiPoints`; ROADMAP.md F-57c). */
export async function GET() {
  let sellerId: string;
  try {
    sellerId = (await requireSeller()).sellerId;
  } catch (error) {
    if (isAccessError(error)) return new NextResponse(null, { status: 401 });
    throw error;
  }
  const billing = await getBillingState();
  // No credits while billing is off: the buttons run on the daily cap alone.
  if (!billing.billingLive) return NextResponse.json({ live: false }, { headers: { "Cache-Control": "no-store" } });
  const [credits, wallet] = await Promise.all([getAiCreditStatus(sellerId), getStoreWalletBalance(sellerId)]);
  const answer: AiPointsAnswer = {
    live: true,
    total: credits.total,
    notActivated: credits.notActivated,
    walletPiastres: Math.round((wallet?.balance ?? 0) * 100),
    resetsAt: credits.resetsAt,
  };
  return NextResponse.json(answer, { headers: { "Cache-Control": "no-store" } });
}
