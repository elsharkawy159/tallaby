import { Suspense } from "react";
import Link from "next/link";
import { ArrowDownToLine, HandCoins, Undo2, Wallet } from "lucide-react";
import { parseDateRange } from "@workspace/lib/tallaby-pay";
import { cn } from "@workspace/ui/lib/utils";
import {
  FilterBar,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  StatCard,
  StatGrid,
  date,
  money,
  number,
} from "@/components/admin-ui";
import { buildHref } from "../_components/admin-pager";
import { pageMetadata } from "../_components/layout/sidebar.config";
import { PayLoadError } from "./tallaby-pay.chunks";
import { loadTallabyPayOverview } from "./tallaby-pay.data";
import { PAID_RANGE_FILTER, isNegativeAmount } from "./tallaby-pay.lib";

export const metadata = pageMetadata("/tallaby-pay");
export const instant = true;

interface PageProps {
  searchParams: Promise<{ from?: string; to?: string }>;
}

/** Totals: what customers paid, Tallaby's fees, what Tallaby owes the stores and what it paid out. */
export default function TallabyPayOverviewPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="overview" />}>
      <TallabyPayOverviewContent searchParams={searchParams} />
    </Suspense>
  );
}

/** URL params: `from`, `to` (Cairo days). */
async function TallabyPayOverviewContent({ searchParams }: PageProps) {
  const range = parseDateRange(await searchParams);
  const result = await loadTallabyPayOverview(range);
  if (!result.data) return <PayLoadError error={result.error} />;
  const o = result.data;
  const period = range.from || range.to ? `${range.from ? date(range.from) : "Start"} to ${range.to ? date(range.to) : "today"}` : "All time";

  return (
    <>
      <FilterBar filters={[PAID_RANGE_FILTER]} />
      <section className="space-y-3" aria-labelledby="tp-flow">
        <h2 id="tp-flow" className="text-[15px] font-bold">
          Money in and out <span className="font-medium text-muted-foreground">· {period}</span>
        </h2>
        <StatGrid>
          <StatCard label="Collected from customers" value={money(o.gross)} hint={`${number(o.sales)} payments`} icon={HandCoins} href={buildHref("/tallaby-pay/sales", { from: range.from, to: range.to })} />
          <StatCard label="Refunded to customers" value={money(o.refunded)} hint={`${number(o.refundedCount)} refunds`} icon={Undo2} />
          <StatCard label="Paid out to sellers" value={money(o.paidOut)} hint={`${number(o.paidOutCount)} withdrawals`} icon={ArrowDownToLine} />
          <StatCard
            label="Store wallets now"
            value={o.wallets}
            icon={Wallet}
            hint={
              <>
                <Link href="/tallaby-pay/wallets?filter=negative">{number(o.negativeWallets)} negative</Link>
                {" · "}
                <Link href="/tallaby-pay/wallets?filter=frozen">{number(o.frozenWallets)} frozen</Link>
              </>
            }
          />
        </StatGrid>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        {/* The Fees box (design §8): Tallaby's income from Tallaby Pay. */}
        <Panel>
          <PanelHeader title="Fees box" description={`Tallaby's fee on sales that were not refunded. ${period}.`} />
          <PanelBody className="gap-4">
            <Total value={o.fees} />
            <dl className="grid grid-cols-2 gap-4">
              <Figure label="This month (Cairo)" value={o.feesThisMonth} />
              <Figure label="All time" value={o.feesAllTime} />
            </dl>
          </PanelBody>
        </Panel>
        <Panel>
          <PanelHeader title="Owed to sellers now" description="Across every store, whatever the dates above." />
          <PanelBody className="gap-4">
            <Total value={o.owed.total} />
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Figure label="Pending" value={o.owed.pending} note="Waiting for delivery" />
              <Figure label="Available" value={o.owed.available} />
              <Figure label="Reserved" value={o.owed.reserved} note="In open withdrawals" />
            </dl>
          </PanelBody>
        </Panel>
      </div>
    </>
  );
}

function Total({ value }: { value: string }) {
  return (
    <p className={cn("text-3xl font-bold tracking-tight tabular-nums sm:text-4xl", isNegativeAmount(value) && "text-destructive-foreground")}>
      {money(value)}
    </p>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("text-lg font-semibold tabular-nums", isNegativeAmount(value) && "text-destructive-foreground")}>{money(value)}</dd>
      {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}
