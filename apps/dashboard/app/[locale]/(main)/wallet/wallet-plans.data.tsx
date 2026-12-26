import { loadBillingState } from "@/lib/billing/billing-state.server";
import { loadPlanState } from "../settings/plan/plan-state.server";
import { getStoreWalletBalance } from "./store-wallet.server";
import { WalletPlans } from "./wallet-plans.client";

/** The plans at the bottom of /wallet (ROADMAP.md F-161). A money read: streamed, never cached (rule 8). */
export async function WalletPlansSection({ sellerId }: { sellerId: string }) {
  if (!(await loadBillingState()).billingLive) return null;
  const [planState, wallet] = await Promise.all([loadPlanState(sellerId), getStoreWalletBalance(sellerId)]);
  return <WalletPlans planState={planState} walletBalance={wallet?.balance ?? 0} />;
}
