import { Suspense, type ReactNode } from "react";
import { TallabyPayTabs } from "./tallaby-pay.client";
import { loadTallabyPayQueueCounts } from "./tallaby-pay.data";

/**
 * Admin › Tallaby Pay (ROADMAP.md F-100g; design §8). Shoppers of stores with
 * the «طلبي باي» app pay on Tallaby's EasyKash account; Tallaby keeps its fee
 * and owes each store the rest until it is withdrawn. Never cached: the title
 * and tabs are the static frame, the open-work counts stream in.
 */
export default function TallabyPayLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Tallaby Pay</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Customers of stores with Tallaby Pay pay into Tallaby&apos;s EasyKash account. Tallaby keeps its fee and holds the
          rest for the store until the seller withdraws it. Every action here is logged.
        </p>
      </div>
      {/* Zero counts show no badges, so the fallback is the same tabs without numbers. */}
      <Suspense fallback={<TallabyPayTabs counts={{ payouts: 0, refunds: 0, kyc: 0 }} />}>
        <TallabyPayTabsData />
      </Suspense>
      {children}
    </div>
  );
}

async function TallabyPayTabsData() {
  const counts = await loadTallabyPayQueueCounts();
  const c = counts.data ?? { openPayouts: 0, refunds: 0, kyc: 0 };
  return <TallabyPayTabs counts={{ payouts: c.openPayouts, refunds: c.refunds, kyc: c.kyc }} />;
}
