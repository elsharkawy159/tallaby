import Link from "next/link";
import { Gift, Globe, ShoppingCart, Users } from "lucide-react";
import { HEARD_ABOUT_US_LABELS, type HeardAboutUsSource } from "@workspace/lib/sellers";
import { cn } from "@workspace/ui/lib/utils";
import { Panel, Pill, StatCard, StatGrid, number, percent, type PillTone } from "@/components/admin-ui";
import type { HeardAboutUsCount, SellerStats } from "./sellers.types";
import {
  sellerTrialBadge,
  type SellerTrialBadge as SellerTrialBadgeView,
  type SellerTrialStatus,
} from "./seller-trial.lib";

const TRIAL_TONES: Record<SellerTrialBadgeView["tone"], PillTone> = {
  offline: "danger",
  in_review: "warning",
  soon: "warning",
  in_trial: "primary",
};

/**
 * Where the seller stands with the trial (seller-trial.lib.ts): days left before
 * every store goes offline, the stores offline since the trial ended, or a manual
 * top-up in review keeping them online. Nothing for an activated seller.
 */
export function SellerTrialBadge({ trial }: { trial: SellerTrialStatus | undefined }) {
  const badge = sellerTrialBadge(trial);
  if (!badge) return null;
  return (
    <div title={badge.title}>
      <Pill tone={TRIAL_TONES[badge.tone]}>{badge.label}</Pill>
      <div className="mt-0.5 text-xs whitespace-nowrap text-muted-foreground">{badge.detail}</div>
    </div>
  );
}

/** Header numbers of the sellers directory. */
export function SellerStatsCards({ stats }: { stats: SellerStats }) {
  return (
    <StatGrid>
      <StatCard
        label="Sellers"
        value={stats.totalSellers}
        icon={Users}
        hint={`+${number(stats.newSellersToday)} today, ${number(stats.newSellersThisMonth)} new this month`}
      />
      <StatCard
        label="Website published"
        value={stats.sellersWithPublishedSite}
        icon={Globe}
        hint={`${percent(stats.sellersWithPublishedSite, stats.totalSellers)} of sellers, ${number(stats.totalStores)} stores in total`}
      />
      <StatCard
        label="Selling (last 30 days)"
        value={stats.sellersSellingLast30Days}
        icon={ShoppingCart}
        hint={`${percent(stats.sellersSellingLast30Days, stats.totalSellers)} of sellers made a sale`}
      />
      <StatCard
        label="In trial"
        value={stats.sellersInTrial}
        icon={Gift}
        hint={`New, not topped up yet. ${stats.negativeWallets > 0 ? `${number(stats.negativeWallets)} sellers with a negative wallet` : "No negative wallets"}`}
      />
    </StatGrid>
  );
}

/**
 * The "where did you hear about us" answers (0099) on one strip, most common
 * first. A channel filters the table to its sellers.
 */
export function HeardAboutUsPanel({ counts, selected }: { counts: HeardAboutUsCount[]; selected: string[] }) {
  const channels = counts
    .filter((row): row is HeardAboutUsCount & { source: HeardAboutUsSource } => row.source !== "unknown")
    .sort((a, b) => b.count - a.count);
  const answered = channels.reduce((sum, row) => sum + row.count, 0);
  const unanswered = counts.find((row) => row.source === "unknown")?.count ?? 0;

  return (
    <Panel className="gap-x-4 gap-y-2.5 px-4 py-3 lg:flex-row lg:items-center">
      <div className="shrink-0">
        <h2 className="text-[13px] font-bold">Where sellers heard about us</h2>
        <p className="text-xs text-muted-foreground">
          {answered > 0
            ? `${number(answered)} answered, ${number(unanswered)} not yet`
            : "No answers yet. Sellers are asked once, the next time they open their dashboard."}
        </p>
      </div>
      {answered > 0 && (
        <ul className="flex flex-wrap gap-1.5 lg:ml-auto lg:justify-end">
          {channels.map((row) => {
            const on = selected.length === 1 && selected[0] === row.source;
            return (
              <li key={row.source}>
                <Link
                  href={`/sellers?source=${row.source}`}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "inline-flex items-baseline gap-1.5 rounded-full border px-2.5 py-1 text-xs tabular-nums outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                    on && "border-transparent bg-primary-soft text-primary-ink hover:bg-primary-soft",
                  )}
                >
                  {HEARD_ABOUT_US_LABELS[row.source]}
                  <b className="font-semibold">{number(row.count)}</b>
                  <span className={on ? undefined : "text-muted-foreground"}>{percent(row.count, answered)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
