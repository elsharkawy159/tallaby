import { ArrowLeft, Handshake } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { freelancerPrice, isProjectOpen, talentToday } from "@workspace/lib/freelancers";
import { listTalentProjects, listWaitingDeals, type ProjectCard, type WaitingDeal } from "@workspace/lib/freelancers/server";
import { PROJECT_TONES } from "@/components/deals/deal-states";
import { Button, Card, EmptyState, StatusBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireMember } from "@/lib/auth/session.server";
import { formatDate, formatDay } from "@/lib/i18n/format.lib";

const HEADING = "text-(length:--s-fs-section) font-bold text-(--s-ink)";

export async function ProjectsData() {
  const { userId } = await requireMember();
  const [t, projects, waiting] = await Promise.all([getTranslations("deals"), listTalentProjects(userId), listWaitingDeals(userId)]);
  const groups = [
    { key: "openProjects", rows: projects.filter(({ status }) => isProjectOpen(status)) },
    { key: "endedProjects", rows: projects.filter(({ status }) => !isProjectOpen(status)) },
  ] as const;
  if (projects.length === 0 && waiting.length === 0) {
    return (
      <Card>
        <EmptyState icon={Handshake} title={t("emptyTitle")} description={t("emptyBody")} />
      </Card>
    );
  }
  return (
    <>
      {waiting.length > 0 && (
        <section aria-labelledby="waiting" className="flex flex-col gap-3">
          <h2 id="waiting" className={HEADING}>
            {t("waiting")}
          </h2>
          <WaitingRows deals={waiting} />
        </section>
      )}
      {groups.map(
        ({ key, rows }) =>
          rows.length > 0 && (
            <section key={key} aria-labelledby={key} className="flex flex-col gap-3">
              <h2 id={key} className={HEADING}>
                {t(key)}
              </h2>
              <ProjectRows projects={rows} />
            </section>
          ),
      )}
    </>
  );
}

const SHOWN = 3;

/** On the overview of both sides. It stays when nothing is open: on a phone it is the way to the projects. */
export async function OpenWork() {
  const { userId } = await requireMember();
  const [t, projects, waiting] = await Promise.all([getTranslations("deals"), listTalentProjects(userId), listWaitingDeals(userId)]);
  const mine = waiting.filter((deal) => deal.mine);
  const open = projects.filter(({ status, toReview }) => isProjectOpen(status) || toReview);
  return (
    <section aria-labelledby="open-work" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="open-work" className={HEADING}>
          {t("title")}
        </h2>
        <Link href="/dashboard/projects" className="inline-flex min-h-9 items-center text-[13px] font-semibold text-(--s-link) hover:underline">
          {t("all")}
        </Link>
      </div>
      {mine.length > 0 && <WaitingRows deals={mine.slice(0, SHOWN)} />}
      {open.length > 0 && <ProjectRows projects={open.slice(0, SHOWN)} />}
      {mine.length === 0 && open.length === 0 && <p className="text-[13px] text-(--s-subtle)">{t("none")}</p>}
    </section>
  );
}

async function WaitingRows({ deals }: { deals: WaitingDeal[] }) {
  const [t, tChat, locale] = await Promise.all([getTranslations("deals"), getTranslations("chat"), getLocale()]);
  return (
    <Card>
      <ul className="divide-y divide-(--s-line-soft)">
        {deals.map((deal) => (
          <li key={deal.id}>
            <Link href={`/dashboard/messages/${deal.conversationId}`} className="flex items-center gap-4 px-(--s-pad-card) py-3.5 transition-colors hover:bg-(--s-hover) max-[600px]:px-4">
              <span className="min-w-0 flex-1">
                <b className="block truncate text-sm font-bold text-(--s-ink)">
                  <bdi>{deal.title}</bdi>
                </b>
                <span className="text-[13px] text-(--s-muted)">
                  {t(`waits.${deal.kind}_${deal.mine ? "mine" : "theirs"}`, { name: deal.person ?? tChat("someone") })}{" "}
                  <time dateTime={deal.at} className="text-xs text-(--s-subtle)">
                    {formatDate(deal.at, locale)}
                  </time>
                </span>
              </span>
              <ArrowLeft aria-hidden className="size-4 shrink-0 text-(--s-subtle) ltr:rotate-180" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export async function ProjectRows({ projects }: { projects: ProjectCard[] }) {
  const [t, tChat, locale] = await Promise.all([getTranslations("deals"), getTranslations("chat"), getLocale()]);
  const today = talentToday();
  return (
    <ul className="flex flex-col gap-3">
      {projects.map((project) => (
        <li key={project.id}>
          <Card className="flex items-center gap-4 p-4 max-[720px]:flex-col max-[720px]:items-stretch">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone={PROJECT_TONES[project.status]}>{t(`states.${project.status}`)}</StatusBadge>
                {isProjectOpen(project.status) && project.status !== "delivered" && (
                  <span className={project.dueOn < today ? "text-xs font-semibold text-destructive" : "text-xs text-(--s-subtle)"}>{t(project.dueOn < today ? "wasDue" : "due", { date: formatDay(project.dueOn, locale) })}</span>
                )}
              </div>
              <h3 className="text-[15px] leading-[1.6] font-bold [overflow-wrap:anywhere] text-(--s-ink)">
                <Link href={`/dashboard/projects/${project.id}`} className="hover:underline">
                  <bdi>{project.title}</bdi>
                </Link>
              </h3>
              <p className="text-[13px] text-(--s-muted)">
                {t("with", { name: project.person ?? tChat("someone") })}, {freelancerPrice(project.price, project.currency, locale)}
              </p>
            </div>
            <Button asChild variant={project.toReview ? "solid" : "mini"} size="sm">
              <Link href={`/dashboard/projects/${project.id}`}>{t(project.toReview ? "review.write" : "open")}</Link>
            </Button>
          </Card>
        </li>
      ))}
    </ul>
  );
}
