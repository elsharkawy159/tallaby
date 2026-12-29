import { BriefcaseBusiness, Eye, Pencil } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EDITABLE_JOB, jobMoves, jobSlug, type JobStatus } from "@workspace/lib/freelancers";
import { listOwnJobs, type OwnJob } from "@workspace/lib/freelancers/server";
import { setJobStatus } from "@/actions/jobs";
import { ActionButton } from "@/components/action-button.client";
import { jobTerms } from "@/components/public/job-card";
import { Button, Card, EmptyState, StatusBadge, type BadgeTone } from "@/components/ui";
import { UsedBar } from "@/components/used-bar";
import { Link } from "@/i18n/navigation";
import { requireClient } from "@/lib/auth/session.server";
import { getSettings } from "@/lib/talent.server";

const TONES: Record<JobStatus, BadgeTone> = { draft: "muted", needs_changes: "danger", in_review: "warning", open: "success", paused: "warning", in_progress: "info", completed: "success", closed: "muted", cancelled: "muted", removed: "danger" };
/** What counts toward the limit, as the server counts it. */
const COUNTED: JobStatus[] = ["open", "paused", "in_review"];

export async function JobsData() {
  const { userId } = await requireClient();
  const [t, jobs, { maxOpenJobs }] = await Promise.all([getTranslations("jobs"), listOwnJobs(userId), getSettings()]);
  if (jobs.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={BriefcaseBusiness}
          title={t("emptyTitle")}
          description={t("emptyBody")}
          action={
            <Button asChild>
              <Link href="/dashboard/jobs/new">{t("add")}</Link>
            </Button>
          }
        />
      </Card>
    );
  }
  const counted = jobs.filter(({ status }) => COUNTED.includes(status)).length;
  return (
    <>
      <UsedBar used={t("used", { count: counted, max: maxOpenJobs })} full={counted >= maxOpenJobs ? t("full") : null} href="/dashboard/jobs/new" add={t("add")} />
      <JobRows jobs={jobs} />
    </>
  );
}

export function JobRows({ jobs }: { jobs: OwnJob[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {jobs.map((job) => (
        <li key={job.id}>
          <JobRow job={job} />
        </li>
      ))}
    </ul>
  );
}

export async function JobState({ job }: { job: OwnJob }) {
  const t = await getTranslations("jobs");
  const ended = job.ended && (job.status === "open" || job.status === "paused");
  return <StatusBadge tone={ended ? "muted" : TONES[job.status]}>{t(ended ? "states.ended" : `states.${job.status}`)}</StatusBadge>;
}

async function JobRow({ job }: { job: OwnJob }) {
  const [t, terms] = await Promise.all([getTranslations("jobs"), jobTerms(job)]);
  const waiting = job.status === "open" || job.status === "paused";
  return (
    <Card className="flex items-center gap-4 p-4 max-[720px]:flex-col max-[720px]:items-stretch">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <JobState job={job} />
          {waiting && <span className="text-xs text-(--s-subtle)">{t("until", { date: terms.until })}</span>}
        </div>
        <h2 className="text-[15px] leading-[1.6] font-bold [overflow-wrap:anywhere] text-(--s-ink)">
          <Link href={`/dashboard/jobs/${job.id}`} className="hover:underline">
            <bdi>{job.title}</bdi>
          </Link>
        </h2>
        <p className="text-[13px] text-(--s-muted)">{terms.budget}</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {waiting && (
          <Button asChild variant={job.proposals > 0 ? "solid" : "mini"} size="sm">
            <Link href={`/dashboard/jobs/${job.id}`}>{t("proposalsCount", { count: job.proposals })}</Link>
          </Button>
        )}
        <JobButtons job={job} />
      </div>
    </Card>
  );
}

/** What the client can do with a job now. The server allows only the same moves. */
export async function JobButtons({ job }: { job: OwnJob }) {
  const [t, tCommon] = await Promise.all([getTranslations("jobs"), getTranslations("common")]);
  // Opening again needs a new last day first.
  const moves = jobMoves(job.status).filter((to) => !(to === "open" && job.ended));
  const asked = (to: JobStatus) => (to === "closed" || to === "cancelled" || to === "completed" ? { title: t(`moves.${to}.title`), body: t(`moves.${to}.body`), submit: t(`moves.${to}.confirm`), danger: to !== "completed" } : undefined);
  return (
    <>
      {job.status === "open" && !job.ended && (
        <Button asChild variant="mini" size="sm">
          <Link href={`/jobs/${jobSlug(job.title, job.shortId)}`} target="_blank">
            <Eye aria-hidden />
            {t("view")}
          </Link>
        </Button>
      )}
      {EDITABLE_JOB.includes(job.status) && (
        <Button asChild variant="mini" size="sm">
          <Link href={`/dashboard/jobs/${job.id}/edit`}>
            <Pencil aria-hidden />
            {tCommon("edit")}
          </Link>
        </Button>
      )}
      {moves.map((to) => (
        <ActionButton key={to} variant="mini" size="sm" action={setJobStatus.bind(null, job.id, to)} done={t(`moves.${to as "open"}.done`)} confirm={asked(to)}>
          {t(`moves.${to as "open"}.button`)}
        </ActionButton>
      ))}
    </>
  );
}
