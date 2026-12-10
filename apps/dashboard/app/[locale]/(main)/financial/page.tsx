import { Suspense } from "react";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { FinancialSection } from "./financial.data";
import { FinancialSkeleton } from "./financial.skeleton";

export const instant = true;

/** Account statements. The store wallet has its own page at /wallet. */
export default function FinancialPage() {
  return (
    <Suspense fallback={<FinancialSkeleton />}>
      <FinancialContent />
    </Suspense>
  );
}

async function FinancialContent() {
  // Sales totals wait for activation like the orders behind them (ROADMAP.md F-68).
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;
  return <FinancialSection />;
}
