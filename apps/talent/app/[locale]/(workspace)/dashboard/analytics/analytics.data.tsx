import { Eye, MessageCircle, MousePointerClick, Package, UserRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { FREELANCER_CHANNELS, FREELANCER_PERIODS } from "@workspace/lib/freelancers";
import { getFreelancerAnalytics, type FreelancerAnalytics } from "@workspace/lib/freelancers/server";
import { cn } from "@workspace/ui/lib/utils";
import { EmptyState, KpiCard, KpiGrid, SectionCard, StatusBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireFreelancer } from "@/lib/auth/session.server";
import { formatDay, formatNumber, formatPercent } from "@/lib/i18n/format.lib";
import { parsePeriod, percentChange } from "./analytics.lib";
import { TrendChart } from "./trend-chart.client";

export async function AnalyticsData({ searchParams }: { searchParams: Promise<{ days?: string | string[] }> }) {
  const [{ days: param }, { userId }] = await Promise.all([searchParams, requireFreelancer()]);
  const period = parsePeriod(param);
  const [t, locale, analytics] = await Promise.all([getTranslations("analytics"), getLocale(), getFreelancerAnalytics(userId, period)]);
  const { current, previous, days, channels, services } = analytics;
  const number = (value: number) => formatNumber(value, locale);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <nav aria-label={t("period")} className="inline-flex max-w-full gap-1 rounded-full bg-(--s-fill) p-1 max-[600px]:w-full">
          {FREELANCER_PERIODS.map((value) => (
            <Link
              key={value}
              href={`/dashboard/analytics?days=${value}`}
              scroll={false}
              aria-current={value === period ? "true" : undefined}
              className={cn(
                "inline-flex h-(--s-h-sm) items-center justify-center rounded-full px-4 text-[13px] font-semibold whitespace-nowrap text-(--s-muted) transition-colors duration-150 hover:text-(--s-ink) max-[600px]:h-10 max-[600px]:flex-1 max-[600px]:px-2",
                value === period && "bg-(--s-surface) text-(--s-ink) shadow-(--s-shadow-card) dark:bg-(--s-field)",
              )}
            >
              {t("days", { days: value })}
            </Link>
          ))}
        </nav>
        <p className="text-[12.5px] text-(--s-subtle)">{t("compare")}</p>
      </div>

      <KpiGrid>
        <KpiCard label={t("profileViews")} icon={UserRound} value={number(current.profileViews)} delta={percentChange(current.profileViews, previous.profileViews)} />
        <KpiCard label={t("serviceViews")} icon={Eye} value={number(current.serviceViews)} delta={percentChange(current.serviceViews, previous.serviceViews)} />
        <KpiCard label={t("contacts")} icon={MessageCircle} tone="success" value={number(current.contacts)} delta={percentChange(current.contacts, previous.contacts)} />
        <KpiCard label={t("contactRate")} icon={MousePointerClick} tone="accent" value={formatPercent(current.contactRate, locale)} delta={percentChange(current.contactRate, previous.contactRate)} />
      </KpiGrid>

      <SectionCard title={t("viewsChart")}>
        <TrendChart
          data={days}
          label={t("viewsChart")}
          empty={t("noNumbers")}
          series={[
            { key: "serviceViews", label: t("serviceViews"), total: number(current.serviceViews) },
            { key: "profileViews", label: t("profileViews"), total: number(current.profileViews) },
          ]}
        />
      </SectionCard>
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-(--s-gap-page) max-[900px]:grid-cols-1 max-[600px]:gap-3.5">
        <SectionCard title={t("contactsChart")}>
          <TrendChart data={days} label={t("contactsChart")} empty={t("noNumbers")} series={[{ key: "contacts", label: t("contacts"), total: number(current.contacts) }]} />
        </SectionCard>
        <Channels channels={channels} locale={locale} />
      </div>
      <Services services={services} locale={locale} />
      <DailyNumbers days={days} locale={locale} />
      <p className="text-xs text-(--s-subtle)">{t("howWeCount")}</p>
    </>
  );
}

