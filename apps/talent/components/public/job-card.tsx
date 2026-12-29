import { getLocale, getTranslations } from "next-intl/server";
import { jobBudget, jobSlug, type FreelancerCurrency, type JobBudget, type JobLevel, type JobPlace } from "@workspace/lib/freelancers";
import type { PublicJobCard } from "@workspace/lib/freelancers/server";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/i18n/format.lib";
import { excerpt } from "@/lib/public/public.lib";

type JobTerms = { budgetType: JobBudget; budgetMin: string | null; budgetMax: string | null; currency: FreelancerCurrency; durationDays: number | null; experience: JobLevel; workPlace: JobPlace; city: string; applyUntil: string };

/** What a job asks for, in words. */
export async function jobTerms(job: JobTerms) {
  const [t, tPublic, locale] = await Promise.all([getTranslations("jobs"), getTranslations("public"), getLocale()]);
  return {
    budget: jobBudget(job, locale) ?? t("budgets.open"),
    duration: job.durationDays && tPublic("service.days", { days: job.durationDays }),
    level: t(`levels.${job.experience}`),
    place: job.workPlace === "on_site" ? job.city : t("places.remote"),
    until: formatDay(job.applyUntil, locale),
  };
}

/** Jobs in a list, one under another: they are read, not looked at. */
export function JobList({ jobs, names }: { jobs: PublicJobCard[]; /** Category names by key. */ names: Record<string, string> }) {
  return (
    <ul className="flex flex-col gap-3">
      {jobs.map((job) => (
        <li key={job.id}>
          <JobCard job={job} category={names[job.category]} />
        </li>
      ))}
    </ul>
  );
}

const SHOWN_SKILLS = 5;

async function JobCard({ job, category }: { job: PublicJobCard; category: string | undefined }) {
  const [t, terms] = await Promise.all([getTranslations("jobs"), jobTerms(job)]);
  return (
    <Card className="relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-8 gap-y-3 p-(--s-pad-card) transition-shadow duration-150 hover:shadow-(--s-shadow-hover) has-[a:focus-visible]:border-(--s-primary) max-[720px]:grid-cols-1">
      <div className="min-w-0">
        <p className="text-xs text-(--s-subtle)">{category}</p>
        <h3 className="mt-0.5 text-[17px] leading-[1.6] font-bold [overflow-wrap:anywhere] text-(--s-ink)">
          <Link href={`/jobs/${jobSlug(job.title, job.shortId)}`} className="outline-none after:absolute after:inset-0">
            <bdi>{job.title}</bdi>
          </Link>
        </h3>
        <p className="mt-1 max-w-[68ch] text-sm leading-[1.8] [overflow-wrap:anywhere] text-(--s-muted)">
          <bdi>{excerpt(job.description, 180)}</bdi>
        </p>
        {job.skills.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {job.skills.slice(0, SHOWN_SKILLS).map((skill) => (
              <li key={skill} className="max-w-full truncate rounded-full bg-(--s-fill) px-2.5 py-1 text-xs text-(--s-muted)">
                {skill}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex w-48 flex-col gap-0.5 text-[13px] text-(--s-muted) max-[720px]:w-auto max-[720px]:flex-row max-[720px]:flex-wrap max-[720px]:items-baseline max-[720px]:gap-x-4 max-[720px]:border-t max-[720px]:border-(--s-line-soft) max-[720px]:pt-3">
        <b className="text-base font-bold text-(--s-ink)">{terms.budget}</b>
        <span className="[overflow-wrap:anywhere]">{terms.place}</span>
        <span>{t("until", { date: terms.until })}</span>
        <span>{t("proposalsCount", { count: job.proposals })}</span>
      </div>
    </Card>
  );
}
