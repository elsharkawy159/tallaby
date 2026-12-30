import { and, db, eq, sql, walletTransactions } from "@workspace/db";
import { effectivePlanId, FREE_ORDER_FEE_PIASTRES, TOP_UP_MIN_PIASTRES } from "@workspace/lib/billing";
import { loadOrderLock, loadSeller } from "@/lib/auth/require-seller.server";
import { sidebarOffer, type SidebarOffer } from "./sidebar-offer.lib";

/** When the seller's first top-up reached the wallet. Never cached across requests (CLAUDE.md rule 8). */
async function firstTopUpAt(sellerId: string): Promise<string | null> {
  const [row] = await db
    .select({ at: sql<string | null>`min(${walletTransactions.createdAt})` })
    .from(walletTransactions)
    .where(and(eq(walletTransactions.sellerId, sellerId), eq(walletTransactions.type, "top_up")));
  return row?.at ?? null;
}

/**
 * The sidebar card of the session's seller (ids from requireSeller). The plan and the lock are
 * per-request memos the shell reads anyway; the top-up date is read only when it decides the card.
 * A failed read shows no card.
 */
export async function loadSidebarOffer(
  { userId, sellerId }: { userId: string; sellerId: string },
  upgradeHidden: boolean,
): Promise<SidebarOffer | null> {
  try {
    const [seller, lock] = await Promise.all([loadSeller(userId), loadOrderLock(sellerId)]);
    const free = seller ? effectivePlanId(seller) === "free" : false;
    return sidebarOffer({
      free,
      lock,
      firstTopUpAt: free && lock.activated && !upgradeHidden ? await firstTopUpAt(sellerId) : null,
      upgradeHidden,
      orders: Math.floor(TOP_UP_MIN_PIASTRES / FREE_ORDER_FEE_PIASTRES),
    });
  } catch (error) {
    console.error("Error loading the sidebar card:", error);
    return null;
  }
}
