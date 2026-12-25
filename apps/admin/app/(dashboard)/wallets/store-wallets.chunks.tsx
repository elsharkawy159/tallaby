import Link from "next/link";
import { ArrowDownToLine, Landmark, Receipt, TrendingDown, TriangleAlert } from "lucide-react";
import type { StoreWalletTotals } from "@workspace/lib/admin/server";
import { MANUAL_TOP_UP_METHODS } from "@workspace/lib/store-wallet";
import { StatCard, StatGrid, number } from "@/components/admin-ui";
import { egp, walletMoney } from "./store-wallets.lib";

const TO_REVIEW_HREF = `/wallets?tab=topups&status=pending&provider=${MANUAL_TOP_UP_METHODS.join(",")}`;

const wallets = (count: number) => `${number(count)} ${count === 1 ? "wallet" : "wallets"}`;

/** Platform totals of the store wallets. They ignore the filters below. */
export function StoreWalletTotalsCards({ totals }: { totals: StoreWalletTotals }) {
  const money = (value: string) => walletMoney(value, totals.currency);
  /** The amount big, its currency small beside it; the space lets it wrap on a phone. */
  const amount = (value: string) => ({ value: `${money(value).split(" ")[0]} `, unit: totals.currency });
  return (
    <div className="flex flex-col gap-3">
      {totals.mismatchCount > 0 && (
        <div role="alert" className="flex items-start gap-3 rounded-[14px] bg-destructive-soft px-4 py-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive-foreground" aria-hidden />
          <p>
            <b className="font-semibold">{wallets(totals.mismatchCount)}</b>{" "}
            {totals.mismatchCount === 1 ? "doesn't" : "don't"} match the ledger.{" "}
            <Link href="/wallets?check=mismatch" className="font-semibold underline underline-offset-2">
              Check now
            </Link>
          </p>
        </div>
      )}
      <StatGrid>
        <StatCard
          label="Held for sellers"
          {...amount(totals.totalHeld)}
          icon={Landmark}
          hint={`Net ${money(totals.netBalance)} across ${wallets(totals.walletCount)}`}
        />
        <StatCard
          label="Owed by sellers"
          {...amount(totals.totalOwed)}
          icon={TrendingDown}
          href="/wallets?balance=negative"
          hint={`${wallets(totals.negativeCount)} below zero`}
        />
        <StatCard
          label="Fees earned, 30 days"
          {...amount(totals.fees30d)}
          icon={Receipt}
          hint={`All time ${money(totals.feesAllTime)}, net of reversals`}
        />
        <StatCard
          label="Top-ups credited, 30 days"
          {...amount(totals.topUps30d)}
          icon={ArrowDownToLine}
          hint={
            totals.pendingReviewCount > 0 ? (
              <Link href={TO_REVIEW_HREF} className="text-accent-ink">
                {number(totals.pendingReviewCount)} to review, {egp(totals.pendingReviewAmount)} paid
              </Link>
            ) : (
              "None to review"
            )
          }
        />
      </StatGrid>
      <p className="text-xs text-muted-foreground">
        {totals.mismatchCount === 0 && "Ledger check: every balance equals the sum of its entries. "}
        Sales credited in 30 days: {money(totals.sales30d)}.{" "}
        {totals.inactiveCount > 0 && (
          <>
            <Link href="/wallets?status=frozen,closed" className="underline underline-offset-2 hover:text-foreground">
              {wallets(totals.inactiveCount)} frozen or closed
            </Link>
            .{" "}
          </>
        )}
        {totals.currency === "EGP" &&
          "Totals count EGP wallets and entries only; the USD entries from the dollar period stay in each wallet's history and net to zero."}
      </p>
    </div>
  );
}
