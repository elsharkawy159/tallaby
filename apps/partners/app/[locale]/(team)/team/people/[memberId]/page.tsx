import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, ChevronLeft, Contact } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cairoMonth } from "@workspace/lib/sales";
import { LEAD_STATUSES } from "@workspace/lib/sales/leads";
import { CountsTable } from "@/components/performance/months-table";
import { MonthsCard } from "@/components/performance/months-card";
import { MonthsChart } from "@/components/performance/months-chart";
import { hasTarget } from "@/components/performance/performance.lib";
import { targetCovers } from "@/components/performance/people.lib";
import { PersonStatus } from "@/components/performance/person-status";
import { Progress } from "@/components/performance/progress";
import { Button, Card, EmptyState, Note, PageContainer, PageHeader, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireTeamReader } from "@/lib/auth/session.server";
import { formatNumber } from "@/lib/i18n/format.lib";
import { listHref, performanceYear, type AddressParams } from "@/lib/list-query.lib";
import { personView } from "@/lib/people-view.server";

export const instant = false;

/** Never the person's name: a title stays in the browser's history. */
export async function generateMetadata(): Promise<Metadata> {
  await requireTeamReader("team.performance");
  return { title: (await getTranslations("team.people"))("title") };
}

/** One of a manager's people: counts against targets and their leads, never their money. Somebody else's person and nobody at all look the same. */
export default async function PersonPage({ params, searchParams }: { params: Promise<{ memberId: string }>; searchParams: Promise<AddressParams> }) {
  const { member, userId } = await requireTeamReader("team.performance");
  const [{ memberId }, address] = await Promise.all([params, searchParams]);
  const view = await personView({ id: member.id, userId }, memberId, performanceYear(address));
  if (!view) notFound();
  const [t, tCounts, tLeads, locale] = await Promise.all([getTranslations("team.people"), getTranslations("team.performance"), getTranslations("team.leads"), getLocale()]);
  const { person, statuses, latest, years, year, months } = view;
  const running = cairoMonth(new Date());
  const current = latest[0]?.month === running ? latest[0] : undefined;
  const part = current && targetCovers(current) === "part";
  const number = (value: number) => formatNumber(value, locale);
  const leadsOf = (status?: string) => listHref("/team/leads", { view: "all", whose: person.memberId, status });
  const held = LEAD_STATUSES.filter((status) => statuses[status] > 0);
  return (
    <PageContainer data-print="">
      <Link href="/team/people" className="inline-flex min-h-8 w-fit items-center gap-1 text-[13px] font-semibold text-(--s-link)">
        <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
        {t("person.back")}
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {/* The span keeps a name in the other direction at the page's own side. */}
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <bdi>{person.name}</bdi>
            </span>
            <PersonStatus status={person.status} />
          </span>
        }
        description={t("noMoney")}
      />
      {current && (
        <section aria-label={tCounts("month.title")} className="flex flex-col gap-3">
          <h2 className="text-(length:--s-fs-section) leading-normal font-bold text-(--s-ink)">{tCounts("month.title")}</h2>
          <div className="grid grid-cols-2 gap-3.5 max-[600px]:gap-2.5">
            <Progress of="registered" month={current} countsOnly={part} />
            <Progress of="paying" month={current} countsOnly={part} />
          </div>
          {!hasTarget(current) ? (
            <Note tone="amber">{t("person.notSet")}</Note>
          ) : (
            part && <Note>{t("person.share", { days: number(current.share.days), of: number(current.share.of) })}</Note>
          )}
        </section>
      )}
      <SectionCard icon={Contact} title={t("person.leads.title")}>
        <dl className="m-0 grid grid-cols-4 gap-x-6 gap-y-3 max-[720px]:grid-cols-2">
          {([["open", person.leads.open], ["dueToday", person.leads.dueToday], ["late", person.leads.late], ["contacted", person.leads.contactedThisMonth]] as const).map(([key, value]) => (
            <div key={key} className="flex flex-col">
              <dt className="text-[13px] text-(--s-muted)">{t(`person.leads.${key}`)}</dt>
              <dd className="m-0 text-(length:--s-fs-kpi) leading-[1.3] font-bold text-(--s-ink)">{number(value)}</dd>
            </div>
          ))}
        </dl>
        {held.length > 0 ? (
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-[13px] font-semibold text-(--s-muted)">{t("person.leads.byStatus")}</h3>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {held.map((status) => (
                <li key={status}>
                  <Link href={leadsOf(status)} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-(--s-field) px-3 text-[13px] text-(--s-text) no-underline hover:text-(--s-ink) max-[600px]:min-h-10">
                    {tLeads(`statuses.${status}`)}
                    <b className="font-bold tabular-nums">{number(statuses[status])}</b>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="m-0 text-[13px] text-(--s-muted)">{t("person.leads.none")}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {held.length > 0 && (
            <Button asChild variant="outline" size="sm">
              <Link href={leadsOf()}>{t("person.leads.all")}</Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href={listHref("/team/merchants", { whose: person.memberId })}>{t("person.leads.merchants")}</Link>
          </Button>
        </div>
      </SectionCard>
      {year ? (
        <>
          <MonthsChart months={latest.toReversed()} running={running} description={t("person.chart", { months: latest.length })} />
          <MonthsCard path={`/team/people/${person.memberId}`} year={year} years={years} label={t("person.months", { name: person.name })} body={t("list.waiting")}>
            <CountsTable label={t("person.months", { name: person.name })} months={months} running={running} />
          </MonthsCard>
        </>
      ) : (
        <Card>
          <EmptyState icon={CalendarDays} title={t("person.noMonths.title")} description={t("person.noMonths.body")} />
        </Card>
      )}
    </PageContainer>
  );
}
