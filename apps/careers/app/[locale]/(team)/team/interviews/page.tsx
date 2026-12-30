import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, CalendarDays } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { addDays, dayStart, interviewTime, mayHire, mayOpenJobs, say, TEAM_ZONE, wallTime, weekStart } from "@workspace/lib/careers";
import { listInterviews, type InterviewView } from "@workspace/lib/careers/server";
import { cn } from "@workspace/ui/lib/utils";
import { Button, Card, EmptyState, IconButton, PageContainer, PageHeader, StatusBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireAccess } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/i18n/format.lib";
import type { AddressParams } from "@/lib/site/jobs.lib";
import { currentTime, interviewState, stateTone } from "@/lib/team/interview.lib";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("team");
  return { title: t("nav.interviews") };
}

/** One week of interviews, in Cairo time. */
export default async function InterviewsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const access = await requireAccess();
  if (!mayHire(access)) notFound();
  const [params, t, locale] = await Promise.all([searchParams, getTranslations("team.interviews"), getLocale()]);
  const now = currentTime();
  const today = wallTime(now, TEAM_ZONE).slice(0, 10);
  const start = weekStart(params.week, now);
  const mine = params.mine === "1";
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const interviews = await listInterviews(access, { from: dayStart(start), to: dayStart(addDays(start, 7)), mine });
  const byDay = Map.groupBy(interviews, ({ startsAt }) => wallTime(startsAt, TEAM_ZONE).slice(0, 10));
  const to = (week: string, own = mine) => `/team/interviews?${new URLSearchParams({ week, ...(own && { mine: "1" }) })}`;
  const noon = (day: string) => `${day}T12:00:00Z`;
  return (
    <PageContainer className="max-w-none">
      <PageHeader
        title={t("title")}
        description={t("week", { from: formatDate(noon(start), locale), to: formatDate(noon(days[6]!), locale) })}
        actions={
          <>
            {mayOpenJobs(access) && (
              <Button asChild variant="outline">
                <Link href={to(start, !mine)}>{t(mine ? "all" : "mine")}</Link>
              </Button>
            )}
            <IconButton asChild>
              <Link href={to(addDays(start, -7))} aria-label={t("previous")} title={t("previous")}>
                <ArrowRight aria-hidden className="ltr:rotate-180" />
              </Link>
            </IconButton>
            <Button asChild variant="outline">
              <Link href={to(weekStart(undefined, now))}>{t("thisWeek")}</Link>
            </Button>
            <IconButton asChild>
              <Link href={to(addDays(start, 7))} aria-label={t("next")} title={t("next")}>
                <ArrowLeft aria-hidden className="ltr:rotate-180" />
              </Link>
            </IconButton>
          </>
        }
      />
      {interviews.length === 0 ? (
        <Card>
          <EmptyState icon={CalendarDays} title={t("emptyWeek")} />
        </Card>
      ) : (
        <ol className="grid grid-cols-7 gap-2 max-[1180px]:grid-cols-1">
          {days.map((day) => {
            const here = byDay.get(day) ?? [];
            return (
              <li key={day} className={cn("flex min-w-0 flex-col gap-2", here.length === 0 && "max-[1180px]:hidden")}>
                <h2 aria-current={day === today ? "date" : undefined} className={cn("rounded-(--s-r-field) px-3 py-2 text-[13px] font-bold", day === today ? "bg-(--s-primary) text-white" : "bg-(--s-fill) text-(--s-text)")}>
                  {new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(noon(day)))}
                </h2>
                {here.map((interview) => (
                  <Entry key={interview.id} interview={interview} now={now} />
                ))}
              </li>
            );
          })}
        </ol>
      )}
    </PageContainer>
  );
}

async function Entry({ interview, now }: { interview: InterviewView; now: number }) {
  const [t, locale] = await Promise.all([getTranslations("team.interviews"), getLocale()]);
  const state = interviewState(interview, now);
  return (
    <Card className="relative flex flex-col items-start gap-1 p-3 text-[13px] hover:border-(--s-outline-hover)">
      <b className="text-(--s-ink)">{interviewTime(interview.startsAt, TEAM_ZONE, locale).time}</b>
      <Link href={`/team/applications/${interview.applicationId}`} className="font-semibold [overflow-wrap:anywhere] text-(--s-text) after:absolute after:inset-0">
        <bdi>{interview.name}</bdi>
      </Link>
      <span className="[overflow-wrap:anywhere] text-(--s-subtle)">
        <bdi>{say(interview.job, locale)}</bdi>
      </span>
      <span className="text-(--s-subtle)">
        {t(`modes.${interview.mode}`)} · {t("count", { count: interview.minutes })}
      </span>
      <span className="[overflow-wrap:anywhere] text-(--s-subtle)">
        <bdi>{interview.interviewers.map(({ name }) => name).join(locale === "ar" ? "، " : ", ")}</bdi>
      </span>
      <StatusBadge tone={stateTone[state]}>{t(`state.${state}`)}</StatusBadge>
    </Card>
  );
}
