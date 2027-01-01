import { BadgePercent, Calculator as CalculatorIcon, ChartColumn, Coins, HandCoins, MousePointerClick, Store, UserPlus, Users, Wallet } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { PartnerTerms } from "@workspace/lib/partners";
import { getPartnerOverview, type PartnerOverview } from "@workspace/lib/partners/server";
import { toPiastres } from "@workspace/lib/referrals";
import { getLinkClicks } from "@workspace/lib/referrals/server";
import { BalanceNotes } from "@/components/balance-notes";
import { Calculator } from "@/components/calculator.client";
import { BarChart } from "@/components/chart/bar-chart.client";
import { axisSteps } from "@/components/chart/chart.lib";
import { MerchantName, StageBadge } from "@/components/merchant-parts";
import { Button, Figure, KpiCard, KpiGrid, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { calculatorPlans } from "@/lib/calculator.lib";
import { formatDate, formatDay, formatEgp, formatMonth, formatNumber, formatPercent } from "@/lib/i18n/format.lib";
import { programNumbers } from "@/lib/program.lib";

/** The numbers of /overview, or how to start for a partner who has none yet. */
export async function OverviewData({ partnerId, terms, days }: { partnerId: string; terms: PartnerTerms; days: 7 | 30 }) {
  const overview = await getPartnerOverview(partnerId, days);
  const { total: visits } = await getLinkClicks(partnerId, { from: overview.days[0]!.day, to: overview.days.at(-1)!.day });
  return (
    <>
      {overview.isNew ? (
        <>
          {visits > 0 && <Numbers overview={overview} days={days} visits={visits} />}
          <FirstSteps terms={terms} />
        </>
      ) : (
        <>
          <Numbers overview={overview} days={days} visits={visits} />
          <BalanceNotes available={toPiastres(overview.available)} forfeited={toPiastres(overview.forfeited)} />
          <div className="grid grid-cols-2 items-start gap-(--s-gap-page) max-[1020px]:grid-cols-1">
            <EarningsChart months={overview.months} />
            <PeopleChart overview={overview} />
          </div>
        </>
      )}
      <div className="grid grid-cols-2 items-start gap-(--s-gap-page) max-[1020px]:grid-cols-1">
        {!overview.isNew && <FollowUp merchants={overview.followUp} />}
        <div className="flex min-w-0 flex-col gap-(--s-gap-page)">
          {!overview.isNew && <Money overview={overview} />}
          <CalculatorCard terms={terms} />
        </div>
      </div>
    </>
  );
}

async function FirstSteps({ terms }: { terms: PartnerTerms }) {
  const [t, locale] = await Promise.all([getTranslations("overview.steps"), getLocale()]);
  const { rate, minimum } = programNumbers(locale, terms);
  return (
    <SectionCard title={t("title")}>
      <ol className="m-0 grid list-none grid-cols-3 gap-5 p-0 max-[720px]:grid-cols-1 max-[720px]:gap-4">
        {(["copy", "tell", "paid"] as const).map((step, index) => (
          <li key={step} className="flex gap-3">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary-ink">
              {formatNumber(index + 1, locale)}
            </span>
            <div className="min-w-0">
              <b className="block text-sm leading-8 font-bold text-(--s-ink)">{t(`${step}.title`)}</b>
              <p className="text-[13px] leading-[1.7] text-pretty text-(--s-muted)">{t(`${step}.body`, { rate, minimum })}</p>
            </div>
          </li>
        ))}
      </ol>
    </SectionCard>
  );
}

async function Numbers({ overview, days, visits }: { overview: PartnerOverview; days: number; visits: number }) {
  const [t, locale] = await Promise.all([getTranslations("overview.numbers"), getLocale()]);
  const { signUps, converted, activeMerchants, earnedAllTime, available } = overview;
  const inDays = t("inDays", { days });
  return (
    // Six cards: one row, then three, then two a row, with none left alone.
    <KpiGrid className="min-[1181px]:grid-cols-6 max-[600px]:[&>:last-child]:col-span-1">
      <KpiCard label={t("visits")} icon={MousePointerClick} value={formatNumber(visits, locale)} note={t("visitsNote", { days: inDays })} />
      <KpiCard label={t("signUps")} icon={UserPlus} value={formatNumber(signUps, locale)} note={inDays} />
      <KpiCard label={t("active")} icon={Store} tone="success" value={formatNumber(activeMerchants, locale)} note={t("now")} />
      <KpiCard label={t("earned")} icon={Coins} tone="accent" value={formatEgp(toPiastres(earnedAllTime), locale)} note={t("allTime")} />
      <KpiCard label={t("available")} icon={Wallet} tone="accent" value={formatEgp(toPiastres(available), locale)} note={t("now")} />
      <KpiCard label={t("conversion")} icon={BadgePercent} value={formatPercent(signUps ? converted / signUps : null, locale)} note={signUps ? t("conversionOf", { converted, signUps }) : t("nobody", { days })} />
    </KpiGrid>
  );
}

async function EarningsChart({ months }: Pick<PartnerOverview, "months">) {
  const [t, locale] = await Promise.all([getTranslations("overview.earnings"), getLocale()]);
  const values = months.map(({ earned }) => toPiastres(earned));
  const total = values.reduce((sum, value) => sum + value, 0);
  return (
    <SectionCard icon={ChartColumn} title={t("title")} description={t("body", { months: months.length })}>
      <BarChart
        label={t("title")}
        periodLabel={t("month")}
        empty={t("empty")}
        series={[{ label: t("series"), total: formatEgp(total, locale) }]}
        steps={axisSteps(Math.max(...values) / 100).map((value) => ({ value: value * 100, text: formatNumber(value, locale) }))}
        columns={months.map(({ month }, index) => ({
          key: month,
          short: formatMonth(month, locale),
          name: formatMonth(month, locale, "long"),
          values: [{ value: values[index]!, text: formatEgp(values[index]!, locale) }],
        }))}
      />
    </SectionCard>
  );
}

async function PeopleChart({ overview: { days } }: { overview: PartnerOverview }) {
  const [t, locale] = await Promise.all([getTranslations("overview.people"), getLocale()]);
  const total = (key: "signUps" | "firstPayments") => formatNumber(days.reduce((sum, day) => sum + day[key], 0), locale);
  const count = (value: number) => ({ value, text: formatNumber(value, locale) });
  return (
    <SectionCard icon={Users} title={t("title")} description={t("body", { days: days.length })}>
      <BarChart
        label={t("title")}
        periodLabel={t("day")}
        empty={t("empty", { days: days.length })}
        series={[
          { label: t("signUps"), total: total("signUps") },
          { label: t("firstPayments"), total: total("firstPayments") },
        ]}
        steps={axisSteps(Math.max(...days.flatMap((day) => [day.signUps, day.firstPayments]))).map(count)}
        columns={days.map((day) => ({ key: day.day, short: formatDay(day.day, locale), name: formatDay(day.day, locale), values: [count(day.signUps), count(day.firstPayments)] }))}
      />
    </SectionCard>
  );
}

async function FollowUp({ merchants }: { merchants: PartnerOverview["followUp"] }) {
  const [t, locale] = await Promise.all([getTranslations("overview.followUp"), getLocale()]);
  const why = ({ stage, trialEndsAt, earningDaysLeft }: (typeof merchants)[number]) =>
    stage === "quiet" ? t("quiet", { days: earningDaysLeft }) : t(stage === "on_trial" ? "ending" : "ended", { date: formatDate(trialEndsAt, locale) });
  return (
    <SectionCard icon={Users} title={t("title")} description={t("body")}>
      {merchants.length === 0 ? (
        <p className="rounded-(--s-r-field) bg-(--s-tint) px-3.5 py-3 text-[13px] text-(--s-subtle)">{t("empty")}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {merchants.map((merchant, index) => (
            <li key={index} className="flex items-center justify-between gap-3 border-b border-(--s-line-soft) py-2.5 text-[13px] first:pt-0 last:border-b-0">
              <span className="min-w-0">
                <MerchantName name={merchant.name} />
                <span className="block text-xs text-(--s-subtle)">{why(merchant)}</span>
              </span>
              <StageBadge stage={merchant.stage} />
            </li>
          ))}
        </ul>
      )}
      <Button asChild variant="mini" size="sm" className="self-start">
        <Link href="/merchants">{t("all")}</Link>
      </Button>
    </SectionCard>
  );
}

async function Money({ overview: { earnedThisMonth, available } }: { overview: PartnerOverview }) {
  const [t, locale] = await Promise.all([getTranslations("overview.money"), getLocale()]);
  const { minimum } = programNumbers(locale);
  return (
    <SectionCard icon={HandCoins} tone="accent" title={t("title")} description={t("body", { minimum })}>
      <dl className="m-0 grid grid-cols-2 gap-3 text-[13px] text-(--s-muted)">
        <div className="@container min-w-0">
          <dt>{t("thisMonth")}</dt>
          <Figure>{formatEgp(toPiastres(earnedThisMonth), locale)}</Figure>
        </div>
        <div className="@container min-w-0">
          <dt>{t("available")}</dt>
          <Figure>{formatEgp(toPiastres(available), locale)}</Figure>
        </div>
      </dl>
      <Button asChild variant="outline" className="self-start">
        <Link href="/payouts">{t("withdraw")}</Link>
      </Button>
    </SectionCard>
  );
}

async function CalculatorCard({ terms }: { terms: PartnerTerms }) {
  const [t, locale] = await Promise.all([getTranslations("overview.calculator"), getLocale()]);
  return (
    <SectionCard icon={CalculatorIcon} title={t("title")} description={t("body", { rate: programNumbers(locale, terms).rate })}>
      <Calculator plans={calculatorPlans()} terms={terms} />
    </SectionCard>
  );
}