async function Channels({ channels, locale }: { channels: FreelancerAnalytics["channels"]; locale: string }) {
  const [t, tChannels] = await Promise.all([getTranslations("analytics"), getTranslations("channels")]);
  const most = Math.max(1, ...Object.values(channels));
  return (
    <SectionCard title={t("channels")} description={t("channelsNote")}>
      <dl className="flex flex-col gap-3.5">
        {FREELANCER_CHANNELS.map((channel) => (
          <div key={channel} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 text-[13px]">
            <dt className="font-semibold text-(--s-text)">{tChannels(channel)}</dt>
            <dd className="font-bold text-(--s-ink) tabular-nums">{formatNumber(channels[channel], locale)}</dd>
            {/* The bar grows from the start side, so its square end sits on the baseline. */}
            <span aria-hidden className="col-span-2 h-2 rounded-e-[4px] bg-(--s-fill)">
              <span className="block h-full rounded-e-[4px] bg-(--s-series-1)" style={{ width: `${(channels[channel] / most) * 100}%` }} />
            </span>
          </div>
        ))}
      </dl>
    </SectionCard>
  );
}

const TH = "py-2 text-xs font-semibold text-(--s-subtle)";
const TD = "py-3 text-[13px] tabular-nums";

async function Services({ services, locale }: { services: FreelancerAnalytics["services"]; locale: string }) {
  const t = await getTranslations("analytics");
  if (services.length === 0) {
    return (
      <SectionCard title={t("services")}>
        <EmptyState icon={Package} title={t("noServices")} />
      </SectionCard>
    );
  }
  return (
    <SectionCard title={t("services")}>
      <table className="w-full">
        <thead>
          <tr className="border-b border-(--s-line-soft)">
            <th scope="col" className={cn(TH, "text-start")}>
              {t("service")}
            </th>
            <th scope="col" className={cn(TH, "ps-3 text-end")}>
              {t("views")}
            </th>
            <th scope="col" className={cn(TH, "ps-3 text-end")}>
              {t("contacts")}
            </th>
            <th scope="col" className={cn(TH, "ps-3 text-end")}>
              {t("rate")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-(--s-line-soft)">
          {services.map((service) => (
            <tr key={service.id}>
              <th scope="row" className="py-3 text-start text-[13px] leading-[1.6] font-semibold [overflow-wrap:anywhere] text-(--s-ink)">
                <bdi>{service.title}</bdi>
                {service.deleted && <StatusBadge className="ms-2 align-middle">{t("deleted")}</StatusBadge>}
              </th>
              <td className={cn(TD, "ps-3 text-end")}>{formatNumber(service.views, locale)}</td>
              <td className={cn(TD, "ps-3 text-end")}>{formatNumber(service.contacts, locale)}</td>
              <td className={cn(TD, "ps-3 text-end")}>{formatPercent(service.contactRate, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </SectionCard>
  );
}

/** The charts as a table, newest day first. */
async function DailyNumbers({ days, locale }: { days: FreelancerAnalytics["days"]; locale: string }) {
  const t = await getTranslations("analytics");
  return (
    <details className="group rounded-(--s-r-card) border border-(--s-line) bg-(--s-glass) shadow-(--s-shadow-card) max-[600px]:rounded-[20px]">
      <summary className="flex min-h-12 cursor-pointer items-center px-(--s-pad-card) text-[13px] font-semibold text-(--s-link)">{t("daily")}</summary>
      <div className="max-h-96 overflow-y-auto px-(--s-pad-card) pb-3">
        <table className="w-full">
          <thead>
            <tr>
              {(["day", "serviceViews", "profileViews", "contacts"] as const).map((key) => (
                <th key={key} scope="col" className={cn(TH, "sticky top-0 bg-(--s-surface)", key === "day" ? "text-start" : "ps-3 text-end")}>
                  {t(key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-(--s-line-soft)">
            {[...days].reverse().map((row) => (
              <tr key={row.day}>
                <th scope="row" className="py-2 text-start text-[13px] font-medium whitespace-nowrap">
                  {formatDay(row.day, locale)}
                </th>
                <td className="ps-3 text-end text-[13px] tabular-nums">{formatNumber(row.serviceViews, locale)}</td>
                <td className="ps-3 text-end text-[13px] tabular-nums">{formatNumber(row.profileViews, locale)}</td>
                <td className="ps-3 text-end text-[13px] tabular-nums">{formatNumber(row.contacts, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
