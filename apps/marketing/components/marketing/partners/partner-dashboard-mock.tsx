import { Copy } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { BASIC_MONTHLY_PIASTRES, PRO_MONTHLY_PIASTRES } from "@workspace/lib/billing";
import { planName } from "@workspace/lib/plans";
import { commissionPiastres, fromPiastres } from "@workspace/lib/referrals";
import { cn } from "@workspace/ui/lib/utils";
import { Ltr, Num } from "@/components/marketing/site/layout-primitives";
import { formatEgpPrice } from "@/lib/marketing/pricing.lib";

const STORES = [
  { id: "first", plan: "pro", price: PRO_MONTHLY_PIASTRES, stage: "active" },
  { id: "second", plan: "basic", price: BASIC_MONTHLY_PIASTRES, stage: "active" },
  { id: "third", plan: "free", price: 0, stage: "trial" },
] as const;
const STATS = [
  { id: "visits", value: 128 },
  { id: "signups", value: 9 },
  { id: "paid", value: 4 },
] as const;

/** partners.tallaby.com, drawn: the link, its results and each seller. Made-up stores and visits, and the caption says so. */
export async function PartnerDashboardMock() {
  const [t, locale] = await Promise.all([getTranslations("partners.dashboard.mock"), getLocale()]);
  return (
    <figure className="m-0">
      <div aria-hidden className="rounded-card-lg border border-line bg-surface p-4 shadow-stage sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[15px] font-bold text-ink-900">{t("title")}</span>
          <span className="inline-flex items-center gap-2 rounded-full bg-tint px-3 py-1.5 text-[13px] font-semibold text-ink-brand">
            <Ltr className="font-latin">partners.tallaby.com/go/…</Ltr>
            <Copy className="size-3.5" />
          </span>
        </div>
        <div className="mt-5 grid grid-cols-3 divide-x divide-line rounded-card-sm border border-line">
          {STATS.map((stat) => (
            <span key={stat.id} className="px-3 py-3 sm:px-5 sm:py-4">
              <span className="block text-[13px] text-ink-500">{t(stat.id)}</span>
              <Num className="text-2xl font-bold text-ink-900">{stat.value}</Num>
            </span>
          ))}
        </div>
        <div className="mt-3 divide-y divide-line">
          {STORES.map((store) => (
            <div key={store.id} className="flex items-center gap-3 py-3.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold text-ink-900">{t(`stores.${store.id}`)}</span>
                <span className="block font-latin text-[13px] text-ink-500">{planName(store.plan)}</span>
              </span>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", store.stage === "active" ? "bg-tint text-ink-brand" : "bg-amber-100 text-amber-ink")}>{t(`stages.${store.stage}`)}</span>
              <span className="w-[92px] text-end text-[14px] font-bold text-ink-900 tabular-nums">{store.price ? `+${formatEgpPrice(commissionPiastres(fromPiastres(store.price)), locale)}` : "–"}</span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-3 text-center text-[13px] text-ink-500">{t("example")}</figcaption>
    </figure>
  );
}
